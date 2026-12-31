//! Undo, redo and "has unsaved changes" for a [`Project`].

use std::collections::BTreeMap;

use crate::edit::{apply, EditError, Intent};
use crate::model::{Action, AppProfile, Combo, Project};
use crate::render::render_action;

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

/// True if there is nothing to undo between the two. The chosen keyboard
/// picture is a view preference, so choosing one is no step.
fn same_config(a: &Project, b: &Project) -> bool {
    // Every field is named, so a new one cannot be forgotten here: without it,
    // edits to that field could not be undone.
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

/// How many entries were added, removed or replaced.
fn count_differing<T: PartialEq>(a: &[T], b: &[T]) -> usize {
    let missing = |from: &[T], other: &[T]| from.iter().filter(|x| !other.contains(x)).count();
    missing(a, b).max(missing(b, a))
}

fn count_differing_values<K: Ord, V: PartialEq>(a: &BTreeMap<K, V>, b: &BTreeMap<K, V>) -> usize {
    let changed = a.iter().filter(|(k, v)| b.get(k) != Some(v)).count();
    changed + b.keys().filter(|k| !a.contains_key(k)).count()
}

/// What the actions do, however they were entered.
fn rendered<K: Ord + Clone>(actions: &BTreeMap<K, Action>) -> BTreeMap<K, String> {
    actions.iter().map(|(k, a)| (k.clone(), render_action(a))).collect()
}

/// The order in which the keys of a combo or the programs were chosen, and the
/// order in the lists, mean nothing.
fn combo_items(combos: &[Combo]) -> Vec<(Vec<String>, String, u16)> {
    let item = |c: &Combo| {
        let mut keys = c.keys.clone();
        keys.sort_unstable();
        (keys, render_action(&c.action), c.timeout_ms)
    };
    combos.iter().map(item).collect()
}

fn app_items(apps: &[AppProfile]) -> Vec<AppProfile> {
    let mut apps = apps.to_vec();
    for app in &mut apps {
        app.programs.sort_by(|a, b| a.exe.cmp(&b.exe));
    }
    apps
}

fn same_color(a: Option<&String>, b: Option<&String>) -> bool {
    a.map(|c| c.to_ascii_lowercase()) == b.map(|c| c.to_ascii_lowercase())
}

/// How many keys, layers, combos and so on are different from what was saved,
/// as people would count them. How often one was edited does not matter, and
/// neither does the way back: something that is as it was does not count.
fn count_changes(current: &Project, saved: &Project) -> usize {
    // Every field is named, so a new one cannot be forgotten here: without it,
    // edits to that field would not be offered for saving.
    let Project {
        // A view preference.
        layouts: _,
        defcfg,
        // Only which keys were ever changed. It keeps those that are back to normal.
        src: _,
        layers,
        aliases,
        combos,
        extra,
        apps,
    } = current;
    let mut saved = saved.clone();
    let has = |p: &Project, name: &str| p.layers.iter().any(|l| l.name == name);

    // A renamed layer is one change, not one for every key that opens it.
    let mut renamed = Vec::new();
    for (i, layer) in layers.iter().enumerate() {
        let Some(old) = saved.layers.get(i).map(|l| l.name.clone()) else { break };
        if !has(&saved, &layer.name) && !has(current, &old) {
            let to = layer.name.clone();
            if apply(&mut saved, Intent::RenameLayer { from: old, to }).is_ok() {
                renamed.push(&layer.name);
            }
        }
    }

    let mut count = 0;
    for layer in layers {
        let old = saved.layers.iter().find(|l| l.name == layer.name);
        let same = old.is_some_and(|l| same_color(l.color.as_ref(), layer.color.as_ref()));
        count += usize::from(!same || renamed.contains(&&layer.name));
        count += count_differing_values(&rendered(&layer.map), &old.map(|l| rendered(&l.map)).unwrap_or_default());
    }
    count += saved.layers.iter().filter(|l| !has(current, &l.name)).count();

    let options = |list: &[(String, String)]| list.iter().cloned().collect::<BTreeMap<_, _>>();
    count
        + count_differing_values(&rendered(aliases), &rendered(&saved.aliases))
        + count_differing(&combo_items(combos), &combo_items(&saved.combos))
        + count_differing_values(&options(defcfg), &options(&saved.defcfg))
        + count_differing(&app_items(apps), &app_items(&saved.apps))
        + usize::from(extra.trim() != saved.extra.trim())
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

    /// True if anything is not saved yet.
    #[must_use]
    pub fn dirty(&self) -> bool {
        self.changes() > 0
    }

    /// How many keys, layers, combos and so on are not saved yet.
    #[must_use]
    pub fn changes(&self) -> u32 {
        u32::try_from(count_changes(&self.current, &self.saved)).unwrap_or(u32::MAX)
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
    use crate::model::Mod;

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

    fn saved_with(edits: impl IntoIterator<Item = Intent>) -> History {
        let mut h = fresh();
        for e in edits {
            h.apply(e).unwrap();
        }
        let written = h.project().clone();
        h.mark_saved(written);
        assert_eq!(h.changes(), 0);
        h
    }

    fn add_layer(name: &str) -> Intent {
        Intent::AddLayer {
            name: name.into(),
            color: None,
        }
    }

    #[test]
    fn changes_are_counted_by_key_not_by_edit() {
        let mut h = fresh();
        h.apply(set("caps", "esc")).unwrap();
        h.apply(set("caps", "tab")).unwrap();
        assert_eq!(h.changes(), 1);
        h.apply(set("a", "b")).unwrap();
        assert_eq!(h.changes(), 2);
        h.undo();
        h.undo();
        h.undo();
        assert_eq!(h.changes(), 0);
    }

    fn set_on(layer: &str, key: &str, action: Option<Action>) -> Intent {
        Intent::SetAction {
            layer: layer.into(),
            key: key.into(),
            action,
        }
    }

    #[test]
    fn three_edits_to_one_key_are_one_change() {
        let mut h = fresh();
        for to in ["b", "c", "d"] {
            h.apply(set("a", to)).unwrap();
            assert_eq!(h.changes(), 1);
        }
        assert!(h.dirty());
    }

    #[test]
    fn an_edit_that_is_undone_does_not_count() {
        let mut h = saved_with([set("caps", "esc")]);
        h.apply(set("a", "b")).unwrap();
        h.apply(set("caps", "tab")).unwrap();
        assert_eq!(h.changes(), 2);
        h.undo();
        assert_eq!(h.changes(), 1);
        h.undo();
        assert_eq!(h.changes(), 0);
        assert!(!h.dirty());
        h.redo();
        assert_eq!(h.changes(), 1);
    }

    /// Going back by hand leaves traces that undo does not, such as the key in
    /// `defsrc` or another order in a list. They mean nothing.
    #[test]
    fn what_is_set_back_by_hand_does_not_count() {
        let combo = |keys: [&str; 2], to: &str| Combo {
            keys: keys.map(String::from).to_vec(),
            action: Action::key(to),
            timeout_ms: 50,
        };
        let combos = |combos: Vec<Combo>| Intent::SetCombos { combos };
        let program = |exe: &str| crate::model::AppProgram {
            exe: exe.into(),
            name: exe.into(),
            game: false,
        };
        let apps = |exes: [&str; 2]| Intent::SetApps {
            apps: vec![AppProfile {
                name: "Games".into(),
                programs: exes.map(program).to_vec(),
                keys: crate::model::AppKeys::Off,
            }],
        };
        let extra = |text: &str| Intent::SetExtra { text: text.into() };
        let color = |c: &str| Intent::SetLayerColor {
            name: "nav".into(),
            color: Some(c.into()),
        };
        let remove = || Intent::RemoveLayer { name: "nav".into() };
        let rename = |from: &str, to: &str| Intent::RenameLayer {
            from: from.into(),
            to: to.into(),
        };
        let two = || combos(vec![combo(["j", "k"], "esc"), combo(["d", "f"], "tab")]);
        let mods = |mods: Vec<Mod>| Action::Key { name: "t".into(), mods };

        let start = [
            set("caps", "esc"),
            set_on("base", "t", Some(mods(vec![Mod::Ctrl, Mod::Shift]))),
            add_layer("nav"),
            color("#0072B2"),
            add_layer("num"),
            two(),
            apps(["a.exe", "b.exe"]),
            extra("(defalias x y)"),
        ];
        let ways: [(&str, Vec<Intent>); 11] = [
            ("a key that was normal", vec![set("a", "b"), set_on("base", "a", None)]),
            ("a key that was changed", vec![set("caps", "tab"), set("caps", "esc")]),
            ("a key that was reset", vec![set_on("base", "caps", None), set("caps", "esc")]),
            ("a key on another layer", vec![set_on("nav", "h", Some(Action::key("left"))), set_on("nav", "h", None)]),
            ("the same shortcut", vec![set("t", "t"), set_on("base", "t", Some(mods(vec![Mod::Shift, Mod::Ctrl])))]),
            ("a new combo", vec![combos(vec![combo(["q", "w"], "esc")]), two()]),
            ("a combo made again", vec![combos(vec![combo(["d", "f"], "tab")]), combos(vec![combo(["d", "f"], "tab"), combo(["k", "j"], "esc")])]),
            ("a layer made again", vec![remove(), add_layer("nav"), color("#0072b2")]),
            ("a layer renamed twice", vec![rename("nav", "arrows"), rename("arrows", "nav")]),
            ("a program added again", vec![apps(["b.exe", "c.exe"]), apps(["b.exe", "a.exe"])]),
            ("own code", vec![extra("(defalias x z)"), extra("(defalias x y)\n")]),
        ];
        for (what, way) in ways {
            let mut h = saved_with(start.clone());
            let last = way.len() - 1;
            for (i, edit) in way.into_iter().enumerate() {
                h.apply(edit).unwrap();
                assert_eq!(h.dirty(), h.changes() > 0);
                if i < last {
                    assert!(h.changes() > 0, "{what}, on the way");
                }
            }
            assert_eq!(h.changes(), 0, "{what}");
            assert!(h.can_undo(), "{what} is still a step to undo");
        }
    }

    #[test]
    fn a_layer_with_another_name_and_colour_is_one_change() {
        let mut h = saved_with([add_layer("nav")]);
        h.apply(Intent::RenameLayer {
            from: "nav".into(),
            to: "arrows".into(),
        })
        .unwrap();
        h.apply(Intent::SetLayerColor {
            name: "arrows".into(),
            color: Some("#E69F00".into()),
        })
        .unwrap();
        assert_eq!(h.changes(), 1);
    }

    #[test]
    fn a_new_layer_counts_with_the_keys_on_it() {
        let mut h = saved_with([]);
        h.apply(add_layer("nav")).unwrap();
        assert_eq!(h.changes(), 1);
        h.apply(Intent::SetAction {
            layer: "nav".into(),
            key: "h".into(),
            action: Some(Action::key("left")),
        })
        .unwrap();
        assert_eq!(h.changes(), 2);
    }

    #[test]
    fn a_renamed_layer_is_one_change_even_if_keys_open_it() {
        let open = |key: &str| Intent::SetAction {
            layer: "base".into(),
            key: key.into(),
            action: Some(Action::LayerWhileHeld { layer: "nav".into() }),
        };
        let mut h = saved_with([add_layer("nav"), open("caps"), open("spc")]);
        h.apply(Intent::RenameLayer {
            from: "nav".into(),
            to: "arrows".into(),
        })
        .unwrap();
        assert_eq!(h.changes(), 1);
    }

    #[test]
    fn a_changed_combo_is_one_change() {
        let combos = |ms| Intent::SetCombos {
            combos: vec![Combo {
                keys: vec!["j".into(), "k".into()],
                action: Action::key("esc"),
                timeout_ms: ms,
            }],
        };
        let mut h = saved_with([combos(50)]);
        h.apply(combos(80)).unwrap();
        assert_eq!(h.changes(), 1);
        h.apply(Intent::SetCombos { combos: vec![] }).unwrap();
        assert_eq!(h.changes(), 1);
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
