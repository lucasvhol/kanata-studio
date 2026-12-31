//! When kanata listens to the mouse. It decides that once, at its start, from
//! the same list of keys that `uses_mouse` looks at.

use kanata_studio_core::uses_mouse;

fn kbd(defcfg: &str, key: &str, more: &str) -> String {
    format!("(defcfg {defcfg})\n(defsrc {key})\n(deflayer base _)\n{more}")
}

#[test]
fn every_button_and_direction_of_the_wheel_counts() {
    for key in ["mlft", "mrgt", "mmid", "mbck", "mfwd", "mwu", "mwd", "mwl", "mwr"] {
        assert!(uses_mouse(&kbd("", key, "")), "{key}");
    }
}

#[test]
fn keys_do_not_count_even_if_kanata_sees_all_of_them() {
    assert!(!uses_mouse(&kbd("", "caps", "")));
    assert!(!uses_mouse(&kbd("process-unmapped-keys yes", "caps", "")));
    // Clicking with a key needs no mouse.
    assert!(!uses_mouse("(defsrc caps)\n(deflayer base mlft)"));
}

#[test]
fn own_code_counts_too() {
    assert!(uses_mouse(&kbd("", "caps", "(deflayermap (extra) mbck esc)")));
}

#[test]
fn what_cannot_be_read_does_not_count() {
    assert!(!uses_mouse("(defsrc mbck"));
}
