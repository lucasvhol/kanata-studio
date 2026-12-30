//! Updates of Kanata Studio itself, from its releases on GitHub.
//!
//! Every download is signed, and the updater plugin refuses anything that does
//! not match the public key in `tauri.conf.json`. Installed copies run the new
//! installer. Portable copies replace their own program file.

use std::fs;
use std::io::{self, Write as _};
use std::path::{Path, PathBuf};
use std::sync::Mutex;
use std::time::Duration;

use kanata_studio_runner::download::{root_cause, unpack};
use kanata_studio_runner::RunnerMode;
use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Manager};
use tauri_plugin_updater::{Error, Update, UpdaterExt as _};
use tauri_specta::Event as _;

use crate::{commands, storage, tray, AppState, DownloadProgress};

/// The entry for the portable zip in `latest.json`. `scripts/release.mjs` writes it.
const PORTABLE_TARGET: &str = "windows-x86_64-portable";
/// Where `scripts/portable.ps1` puts the files inside the zip.
const ZIP_PROGRAM: &str = "Kanata Studio/kanata-studio.exe";
const ZIP_README: &str = "Kanata Studio/portable.txt";
/// Left for the new version while an update is installed.
const NOTE_FILE: &str = "update.json";

#[derive(Debug, Clone, Serialize, specta::Type)]
pub struct UpdateInfo {
    pub version: String,
    /// What is new, as Markdown.
    pub notes: String,
}

/// The update the user was told about, so exactly that one gets installed.
#[derive(Default)]
pub struct Pending(Mutex<Option<Update>>);

