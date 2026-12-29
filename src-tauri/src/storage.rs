//! Persistence in the OS app-config directory, or next to the program in the
//! portable version.
//! Writes are atomic (temp file + rename) so kanata never reads a half file.

use std::fs;
use std::io::{self, Write as _};
use std::path::{Path, PathBuf};
use std::sync::OnceLock;

use kanata_studio_core::{History, Project};
use tauri::{AppHandle, Manager};

use crate::settings::Settings;

const PROJECT_FILE: &str = "project.json";
/// Edits that were not saved yet, so closing the app never loses work.
const DRAFT_FILE: &str = "draft.json";
const SETTINGS_FILE: &str = "settings.json";
pub const GENERATED_KBD: &str = "studio.generated.kbd";

/// Only the portable zip has this file next to the program.
const PORTABLE_MARKER: &str = "portable.txt";
const PORTABLE_DATA: &str = "data";

/// `program_dir` if it holds a portable copy that can store its own data.
/// In a read-only folder the app works like an installed one instead.
fn portable_in(program_dir: &Path) -> Option<PathBuf> {
    if !is_marked(program_dir) {
        return None;
    }
    let data = program_dir.join(PORTABLE_DATA);
    fs::create_dir_all(&data).ok()?;
    can_write(&data).then(|| program_dir.to_path_buf())
}

fn is_marked(program_dir: &Path) -> bool {
    program_dir.join(PORTABLE_MARKER).is_file()
}

/// Whether this program came from the portable zip, even if its folder is
/// read-only now. Such a copy must never run the installer.
pub fn is_portable_copy() -> bool {
    std::env::current_exe().is_ok_and(|exe| exe.parent().is_some_and(is_marked))
}

/// Tried out, because permissions do not tell the whole story on Windows.
fn can_write(dir: &Path) -> bool {
    let probe = dir.join("write-test.tmp");
    let ok = fs::write(&probe, b"").is_ok();
    let _ = fs::remove_file(probe);
    ok
}

/// The program's folder if this is a portable copy.
fn portable_dir() -> Option<&'static Path> {
    static DIR: OnceLock<Option<PathBuf>> = OnceLock::new();
    DIR.get_or_init(|| portable_in(std::env::current_exe().ok()?.parent()?))
        .as_deref()
}

/// Where the webview keeps its data. `None` is the system's default place.
pub fn webview_dir() -> Option<PathBuf> {
    Some(portable_dir()?.join(PORTABLE_DATA).join("webview"))
}

pub fn dir(app: &AppHandle) -> io::Result<PathBuf> {
    let d = match portable_dir() {
        Some(p) => p.join(PORTABLE_DATA),
        None => app
            .path()
            .app_config_dir()
            .map_err(|e| io::Error::other(e.to_string()))?,
    };
    fs::create_dir_all(&d)?;
    Ok(d)
}

/// Where a downloaded kanata goes unless the user picks another folder: next to
/// this program, or in the user's app data if that place is read-only.
pub fn kanata_dir(app: &AppHandle) -> io::Result<PathBuf> {
    // On macOS and Linux programs live in places nothing else belongs in.
    let beside = (cfg!(windows) || portable_dir().is_some())
        .then(std::env::current_exe)
        .and_then(Result::ok)
        .and_then(|exe| exe.parent().map(Path::to_path_buf))
        .filter(|dir| can_write(dir));
    let base = match beside {
        Some(dir) => dir,
        None => app
            .path()
            .app_local_data_dir()
            .map_err(|e| io::Error::other(e.to_string()))?,
    };
    Ok(base.join("kanata"))
}

/// `path` relative to `base` if it is inside it, otherwise unchanged.
fn relative_to(base: &Path, path: PathBuf) -> PathBuf {
    let inside = || {
        let (base, full) = (fs::canonicalize(base).ok()?, fs::canonicalize(&path).ok()?);
        Some(full.strip_prefix(base).ok()?.to_path_buf())
    };
    inside().unwrap_or(path)
}

/// How to remember a program the user picked. A portable copy stores one from
/// its own folder relative to it, so it is still found after the folder moves
/// or a USB stick gets another drive letter.
pub fn to_stored(path: PathBuf) -> PathBuf {
    match portable_dir() {
        Some(base) => relative_to(base, path),
        None => path,
    }
}

/// The reverse of [`to_stored`]. Absolute paths stay as they are.
pub fn from_stored(path: &str) -> PathBuf {
    portable_dir().map_or_else(|| path.into(), |base| base.join(path))
}

/// The config file kanata is started with.
pub fn kbd_path(app: &AppHandle) -> io::Result<PathBuf> {
    Ok(dir(app)?.join(GENERATED_KBD))
}

fn write_atomic(path: &Path, bytes: &[u8]) -> io::Result<()> {
    let tmp = path.with_extension("tmp");
    {
        let mut f = fs::File::create(&tmp)?;
        f.write_all(bytes)?;
        f.sync_all()?;
    }
    fs::rename(tmp, path)
}

fn read_project(path: &Path) -> io::Result<Project> {
    serde_json::from_str(&fs::read_to_string(path)?).map_err(io::Error::other)
}

