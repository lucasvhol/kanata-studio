//! Presses keys in kanata's own engine to see what programs with keys of their
//! own get. The app switches between them like here, with `set_default_layer`.

use std::collections::HashMap;

use kanata_keyberon::key_code::KeyCode;
use kanata_keyberon::layout::Event;
use kanata_parser::cfg::{new_from_str, KanataLayout};
use kanata_parser::keys::{str_to_oscode, OsCode};
use kanata_studio_core::{
    apply, render, validate, Action, AppKeys, AppProfile, AppProgram, Combo, Intent, Project,
};

/// `caps` is Esc or opens `nav`, `s` is ← on `nav`, `j` + `k` is Enter, and in
/// the game `a` is `b`.
fn project(combos: bool) -> Project {
    let mut p = Project::starter();
    let steps = vec![
        Intent::SetCombos {
            combos: vec![Combo {
                keys: vec!["j".into(), "k".into()],
                action: Action::key("ret"),
                timeout_ms: 50,
            }],
        },
        Intent::AddLayer { name: "games".into(), color: None },
        Intent::SetAction {
            layer: "games".into(),
            key: "a".into(),
            action: Some(Action::key("b")),
        },
        Intent::SetApps {
            apps: vec![AppProfile {
                name: "Games".into(),
                programs: vec![AppProgram {
                    exe: "game.exe".into(),
                    name: "Game".into(),
                    game: true,
                }],
                keys: AppKeys::Layer { layer: "games".into(), combos },
            }],
        },
    ];
    apply(&mut p, Intent::Batch { intents: steps }).unwrap();
    p
}

struct Kanata {
    layout: KanataLayout,
    layers: Vec<String>,
}

impl Kanata {
    fn start(p: &Project) -> Self {
        let text = render(p);
        validate(&text, HashMap::new()).unwrap();
        let cfg = new_from_str(&text, HashMap::default()).unwrap();
        Self {
            layout: cfg.layout,
            layers: p.layers.iter().map(|l| l.name.clone()).collect(),
        }
    }

    fn switch(&mut self, layer: &str) {
        let i = self.layers.iter().position(|l| l == layer).unwrap();
        self.layout.bm().set_default_layer(i);
    }

    fn code(key: &str) -> u16 {
        str_to_oscode(key).unwrap().into()
    }

    fn wait(&mut self, ms: usize) -> Vec<KeyCode> {
        let mut seen = Vec::new();
        for _ in 0..ms {
            self.layout.bm().tick();
            for k in self.layout.b().keycodes() {
                if !seen.contains(&k) {
                    seen.push(k);
                }
            }
        }
        seen
    }

    fn press(&mut self, key: &str) -> Vec<KeyCode> {
        self.layout.bm().event(Event::Press(0, Self::code(key)));
        self.wait(5)
    }

    fn release(&mut self, key: &str) -> Vec<KeyCode> {
        self.layout.bm().event(Event::Release(0, Self::code(key)));
        self.wait(5)
    }

    /// Everything that is sent while these keys go down and up again.
    fn tap(&mut self, keys: &[&str], hold_ms: usize) -> Vec<KeyCode> {
        let mut seen = Vec::new();
        for k in keys {
            seen.extend(self.press(k));
        }
        seen.extend(self.wait(hold_ms));
        for k in keys {
            seen.extend(self.release(k));
        }
        seen.extend(self.wait(300));
        seen.dedup();
        assert_eq!(self.layout.b().keycodes().count(), 0, "a key is stuck");
        seen
    }
}

fn keys(names: &[&str]) -> Vec<KeyCode> {
    names.iter().map(|n| str_to_oscode(n).unwrap()).map(OsCode::into).collect()
}

#[test]
fn only_the_changed_keys_differ() {
    let mut k = Kanata::start(&project(true));
    assert_eq!(k.tap(&["a"], 5), keys(&["a"]));
    k.switch("games");
    assert_eq!(k.tap(&["a"], 5), keys(&["b"]));
    // Not on that layer, so as everywhere: tap for Esc, hold for arrows.
    assert_eq!(k.tap(&["caps"], 5), keys(&["esc"]));
    k.press("caps");
    k.wait(250);
    assert_eq!(k.tap(&["s"], 5), keys(&["left"]));
    // A key that no layer changes still falls through the held layer.
    assert_eq!(k.tap(&["a"], 5), keys(&["b"]));
    k.release("caps");
    assert_eq!(k.tap(&["s"], 5), keys(&["s"]));
    k.switch("base");
    assert_eq!(k.tap(&["a"], 5), keys(&["a"]));
}

#[test]
fn combos_can_be_turned_off() {
    for (combos, expected) in [(true, &["ret"][..]), (false, &["j", "k"][..])] {
        let mut k = Kanata::start(&project(combos));
        assert_eq!(k.tap(&["j", "k"], 80), keys(&["ret"]));
        k.switch("games");
        let sent = k.tap(&["j", "k"], 80);
        assert_eq!(sent.first(), keys(expected).first(), "{sent:?}");
        assert!(keys(expected).iter().all(|c| sent.contains(c)), "{sent:?}");
        assert_eq!(sent.contains(&keys(&["ret"])[0]), combos, "{sent:?}");
    }
}

#[test]
fn a_key_held_while_switching_is_released() {
    let mut k = Kanata::start(&project(true));
    k.switch("games");
    assert_eq!(k.press("a"), keys(&["b"]));
    // The user goes to another window with the key still down.
    k.switch("base");
    assert_eq!(k.wait(5), keys(&["b"]));
    assert_eq!(k.release("a").last(), None);
    assert_eq!(k.tap(&["a"], 5), keys(&["a"]));

    // The same with a key that opens a layer.
    k.press("caps");
    k.wait(250);
    k.switch("games");
    assert_eq!(k.tap(&["s"], 5), keys(&["left"]));
    k.release("caps");
    assert_eq!(k.tap(&["s"], 5), keys(&["s"]));
}