#[derive(Debug, thiserror::Error)]
pub enum UpdateError {
    #[error("{}", root_cause(.0))]
    Updater(#[from] Error),
    #[error("{0}")]
    Io(#[from] io::Error),
}

/// Ask GitHub whether there is a newer version.
pub async fn check(app: &AppHandle) -> Result<Option<UpdateInfo>, UpdateError> {
    let mut builder = app.updater_builder().configure_client(|c| {
        c.connect_timeout(Duration::from_secs(15))
            .read_timeout(Duration::from_secs(30))
    });
    if storage::is_portable_copy() {
        builder = builder.target(PORTABLE_TARGET);
    }
    let tray = app.clone();
    let update = builder
        .on_before_exit(move || tray::set_visible(&tray, false))
        .build()?
        .check()
        .await?;
    let info = update.as_ref().map(|u| UpdateInfo {
        version: u.version.clone(),
        notes: u.body.clone().unwrap_or_default(),
    });
    *commands::lock(&app.state::<Pending>().0) = update;
    Ok(info)
}

/// Download and install the update found by [`check`], then open the new
/// version. Only returns if something went wrong or there is no update.
pub async fn install(app: &AppHandle) -> Result<(), UpdateError> {
    let pending = commands::lock(&app.state::<Pending>().0).clone();
    let Some(update) = pending else { return Ok(()) };

    let (mut done, mut shown) = (0, 0);
    let bytes = update
        .download(
            |chunk, total| {
                done += chunk as u64;
                let percent = (done * 100).checked_div(total.unwrap_or(0)).unwrap_or(0).min(100);
                if percent != shown {
                    shown = percent;
                    let _ = DownloadProgress(u8::try_from(percent).unwrap_or(100)).emit(app);
                }
            },
            || {},
        )
        .await?;

    // The keyboard goes back to normal before anything is replaced.
    let state = app.state::<AppState>();
    let runner = state.supervisor.state();
    let running = runner.mode == RunnerMode::ChildProcess && runner.status.is_active();
    if running {
        let _ = state.supervisor.stop().await;
    }
    let note = storage::dir(app)?.join(NOTE_FILE);
    let content = Note { from: app.package_info().version.to_string(), running };
    let result = fs::write(&note, serde_json::to_vec(&content).unwrap_or_default())
        .map_err(UpdateError::from)
        .and_then(|()| {
            if storage::is_portable_copy() {
                Ok(replace_program(&std::env::current_exe()?, &bytes)?)
            } else {
                // Starts the installer and ends this process if that worked.
                Ok(update.install(&bytes)?)
            }
        });
    if let Err(e) = result {
        let _ = fs::remove_file(&note);
        tray::set_visible(app, true);
        if running {
            let _ = commands::start(app).await;
        }
        return Err(e);
    }
    app.request_restart();
    Ok(())
}

#[derive(Serialize, Deserialize)]
struct Note {
    /// The version that installed the update.
    from: String,
    /// Kanata was running, so it should run again.
    running: bool,
}

/// What the first start after an update has to know.
pub struct Finished {
    pub kanata_was_running: bool,
}

/// Call once at every start. `Some` right after a successful update.
pub fn finish(app: &AppHandle) -> Option<Finished> {
    if storage::is_portable_copy() {
        if let Ok(exe) = std::env::current_exe() {
            remove_old_program(old_program(&exe));
        }
    }
    take_note(&storage::dir(app).ok()?, &app.package_info().version.to_string())
}

/// The note only counts once, whatever is in it.
fn take_note(dir: &Path, version: &str) -> Option<Finished> {
    let path = dir.join(NOTE_FILE);
    let note = fs::read_to_string(&path).ok()?;
    let _ = fs::remove_file(path);
    let note: Note = serde_json::from_str(&note).ok()?;
    // The same version means that the installer was cancelled.
    (note.from != version).then_some(Finished {
        kanata_was_running: note.running,
    })
}

fn old_program(exe: &Path) -> PathBuf {
    exe.with_extension("old")
}

/// Windows does not allow overwriting a running program, but renaming it is fine.
fn replace_program(exe: &Path, zip: &[u8]) -> io::Result<()> {
    let program = unpack(zip, ZIP_PROGRAM).map_err(io::Error::other)?;
    let (new, old) = (exe.with_extension("new"), old_program(exe));
    let _ = fs::remove_file(&old);

    let swapped = write_synced(&new, &program)
        .and_then(|()| fs::rename(exe, &old))
        .and_then(|()| {
            fs::rename(&new, exe).inspect_err(|_| {
                let _ = fs::rename(&old, exe);
            })
        });
    if swapped.is_err() {
        let _ = fs::remove_file(&new);
        return swapped;
    }
    // Only a text for people, so an old one does no harm.
    if let Ok(text) = unpack(zip, ZIP_README) {
        let _ = fs::write(exe.with_file_name("portable.txt"), text);
    }
    Ok(())
}

/// USB sticks are pulled out early, so wait until everything is written.
fn write_synced(path: &Path, bytes: &[u8]) -> io::Result<()> {
    let mut f = fs::File::create(path)?;
    f.write_all(bytes)?;
    f.sync_all()
}

/// The old version may still be closing, so this tries for a few seconds.
fn remove_old_program(old: PathBuf) {
    if !old.exists() {
        return;
    }
    std::thread::spawn(move || {
        for _ in 0..20 {
            if fs::remove_file(&old).is_ok() {
                return;
            }
            std::thread::sleep(Duration::from_millis(500));
        }
    });
}

#[cfg(test)]
mod tests {
    use std::io::Cursor;

    use super::*;

    fn folder(name: &str) -> PathBuf {
        let d = std::env::temp_dir().join(format!("ks-update-{name}-{}", std::process::id()));
        let _ = fs::remove_dir_all(&d);
        fs::create_dir_all(&d).unwrap();
        d
    }

    fn zip(files: &[(&str, &str)]) -> Vec<u8> {
        let mut zip = zip::ZipWriter::new(Cursor::new(Vec::new()));
        for (name, content) in files {
            zip.start_file(*name, zip::write::SimpleFileOptions::default()).unwrap();
            zip.write_all(content.as_bytes()).unwrap();
        }
        zip.finish().unwrap().into_inner()
    }

    fn files(dir: &Path) -> Vec<(String, String)> {
        let mut all: Vec<_> = fs::read_dir(dir)
            .unwrap()
            .map(|f| f.unwrap().path())
            .map(|p| (p.file_name().unwrap().to_string_lossy().into_owned(), fs::read_to_string(&p).unwrap()))
            .collect();
        all.sort();
        all
    }

    fn pairs(files: &[(&str, &str)]) -> Vec<(String, String)> {
        files.iter().map(|(a, b)| ((*a).into(), (*b).into())).collect()
    }

    #[test]
    fn a_portable_copy_replaces_only_its_program_and_readme() {
        let dir = folder("swap");
        let exe = dir.join("My Studio.exe");
        fs::write(&exe, "old").unwrap();
        fs::write(dir.join("My Studio.old"), "older").unwrap();
        fs::write(dir.join("portable.txt"), "old text").unwrap();
        fs::write(dir.join("mine.txt"), "keep").unwrap();

        replace_program(&exe, &zip(&[(ZIP_PROGRAM, "new"), (ZIP_README, "new text")])).unwrap();

        assert_eq!(
            files(&dir),
            pairs(&[
                ("My Studio.exe", "new"),
                ("My Studio.old", "old"),
                ("mine.txt", "keep"),
                ("portable.txt", "new text"),
            ])
        );
        fs::remove_dir_all(dir).unwrap();
    }

    #[test]
    fn a_failed_update_keeps_the_old_program() {
        let dir = folder("fail");
        let exe = dir.join("kanata-studio.exe");
        fs::write(&exe, "old").unwrap();

        assert!(replace_program(&exe, b"not a zip").is_err());
        assert!(replace_program(&exe, &zip(&[("other.exe", "new")])).is_err());
        assert_eq!(files(&dir), pairs(&[("kanata-studio.exe", "old")]));

        // The program is gone, so moving it away fails after unpacking.
        fs::remove_file(&exe).unwrap();
        assert!(replace_program(&exe, &zip(&[(ZIP_PROGRAM, "new")])).is_err());
        assert_eq!(files(&dir), []);
        fs::remove_dir_all(dir).unwrap();
    }

    #[test]
    fn the_note_counts_once_and_only_for_a_new_version() {
        let dir = folder("note");
        let write = |text: &str| fs::write(dir.join(NOTE_FILE), text).unwrap();
        let take = || take_note(&dir, "0.2.0").map(|f| f.kanata_was_running);

        assert_eq!(take(), None);
        write(r#"{"from":"0.1.0","running":true}"#);
        assert_eq!(take(), Some(true));
        assert_eq!(take(), None);
        write(r#"{"from":"0.2.0","running":true}"#);
        assert_eq!(take(), None);
        write("broken");
        assert_eq!(take(), None);
        assert!(files(&dir).is_empty());
        fs::remove_dir_all(dir).unwrap();
    }
}
