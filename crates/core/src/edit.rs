//! Edits the frontend can request. All mutations of a [`Project`] go through
//! [`apply`], which keeps `defsrc` and layer references consistent.

use std::collections::BTreeSet;

use serde::{Deserialize, Serialize};

use crate::model::{Action, AppKeys, AppProfile, Combo, KeyName, Layer, Project};
use crate::validate::is_known_key;

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "specta", derive(specta::Type))]
#[serde(tag = "kind", rename_all = "kebab-case")]
pub enum Intent {
    /// Set or clear (`action: None` means transparent) a key on a layer.
    /// The key is appended to `defsrc` if it is not there yet.
    SetAction {
        layer: String,
        key: KeyName,
        action: Option<Action>,
    },
    AddLayer {
        name: String,
        color: Option<String>,
    },
    RemoveLayer {
        name: String,
    },
    RenameLayer {
        from: String,
        to: String,
    },
    SetLayerColor {
        name: String,
        color: Option<String>,
    },
    /// Choose which keyboard and mouse pictures the editor shows. This never
    /// changes the generated `.kbd`: keys that are not on the new picture keep
    /// their actions.
    SetLayouts {
        layouts: Vec<String>,
    },
    /// Replace the list of key combos.
    SetCombos {
        combos: Vec<Combo>,
    },
    /// Replace the list of programs with keys of their own.
    SetApps {
        apps: Vec<AppProfile>,
    },
    /// Replace the user's own `.kbd` code.
    SetExtra {
        text: String,
    },
    /// Replace the `defcfg` entries.
    SetOptions {
        options: Vec<(String, String)>,
    },
    /// Several edits as one step. All of them apply, or none.
    Batch {
        intents: Vec<Intent>,
    },
}

#[derive(Debug, Clone, PartialEq, Eq, thiserror::Error, Serialize)]
#[cfg_attr(feature = "specta", derive(specta::Type))]
#[serde(tag = "kind", content = "detail", rename_all = "kebab-case")]
pub enum EditError {
    #[error("unknown layer `{0}`")]
    UnknownLayer(String),
    #[error("layer `{0}` already exists")]
    DuplicateLayer(String),
    #[error("`{0}` is not a valid layer name")]
    InvalidLayerName(String),
    #[error("`{0}` is not a key kanata knows")]
    UnknownKey(String),
    #[error("the first layer cannot be removed")]
    CannotRemoveBase,
    #[error("a combo needs at least two different keys")]
    ComboTooSmall,
    #[error("the keys `{0}` are already a combo")]
    DuplicateCombo(String),
    #[error("a name and at least one program are needed")]
    IncompleteApp,
    #[error("`{0}` is already used by another entry")]
    DuplicateProgram(String),
}

fn valid_layer_name(name: &str) -> bool {
    !name.is_empty()
        && name
            .chars()
            .all(|c| c.is_alphanumeric() || matches!(c, '-' | '_'))
}

fn layer_mut<'a>(p: &'a mut Project, name: &str) -> Result<&'a mut Layer, EditError> {
    p.layers
        .iter_mut()
        .find(|l| l.name == name)
        .ok_or_else(|| EditError::UnknownLayer(name.to_owned()))
}

/// Rewrites every `(layer-… name …)` in hand-written code that refers to the
/// layer `from`: to the new name, or to a no-op if the layer is gone. Works on
/// the text, because the rest of it has to stay exactly as it was typed.
fn map_layer_in_text(text: &str, from: &str, to: Option<&str>) -> String {
    let is_end = |c: char| c.is_whitespace() || matches!(c, '(' | ')');
    let mut out = String::with_capacity(text.len());
    let mut rest = text;
    while let Some(open) = rest.find("(layer-") {
        let (before, list) = rest.split_at(open);
        out.push_str(before);
        let name_start = list
            .find(char::is_whitespace)
            .and_then(|i| list[i..].find(|c: char| !c.is_whitespace()).map(|j| i + j));
        let Some(start) = name_start else {
            rest = list;
            break;
        };
        let end = list[start..].find(is_end).map_or(list.len(), |i| start + i);
        let closes = list[end..].trim_start().starts_with(')');
        match to {
            _ if &list[start..end] != from => {
                out.push_str(&list[..end]);
                rest = &list[end..];
            }
            Some(to) => {
                out.push_str(&list[..start]);
                out.push_str(to);
                rest = &list[end..];
            }
            None if closes => {
                out.push_str("XX");
                rest = &list[end + list[end..].find(')').map_or(0, |i| i + 1)..];
            }
            None => {
                out.push_str(&list[..end]);
                rest = &list[end..];
            }
        }
    }
    out.push_str(rest);
    if to.is_none() {
        drop_empty_one_shots(&mut out);
    }
    out
}

