//! Undo, redo and "has unsaved changes" for a [`Project`].

use crate::edit::{apply, EditError, Intent};
use crate::model::Project;

/// Steps kept. Projects are a few kilobytes, so this stays small.
const MAX_STEPS: usize = 200;

/// The project being edited, plus what is needed to step back.
#[derive(Debug, Clone)]
pub struct History {
    current: Project,
    /// What kanata uses, as last written to disk.
    saved: Project,
    undo: Vec<Project>,
    redo: Vec<Project>,
}

/// True if both produce the same configuration. The chosen keyboard picture is
/// a view preference, so it neither counts as unsaved nor as an undo step.
fn same_config(a: &Project, b: &Project) -> bool {
    // Every field is named, so a new one cannot be forgotten here: without it,
    // edits to that field would neither be saved as changes nor be undoable.
    let Project {
        layouts: _,
        defcfg,
        src,
        layers,
        aliases,
        combos,
        extra,
        apps,
    } = a;
    *defcfg == b.defcfg
        && *src == b.src
        && *layers == b.layers
        && *aliases == b.aliases
        && *combos == b.combos
        && *extra == b.extra
        && *apps == b.apps
}

impl History {
    /// `current` differs from `saved` when unsaved edits were restored.
    #[must_use]
    pub const fn new(current: Project, saved: Project) -> Self {
        Self {
            current,
            saved,
            undo: Vec::new(),
            redo: Vec::new(),
        }
    }

    #[must_use]
    pub const fn project(&self) -> &Project {
        &self.current
    }

    /// What kanata uses, without the edits since the last save.
    #[must_use]
    pub const fn saved(&self) -> &Project {
        &self.saved
    }

    #[must_use]
    pub fn dirty(&self) -> bool {
        !same_config(&self.current, &self.saved)
    }

    #[must_use]
    pub fn can_undo(&self) -> bool {
        !self.undo.is_empty()
    }

    #[must_use]
    pub fn can_redo(&self) -> bool {
        !self.redo.is_empty()
    }

    /// Apply one intent as one undo step.
    ///
    /// # Errors
    /// Returns an [`EditError`] and changes nothing when the intent is invalid.
    pub fn apply(&mut self, intent: Intent) -> Result<(), EditError> {
        let mut next = self.current.clone();
        apply(&mut next, intent)?;
        self.replace(next);
        Ok(())
    }

    /// Put every key back to normal. Can be undone like any other edit.
    pub fn reset(&mut self) {
        let layouts = self.current.layouts.clone();
        self.replace(Project {
            layouts,
            ..Project::blank()
        });
    }

    fn replace(&mut self, next: Project) {
        let previous = std::mem::replace(&mut self.current, next);
        if same_config(&previous, &self.current) {
            return;
        }
        if self.undo.len() == MAX_STEPS {
            self.undo.remove(0);
        }
        self.undo.push(previous);
        self.redo.clear();
    }

    /// Step back. Does nothing when there is no earlier step.
    pub fn undo(&mut self) {
        if let Some(p) = self.undo.pop() {
            let previous = self.step_to(p);
            self.redo.push(previous);
        }
    }

    /// Step forward again after [`Self::undo`].
    pub fn redo(&mut self) {
        if let Some(p) = self.redo.pop() {
            let previous = self.step_to(p);
            self.undo.push(previous);
        }
    }

    fn step_to(&mut self, mut p: Project) -> Project {
        p.layouts.clone_from(&self.current.layouts);
        std::mem::replace(&mut self.current, p)
    }

    /// Record what was written to disk. Takes the written project because it
    /// may have been edited again in the meantime.
    pub fn mark_saved(&mut self, written: Project) {
        self.saved = written;
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::model::{Action, Combo};

    fn fresh() -> History {
        History::new(Project::blank(), Project::blank())
    }

    fn set(key: &str, to: &str) -> Intent {
        Intent::SetAction {
            layer: "base".into(),
            key: key.into(),
            action: Some(Action::key(to)),
        }
    }

    #[test]
    fn undo_and_redo_restore_each_step() {
        let mut h = fresh();
        h.apply(set("caps", "esc")).unwrap();
        let one = h.project().clone();
        h.apply(set("a", "b")).unwrap();
        let two = h.project().clone();

        h.undo();
        assert_eq!(h.project(), &one);
        h.undo();
        assert_eq!(h.project(), &Project::blank());
        assert!(!h.can_undo());
        h.redo();
        h.redo();
        assert_eq!(h.project(), &two);
        assert!(!h.can_redo());
    }

    #[test]
    fn a_new_edit_drops_the_redo_steps() {
        let mut h = fresh();
        h.apply(set("caps", "esc")).unwrap();
        h.undo();
        h.apply(set("a", "b")).unwrap();
        assert!(!h.can_redo());
    }

    #[test]
    fn dirty_compares_with_what_was_saved() {
        let mut h = fresh();
        assert!(!h.dirty());
        h.apply(set("caps", "esc")).unwrap();
        assert!(h.dirty());
        let written = h.project().clone();
        h.mark_saved(written);
        assert!(!h.dirty());
        h.undo();
        assert!(h.dirty(), "undoing past a save is an unsaved change");
    }

    /// Undo must take back the edit that was made last, not the one before it.
    #[test]
    fn combos_own_code_and_options_are_edits_too() {
        for intent in [
            Intent::SetCombos {
                combos: vec![Combo {
                    keys: vec!["j".into(), "k".into()],
                    action: Action::key("esc"),
                    timeout_ms: 50,
                }],
            },
            Intent::SetExtra {
                text: "(defoverrides (lalt h) (left))".into(),
            },
            Intent::SetOptions {
                options: vec![("process-unmapped-keys".into(), "no".into())],
            },
        ] {
            let mut h = fresh();
            h.apply(set("caps", "esc")).unwrap();
            let before = h.project().clone();
            h.mark_saved(before.clone());

            h.apply(intent.clone()).unwrap();
            assert!(h.dirty(), "{intent:?} is an unsaved change");
            h.undo();
            assert_eq!(h.project(), &before, "{intent:?} is one undo step");
            assert!(!h.dirty());
        }
    }

    #[test]
    fn failed_and_empty_edits_add_no_step() {
        let mut h = fresh();
        assert!(h.apply(set("nope", "esc")).is_err());
        h.apply(Intent::SetAction {
            layer: "base".into(),
            key: "a".into(),
            action: None,
        })
        .unwrap();
        assert!(!h.can_undo());
    }

    #[test]
    fn choosing_a_keyboard_is_kept_across_undo_and_is_not_an_unsaved_change() {
        let mut h = fresh();
        h.apply(set("caps", "esc")).unwrap();
        h.apply(Intent::SetLayouts {
            layouts: vec!["ansi_60".into()],
        })
        .unwrap();
        h.undo();
        assert_eq!(h.project().layouts, ["ansi_60"]);
        assert!(!h.dirty());
        assert!(!h.can_undo());
    }

    #[test]
    fn reset_can_be_undone_and_keeps_the_keyboard() {
        let mut h = History::new(Project::starter(), Project::starter());
        h.apply(Intent::SetLayouts {
            layouts: vec!["ansi_60".into()],
        })
        .unwrap();
        let before = h.project().clone();
        h.reset();
        assert_eq!(h.project().layers, Project::blank().layers);
        assert_eq!(h.project().layouts, ["ansi_60"]);
        h.undo();
        assert_eq!(h.project(), &before);
    }
}
