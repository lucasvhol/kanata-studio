use std::collections::HashMap;

use kanata_studio_core::{apply, is_known_key, render, render_action, validate, Action, Combo, Intent, Mod, Project};

#[test]
fn starter_renders_stably() {
    insta::assert_snapshot!(render(&Project::starter()));
}

#[test]
fn starter_is_accepted_by_kanata_parser() {
    let text = render(&Project::starter());
    validate(&text, HashMap::new()).unwrap_or_else(|p| panic!("{p:#?}\n---\n{text}"));
}

/// The first launch starts kanata with this, so it has to be valid.
#[test]
fn blank_is_accepted_by_kanata_parser() {
    let text = render(&Project::blank());
    validate(&text, HashMap::new()).unwrap_or_else(|p| panic!("{p:#?}\n---\n{text}"));
}

/// Layer names come from the user's language, for example Chinese.
#[test]
fn non_latin_layer_names_are_accepted_by_kanata_parser() {
    let mut p = Project::blank();
    let layer = String::from("方向键");
    apply(
        &mut p,
        Intent::Batch {
            intents: vec![
                Intent::AddLayer { name: layer.clone(), color: None },
                Intent::SetAction {
                    layer: "base".into(),
                    key: "caps".into(),
                    action: Some(Action::LayerWhileHeld { layer }),
                },
            ],
        },
    )
    .unwrap();
    let text = render(&p);
    validate(&text, HashMap::new()).unwrap_or_else(|p| panic!("{p:#?}\n---\n{text}"));
}

#[test]
fn chord_modifiers_are_sorted_and_deduplicated() {
    let a = Action::Key {
        name: "tab".into(),
        mods: vec![Mod::Shift, Mod::Ctrl, Mod::Shift],
    };
    assert_eq!(render_action(&a), "C-S-tab");
}

#[test]
fn unknown_layer_reports_a_location() {
    let mut p = Project::starter();
    p.layers[0]
        .map
        .insert("a".into(), Action::LayerSwitch { layer: "missing".into() });
    let text = render(&p);
    let problem = validate(&text, HashMap::new()).expect_err("must fail");
    assert!(problem.line.is_some(), "{problem:#?}");
    let help = problem.help.expect("kanata explains the problem");
    assert!(!help.is_empty() && !help.contains("https://"), "{help}");
}

#[test]
fn mouse_buttons_are_known_keys() {
    for k in ["mlft", "mrgt", "mmid", "mbck", "mfwd", "mwu", "mwd"] {
        assert!(is_known_key(k), "{k}");
    }
    assert!(!is_known_key("definitely-not-a-key"));
}

#[test]
fn model_roundtrips_through_json() {
    let p = Project::starter();
    let json = serde_json::to_string(&p).unwrap();
    let back: Project = serde_json::from_str(&json).unwrap();
    assert_eq!(p, back);
}

/// Projects saved before combos and own code existed still load.
#[test]
fn older_projects_load() {
    let mut json = serde_json::to_value(Project::starter()).unwrap();
    let fields = json.as_object_mut().unwrap();
    fields.remove("combos");
    fields.remove("extra");
    assert_eq!(serde_json::from_value::<Project>(json).unwrap(), Project::starter());
}

#[test]
fn combos_options_and_own_code_are_accepted_by_kanata_parser() {
    let mut p = Project::blank();
    let combo = |keys: [&str; 2], action| Combo {
        keys: keys.map(String::from).to_vec(),
        action,
        timeout_ms: 50,
    };
    apply(
        &mut p,
        Intent::Batch {
            intents: vec![
                Intent::AddLayer { name: "nav".into(), color: None },
                Intent::SetCombos {
                    combos: vec![
                        combo(["j", "k"], Action::key("esc")),
                        combo(["mlft", "mrgt"], Action::LayerWhileHeld { layer: "nav".into() }),
                    ],
                },
                Intent::SetOptions {
                    options: vec![
                        ("process-unmapped-keys".into(), "yes".into()),
                        ("concurrent-tap-hold".into(), "no".into()),
                    ],
                },
                Intent::SetExtra { text: "(defoverrides (lsft bspc) (del))".into() },
            ],
        },
    )
    .unwrap();
    let check = |p: &Project| {
        let text = render(p);
        validate(&text, HashMap::new()).unwrap_or_else(|e| panic!("{e:#?}\n---\n{text}"));
        text
    };
    let text = check(&p);
    assert_eq!(text.matches("concurrent-tap-hold").count(), 1, "{text}");

    // A combo for a layer that is deleted does nothing, instead of breaking the file.
    apply(&mut p, Intent::RemoveLayer { name: "nav".into() }).unwrap();
    assert!(check(&p).contains("(mlft mrgt) XX 50"));
}

/// Every place a layer can be used in has to survive deleting the layer.
#[test]
fn deleting_a_layer_never_breaks_the_file() {
    let nav = || Action::LayerWhileHeld { layer: "nav".into() };
    let raw = |text: &str| Action::Raw { text: text.into() };
    for action in [
        nav(),
        Action::OneShot { action: Box::new(nav()), timeout_ms: 500 },
        Action::TapHold { tap: Box::new(raw("(one-shot 500 (layer-while-held nav))")), hold: Box::new(nav()), tap_ms: 200, hold_ms: 200 },
        raw("(one-shot 500 (layer-while-held nav))"),
        raw("(tap-dance 200 (a (layer-switch nav)))"),
        raw("(multi lctl (layer-while-held nav))"),
        raw("(fork a (layer-while-held nav) (lsft))"),
    ] {
        let mut p = Project::blank();
        apply(&mut p, Intent::AddLayer { name: "nav".into(), color: None }).unwrap();
        apply(&mut p, Intent::SetAction { layer: "base".into(), key: "caps".into(), action: Some(action) }).unwrap();
        let before = render(&p);
        validate(&before, HashMap::new()).unwrap_or_else(|e| panic!("{e:#?}\n---\n{before}"));
        apply(&mut p, Intent::RemoveLayer { name: "nav".into() }).unwrap();
        let after = render(&p);
        validate(&after, HashMap::new()).unwrap_or_else(|e| panic!("{e:#?}\n---\n{after}"));
    }
}