/// The saved project plus unsaved edits from the last session, if any.
/// Without a saved project every key works normally.
pub fn load(dir: &Path) -> History {
    let saved = read_project(&dir.join(PROJECT_FILE)).unwrap_or_else(|_| Project::blank());
    let current = read_project(&dir.join(DRAFT_FILE)).unwrap_or_else(|_| saved.clone());
    History::new(current, saved)
}

/// Remember the project being edited without applying it to kanata.
pub fn save_draft(dir: &Path, project: &Project) -> io::Result<()> {
    let json = serde_json::to_vec_pretty(project).map_err(io::Error::other)?;
    write_atomic(&dir.join(DRAFT_FILE), &json)
}

/// Returns the path of the written `.kbd`.
pub fn save(dir: &Path, project: &Project, kbd: &str) -> io::Result<PathBuf> {
    let json = serde_json::to_vec_pretty(project).map_err(io::Error::other)?;
    write_atomic(&dir.join(PROJECT_FILE), &json)?;
    let kbd_path = dir.join(GENERATED_KBD);
    write_atomic(&kbd_path, kbd.as_bytes())?;
    // The draft now equals the saved project. A leftover one is harmless until
    // the next save, so a failed removal must not fail the save.
    let _ = fs::remove_file(dir.join(DRAFT_FILE));
    Ok(kbd_path)
}

pub fn load_settings(app: &AppHandle) -> Settings {
    dir(app)
        .and_then(|d| fs::read_to_string(d.join(SETTINGS_FILE)))
        .ok()
        .and_then(|t| serde_json::from_str(&t).ok())
        .unwrap_or_default()
}

pub fn save_settings(app: &AppHandle, settings: &Settings) -> io::Result<()> {
    let json = serde_json::to_vec_pretty(settings).map_err(io::Error::other)?;
    write_atomic(&dir(app)?.join(SETTINGS_FILE), &json)
}

#[cfg(test)]
mod tests {
    use kanata_studio_core::{Action, Intent};

    use super::*;

    struct TempDir(PathBuf);

    impl TempDir {
        fn new(name: &str) -> Self {
            let d = std::env::temp_dir().join(format!("kanata-studio-{}-{name}", std::process::id()));
            let _ = fs::remove_dir_all(&d);
            fs::create_dir_all(&d).unwrap();
            Self(d)
        }
    }

    impl Drop for TempDir {
        fn drop(&mut self) {
            let _ = fs::remove_dir_all(&self.0);
        }
    }

    #[test]
    fn a_new_install_changes_no_keys() {
        let d = TempDir::new("new");
        let h = load(&d.0);
        assert_eq!(h.project(), &Project::blank());
        assert!(!h.dirty());
    }

    #[test]
    fn only_a_marked_folder_is_portable() {
        let d = TempDir::new("portable");
        assert_eq!(portable_in(&d.0), None);
        assert!(!d.0.join(PORTABLE_DATA).exists(), "an installed copy gets no data folder");

        fs::write(d.0.join(PORTABLE_MARKER), "").unwrap();
        assert_eq!(portable_in(&d.0), Some(d.0.clone()));
        assert_eq!(fs::read_dir(d.0.join(PORTABLE_DATA)).unwrap().count(), 0);
    }

    #[test]
    fn a_portable_copy_that_cannot_write_is_not_portable() {
        let d = TempDir::new("read-only");
        fs::write(d.0.join(PORTABLE_MARKER), "").unwrap();
        fs::write(d.0.join(PORTABLE_DATA), "a file where the folder should be").unwrap();
        assert_eq!(portable_in(&d.0), None);
    }

    #[test]
    fn kanata_inside_the_portable_folder_moves_with_it() {
        let d = TempDir::new("moves");
        let (old, new) = (d.0.join("old"), d.0.join("new"));
        fs::create_dir_all(old.join("kanata")).unwrap();
        let inside = old.join("kanata").join("kanata.exe");
        let outside = d.0.join("kanata.exe");
        fs::write(&inside, "").unwrap();
        fs::write(&outside, "").unwrap();

        assert_eq!(relative_to(&old, outside.clone()), outside);
        let stored = relative_to(&old, inside);
        assert_eq!(stored, Path::new("kanata").join("kanata.exe"));

        fs::rename(&old, &new).unwrap();
        assert!(new.join(stored).is_file());
        assert_eq!(new.join(&outside), outside);
    }

    #[test]
    fn unsaved_edits_survive_a_restart() {
        let d = TempDir::new("draft");
        let mut h = load(&d.0);
        h.apply(Intent::SetAction {
            layer: "base".into(),
            key: "caps".into(),
            action: Some(Action::key("esc")),
        })
        .unwrap();
        save_draft(&d.0, h.project()).unwrap();

        let restored = load(&d.0);
        assert_eq!(restored.project(), h.project());
        assert!(restored.dirty(), "still not applied to kanata");

        save(&d.0, restored.project(), "").unwrap();
        let saved = load(&d.0);
        assert_eq!(saved.project(), h.project());
        assert!(!saved.dirty());
    }
}
