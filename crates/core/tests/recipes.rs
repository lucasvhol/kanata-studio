//! The special actions are put together in the frontend. Its tests write one of
//! each to a file, and this checks that kanata accepts all of them.

use std::collections::HashMap;

use kanata_studio_core::validate;

#[test]
fn special_actions_are_accepted_by_kanata_parser() {
    let path = concat!(env!("CARGO_MANIFEST_DIR"), "/../../src/lib/recipes.kbd");
    let text = std::fs::read_to_string(path).expect("run `npm test` first");
    assert!(text.lines().count() > 40, "{path} looks incomplete");
    validate(&text, HashMap::new()).unwrap_or_else(|p| panic!("{p:#?}"));
}