/// Kanata refuses `(one-shot 500 XX)`, so the whole action becomes a no-op.
fn drop_empty_one_shots(text: &mut String) {
    let mut from = 0;
    while let Some(open) = text[from..].find("(one-shot").map(|i| from + i) {
        from = open + 1;
        let Some(end) = text[from..].find(['(', ')']).map(|i| from + i) else { return };
        if text[end..].starts_with(')') && text[from..end].trim_end().ends_with(" XX") {
            text.replace_range(open..=end, "XX");
        }
    }
}

/// Rewrite layer references inside an action tree.
fn rename_refs(action: &mut Action, from: &str, to: &str) {
    match action {
        Action::Raw { text } => *text = map_layer_in_text(text, from, Some(to)),
        Action::LayerWhileHeld { layer } | Action::LayerSwitch { layer } if layer == from => {
            to.clone_into(layer);
        }
        Action::TapHold { tap, hold, .. } => {
            rename_refs(tap, from, to);
            rename_refs(hold, from, to);
        }
        Action::OneShot { action, .. } => rename_refs(action, from, to),
        Action::Macro { steps } => steps.iter_mut().for_each(|s| rename_refs(s, from, to)),
        _ => {}
    }
}

/// Replace references to a removed layer with no-ops, at any depth.
fn clear_refs(action: &mut Action, name: &str) {
    match action {
        Action::Raw { text } => *text = map_layer_in_text(text, name, None),
        Action::LayerWhileHeld { layer } | Action::LayerSwitch { layer } if layer == name => {
            *action = Action::NoOp;
        }
        Action::TapHold { tap, hold, .. } => {
            clear_refs(tap, name);
            clear_refs(hold, name);
        }
        Action::OneShot { action: inner, .. } => {
            clear_refs(inner, name);
            if matches!(**inner, Action::NoOp) {
                *action = Action::NoOp;
            }
        }
        Action::Macro { steps } => steps.iter_mut().for_each(|s| clear_refs(s, name)),
        _ => {}
    }
}

fn for_each_action(p: &mut Project, mut f: impl FnMut(&mut Action)) {
    p.layers
        .iter_mut()
        .flat_map(|l| l.map.values_mut())
        .chain(p.aliases.values_mut())
        .chain(p.combos.iter_mut().map(|c| &mut c.action))
        .for_each(&mut f);
}

fn check_combos(combos: &[Combo]) -> Result<(), EditError> {
    let mut seen = BTreeSet::new();
    for c in combos {
        if let Some(k) = c.keys.iter().find(|k| !is_known_key(k)) {
            return Err(EditError::UnknownKey(k.clone()));
        }
        let keys: BTreeSet<&KeyName> = c.keys.iter().collect();
        if keys.len() < 2 || keys.len() != c.keys.len() {
            return Err(EditError::ComboTooSmall);
        }
        if !seen.insert(keys) {
            return Err(EditError::DuplicateCombo(c.keys.join(" + ")));
        }
    }
    Ok(())
}

fn check_apps(p: &Project, apps: &[AppProfile]) -> Result<(), EditError> {
    let mut seen = BTreeSet::new();
    for app in apps {
        if app.name.trim().is_empty() || app.programs.is_empty() || app.programs.iter().any(|x| x.exe.is_empty()) {
            return Err(EditError::IncompleteApp);
        }
        if let Some(layer) = app.layer() {
            // The first layer is what every other program gets.
            if !p.layers.iter().skip(1).any(|l| l.name == layer) {
                return Err(EditError::UnknownLayer(layer.to_owned()));
            }
        }
        for x in &app.programs {
            if !seen.insert(x.exe.to_lowercase()) {
                return Err(EditError::DuplicateProgram(x.name.clone()));
            }
        }
    }
    Ok(())
}

