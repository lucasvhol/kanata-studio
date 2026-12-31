//! Why the interface offers no "Hold" for the wheel. Kanata reads every notch as
//! `KeyValue::Tap`, which is a press and a release at once, on all systems and
//! with both of its input methods on Windows.

use std::collections::HashMap;

use kanata_keyberon::key_code::KeyCode;
use kanata_keyberon::layout::Event;
use kanata_parser::cfg::new_from_str;
use kanata_parser::keys::{str_to_oscode, OsCode};

const KBD: &str = "(defcfg process-unmapped-keys yes)
(defsrc mwu mmid)
(deflayer base (tap-hold 200 200 a b) (tap-hold 200 200 a b))";

/// Everything that is sent for `key` if it stays down for `ms`.
fn sent(key: &str, ms: usize) -> Vec<KeyCode> {
    let mut layout = new_from_str(KBD, HashMap::default()).unwrap().layout;
    let code: u16 = str_to_oscode(key).unwrap().into();
    let mut seen = Vec::new();
    layout.bm().event(Event::Press(0, code));
    for i in 0..1000 {
        if i == ms {
            layout.bm().event(Event::Release(0, code));
        }
        layout.bm().tick();
        seen.extend(layout.b().keycodes());
    }
    seen.dedup();
    seen
}

fn key(name: &str) -> Vec<KeyCode> {
    vec![OsCode::into(str_to_oscode(name).unwrap())]
}

#[test]
fn a_notch_of_the_wheel_is_never_a_hold() {
    assert_eq!(sent("mwu", 0), key("a"));
    // However fast it turns: the notches do not add up.
    let mut layout = new_from_str(KBD, HashMap::default()).unwrap().layout;
    let code: u16 = str_to_oscode("mwu").unwrap().into();
    let mut seen = Vec::new();
    for i in 0..2000 {
        if i < 1000 && i % 10 == 0 {
            layout.bm().event(Event::Press(0, code));
            layout.bm().event(Event::Release(0, code));
        }
        layout.bm().tick();
        seen.extend(layout.b().keycodes());
    }
    seen.dedup();
    assert_eq!(seen, key("a"));
}

/// The same action works on what can be held.
#[test]
fn a_button_can_be_held() {
    assert_eq!(sent("mmid", 50), key("a"));
    assert_eq!(sent("mmid", 400), key("b"));
}
