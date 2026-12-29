//! Persistence in the OS app-config directory.
//! Writes are atomic (temp file + rename) so kanata never reads a half file.

use std::fs;
use std::io::{self, Write as _};
use std::path::{Path, PathBuf};

use kanata_studio_core::{History, Project};
use tauri::{AppHandle, Manager};

use crate::settings::Settings;

const PROJECT_FILE: &str = "project.json";
/// Edits that were not saved yet, so closing the app never loses work.
const DRAFT_FILE: &str = "draft.json";
const SETTINGS_FILE: &str = "settings.json";
pub const GENERATED_KBD: &str = "studio.generated.kbd";

pub fn dir(app: &AppHandle) -> io::Result<PathBuf> {
    let d = app
        .path()
        .app_config_dir()
        .map_err(|e| io::Error::other(e.to_string()))?;
    fs::create_dir_all(&d)?;
    Ok(d)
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