/// Apply one intent.
///
/// # Errors
/// Returns an [`EditError`] and leaves the project unchanged when the intent
/// is invalid.
pub fn apply(p: &mut Project, intent: Intent) -> Result<(), EditError> {
    match intent {
        Intent::SetAction { layer, key, action } => {
            if !is_known_key(&key) {
                return Err(EditError::UnknownKey(key));
            }
            let in_src = p.src.contains(&key);
            let l = layer_mut(p, &layer)?;
            match action {
                None | Some(Action::Transparent) => {
                    l.map.remove(&key);
                }
                Some(a) => {
                    l.map.insert(key.clone(), a);
                    if !in_src {
                        p.src.push(key);
                    }
                }
            }
        }
        Intent::AddLayer { name, color } => {
            if !valid_layer_name(&name) {
                return Err(EditError::InvalidLayerName(name));
            }
            if p.layers.iter().any(|l| l.name == name) {
                return Err(EditError::DuplicateLayer(name));
            }
            p.layers.push(Layer {
                name,
                color,
                map: std::collections::BTreeMap::new(),
            });
        }
        Intent::RemoveLayer { name } => {
            let idx = p
                .layers
                .iter()
                .position(|l| l.name == name)
                .ok_or_else(|| EditError::UnknownLayer(name.clone()))?;
            if idx == 0 {
                return Err(EditError::CannotRemoveBase);
            }
            p.layers.remove(idx);
            // Dangling references would make kanata reject the config.
            for_each_action(p, |a| clear_refs(a, &name));
            p.extra = map_layer_in_text(&p.extra, &name, None);
            // Without its keys, there is nothing left to do in these programs.
            p.apps.retain(|a| a.layer() != Some(&name));
        }
        Intent::RenameLayer { from, to } => {
            if !valid_layer_name(&to) {
                return Err(EditError::InvalidLayerName(to));
            }
            if p.layers.iter().any(|l| l.name == to) {
                return Err(EditError::DuplicateLayer(to));
            }
            to.clone_into(&mut layer_mut(p, &from)?.name);
            for_each_action(p, |a| rename_refs(a, &from, &to));
            p.extra = map_layer_in_text(&p.extra, &from, Some(&to));
            for app in &mut p.apps {
                if let AppKeys::Layer { layer, .. } = &mut app.keys {
                    if *layer == from {
                        layer.clone_from(&to);
                    }
                }
            }
        }
        Intent::SetLayerColor { name, color } => layer_mut(p, &name)?.color = color,
        Intent::SetLayouts { layouts } => p.layouts = layouts,
        Intent::SetCombos { combos } => {
            check_combos(&combos)?;
            // Like changed keys, so kanata handles them on every system.
            for k in combos.iter().flat_map(|c| &c.keys) {
                if !p.src.contains(k) {
                    p.src.push(k.clone());
                }
            }
            p.combos = combos;
        }
        Intent::SetApps { apps } => {
            check_apps(p, &apps)?;
            p.apps = apps;
        }
        Intent::SetExtra { text } => p.extra = text,
        Intent::SetOptions { options } => p.defcfg = options,
        Intent::Batch { intents } => {
            let mut next = p.clone();
            for i in intents {
                apply(&mut next, i)?;
            }
            *p = next;
        }
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::model::AppProgram;

    #[test]
    fn setting_a_new_key_extends_defsrc() {
        let mut p = Project::starter();
        apply(
            &mut p,
            Intent::SetAction {
                layer: "base".into(),
                key: "mmid".into(),
                action: Some(Action::key("ret")),
            },
        )
        .unwrap();
        assert_eq!(p.src.last().map(String::as_str), Some("mmid"));
    }

    #[test]
    fn unknown_keys_are_rejected() {
        let mut p = Project::starter();
        let err = apply(
            &mut p,
            Intent::SetAction {
                layer: "base".into(),
                key: "nope".into(),
                action: None,
            },
        )
        .unwrap_err();
        assert_eq!(err, EditError::UnknownKey("nope".into()));
    }

    #[test]
    fn rename_updates_nested_references() {
        let mut p = Project::starter();
        apply(
            &mut p,
            Intent::RenameLayer {
                from: "nav".into(),
                to: "arrows".into(),
            },
        )
        .unwrap();
        let rendered = crate::render(&p);
        assert!(rendered.contains("(layer-while-held arrows)"), "{rendered}");
        assert!(!rendered.contains(" nav"), "{rendered}");
    }

    #[test]
    fn removing_a_layer_clears_references_and_stays_valid() {
        let mut p = Project::starter();
        apply(&mut p, Intent::RemoveLayer { name: "nav".into() }).unwrap();
        let text = crate::render(&p);
        crate::validate(&text, std::collections::HashMap::new()).unwrap();
    }

    #[test]
    fn a_failing_batch_changes_nothing() {
        let mut p = Project::blank();
        let err = apply(
            &mut p,
            Intent::Batch {
                intents: vec![
                    Intent::AddLayer {
                        name: "arrows".into(),
                        color: None,
                    },
                    Intent::RemoveLayer { name: "nope".into() },
                ],
            },
        );
        assert_eq!(err, Err(EditError::UnknownLayer("nope".into())));
        assert_eq!(p, Project::blank());
    }

    #[test]
    fn hand_written_code_follows_layer_changes() {
        let text = "(tap-dance 200 ((layer-while-held nav) (layer-switch  nav-2) (layer-switch nav) nav))";
        assert_eq!(
            map_layer_in_text(text, "nav", Some("arrows")),
            "(tap-dance 200 ((layer-while-held arrows) (layer-switch  nav-2) (layer-switch arrows) nav))"
        );
        assert_eq!(
            map_layer_in_text(text, "nav", None),
            "(tap-dance 200 (XX (layer-switch  nav-2) XX nav))"
        );
        // Unfinished code is left alone.
        for t in ["(layer-switch", "(layer-switch ", "a (layer-", "(layer-switch nav"] {
            assert_eq!(map_layer_in_text(t, "nav", None), t);
        }
        assert_eq!(map_layer_in_text("(layer-switch 方向键)", "方向键", Some("nav")), "(layer-switch nav)");
    }

    #[test]
    fn combos_are_checked() {
        let combo = |keys: &[&str]| Combo {
            keys: keys.iter().map(|k| (*k).to_owned()).collect(),
            action: Action::key("esc"),
            timeout_ms: 50,
        };
        let set = |combos| apply(&mut Project::blank(), Intent::SetCombos { combos });
        assert_eq!(set(vec![combo(&["j", "k"]), combo(&["j", "l"])]), Ok(()));
        assert_eq!(set(vec![combo(&["j"])]), Err(EditError::ComboTooSmall));
        assert_eq!(set(vec![combo(&["j", "j"])]), Err(EditError::ComboTooSmall));
        assert_eq!(set(vec![combo(&["j", "nope"])]), Err(EditError::UnknownKey("nope".into())));
        assert_eq!(
            set(vec![combo(&["j", "k"]), combo(&["k", "j"])]),
            Err(EditError::DuplicateCombo("k + j".into()))
        );
    }

    fn app(exe: &str, layer: Option<&str>) -> AppProfile {
        AppProfile {
            name: "Work".into(),
            programs: vec![AppProgram {
                exe: exe.into(),
                name: exe.into(),
                game: false,
            }],
            keys: layer.map_or(AppKeys::Off, |l| AppKeys::Layer {
                layer: l.into(),
                combos: true,
            }),
        }
    }

    #[test]
    fn apps_are_checked() {
        let set = |apps| apply(&mut Project::starter(), Intent::SetApps { apps });
        assert_eq!(set(vec![app("a.exe", Some("nav")), app("b.exe", Some("nav")), app("c.exe", None)]), Ok(()));
        assert_eq!(set(vec![app("a.exe", Some("nope"))]), Err(EditError::UnknownLayer("nope".into())));
        assert_eq!(set(vec![app("a.exe", Some("base"))]), Err(EditError::UnknownLayer("base".into())));
        assert_eq!(
            set(vec![app("a.exe", None), app("A.EXE", Some("nav"))]),
            Err(EditError::DuplicateProgram("A.EXE".into()))
        );
        assert_eq!(set(vec![app("", None)]), Err(EditError::IncompleteApp));
        assert_eq!(set(vec![AppProfile { name: " ".into(), ..app("a.exe", None) }]), Err(EditError::IncompleteApp));
        assert_eq!(set(vec![AppProfile { programs: vec![], ..app("a.exe", None) }]), Err(EditError::IncompleteApp));
    }

    #[test]
    fn apps_follow_their_layer() {
        let mut p = Project::starter();
        let apps = vec![app("a.exe", Some("nav")), app("b.exe", None)];
        apply(&mut p, Intent::SetApps { apps }).unwrap();
        apply(&mut p, Intent::RenameLayer { from: "nav".into(), to: "work".into() }).unwrap();
        assert_eq!(p.apps, [app("a.exe", Some("work")), app("b.exe", None)]);
        apply(&mut p, Intent::RemoveLayer { name: "work".into() }).unwrap();
        assert_eq!(p.apps, [app("b.exe", None)]);
    }

    #[test]
    fn base_layer_cannot_be_removed() {
        let mut p = Project::starter();
        assert_eq!(
            apply(&mut p, Intent::RemoveLayer { name: "base".into() }),
            Err(EditError::CannotRemoveBase)
        );
    }
}
