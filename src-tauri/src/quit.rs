//! Quitting from the tray, without losing what is not stored anywhere yet.

use std::io;
use std::path::Path;

use kanata_studio_core::History;
use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Manager};
use tauri_specta::Event as _;

use crate::{commands, storage, AppState};

/// What would be gone after quitting.
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq, Serialize, Deserialize, specta::Type)]
pub struct AtRisk {
    /// Text in the window that was not added to the changes.
    pub text: bool,
    /// Unsaved changes that could not be kept for the next start.
    pub changes: bool,
}

/// The user wants to quit, but has to be asked first.
#[derive(Debug, Clone, Serialize, Deserialize, specta::Type, tauri_specta::Event)]
pub struct QuitAsked(pub AtRisk);

/// Unsaved changes are back at the next start, so there is nothing to ask about
/// them. Every edit stores them, but that can fail, for example on a full disk.
fn at_risk(dir: io::Result<impl AsRef<Path>>, history: &History, text: bool) -> AtRisk {
    let keep = || storage::save_draft(dir?.as_ref(), history.project());
    AtRisk { text, changes: history.dirty() && keep().is_err() }
}

/// Quit, or let the window ask if something would be lost.
pub async fn from_tray(app: &AppHandle) {
    let state = app.state::<AppState>();
    let text = *commands::lock(&state.unadded_text);
    let risk = at_risk(storage::dir(app), &commands::lock(&state.history), text);
    if risk == AtRisk::default() || app.get_webview_window("main").is_none() {
        return crate::quit(app).await;
    }
    crate::show_main(app);
    let _ = QuitAsked(risk).emit(app);
}

#[cfg(test)]
mod tests {
    use std::fs;
    use std::path::PathBuf;

    use kanata_studio_core::{Action, Intent};

    use super::*;

    fn folder(name: &str) -> PathBuf {
        let d = std::env::temp_dir().join(format!("kanata-studio-quit-{}-{name}", std::process::id()));
        let _ = fs::remove_dir_all(&d);
        fs::create_dir_all(&d).unwrap();
        d
    }

    fn edited(dir: &Path) -> History {
        let mut h = storage::load(dir);
        let action = Some(Action::key("esc"));
        h.apply(Intent::SetAction { layer: "base".into(), key: "caps".into(), action }).unwrap();
        h
    }

    #[test]
    fn without_changes_nothing_is_lost() {
        let d = folder("nothing");
        assert_eq!(at_risk(Ok(&d), &storage::load(&d), false), AtRisk::default());
        assert_eq!(fs::read_dir(&d).unwrap().count(), 0, "and nothing is written");
        fs::remove_dir_all(d).unwrap();
    }

    #[test]
    fn unsaved_changes_are_kept_for_the_next_start() {
        let d = folder("kept");
        // As if storing them had failed at the time of the edit.
        let h = edited(&d);
        assert_eq!(at_risk(Ok(&d), &h, false), AtRisk::default());
        let next = storage::load(&d);
        assert_eq!(next.project(), h.project());
        assert!(next.dirty(), "still not saved");
        fs::remove_dir_all(d).unwrap();
    }

    #[test]
    fn changes_that_cannot_be_kept_are_at_risk() {
        let d = folder("full");
        let h = edited(&d);
        assert_eq!(at_risk(Ok(d.join("missing")), &h, false), AtRisk { text: false, changes: true });
        let gone: io::Result<PathBuf> = Err(io::ErrorKind::PermissionDenied.into());
        assert_eq!(at_risk(gone, &h, true), AtRisk { text: true, changes: true });
        fs::remove_dir_all(d).unwrap();
    }

    #[test]
    fn text_that_was_not_added_is_at_risk() {
        let d = folder("text");
        assert_eq!(at_risk(Ok(&d), &storage::load(&d), true), AtRisk { text: true, changes: false });
        fs::remove_dir_all(d).unwrap();
    }
}
