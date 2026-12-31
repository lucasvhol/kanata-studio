//! Validation through kanata's own parser, so the GUI accepts exactly what
//! kanata accepts.

use std::collections::HashMap;
use std::hash::BuildHasher;
use std::panic::{catch_unwind, AssertUnwindSafe};

use miette::Diagnostic;
use serde::Serialize;

/// A parser diagnostic mapped to 1-based line/column for the editor.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[cfg_attr(feature = "specta", derive(specta::Type))]
#[serde(rename_all = "camelCase")]
pub struct Problem {
    pub message: String,
    pub help: Option<String>,
    pub line: Option<u32>,
    pub column: Option<u32>,
    pub offset: Option<u32>,
    pub length: Option<u32>,
}

fn line_col(text: &str, offset: usize) -> (u32, u32) {
    let before = &text[..offset.min(text.len())];
    let line = before.matches('\n').count() + 1;
    let col = before.rsplit('\n').next().map_or(0, |s| s.chars().count()) + 1;
    (
        u32::try_from(line).unwrap_or(u32::MAX),
        u32::try_from(col).unwrap_or(u32::MAX),
    )
}

/// Kanata ends every explanation with the address of its guide. The app links
/// to the guide itself, so only the explanation is kept.
fn without_footer(help: &str) -> String {
    help.split("\n\nFor more info, see the configuration guide")
        .next()
        .unwrap_or(help)
        .trim_end()
        .to_owned()
}

/// Validate `.kbd` text.
///
/// `includes` maps file names used by `(include ...)` to their content.
///
/// # Errors
/// Returns the first problem reported by kanata's parser.
pub fn validate<S: BuildHasher>(
    text: &str,
    includes: HashMap<String, String, S>,
) -> Result<(), Problem> {
    let parsed = catch_unwind(AssertUnwindSafe(|| {
        // The parser uses an FxHashMap; collecting converts the hasher.
        kanata_parser::cfg::new_from_str(text, includes.into_iter().collect())
    }));

    let report = match parsed {
        Ok(Ok(_cfg)) => return Ok(()),
        Ok(Err(report)) => report,
        Err(_) => {
            return Err(Problem {
                message: "kanata parser panicked on this input".into(),
                help: None,
                line: None,
                column: None,
                offset: None,
                length: None,
            })
        }
    };

    let diag: &dyn Diagnostic = report.as_ref();
    let label = diag.labels().and_then(|mut l| l.next());
    let (offset, length) = label.map_or((None, None), |l| (Some(l.offset()), Some(l.len())));
    let (line, column) = offset.map_or((None, None), |o| {
        let (l, c) = line_col(text, o);
        (Some(l), Some(c))
    });

    Err(Problem {
        message: report.to_string(),
        help: diag.help().map(|h| without_footer(&h.to_string())),
        line,
        column,
        offset: offset.and_then(|o| u32::try_from(o).ok()),
        length: length.and_then(|o| u32::try_from(o).ok()),
    })
}

/// True if kanata has to listen to the mouse for this `.kbd` text, because a
/// button or the wheel does something else. False if it cannot be read.
#[must_use]
pub fn uses_mouse(text: &str) -> bool {
    catch_unwind(|| kanata_parser::cfg::new_from_str(text, HashMap::default()))
        .is_ok_and(|cfg| cfg.is_ok_and(|c| c.mapped_keys.iter().any(kanata_parser::keys::OsCode::is_mouse_code)))
}

/// True if `name` is a key kanata understands (`"caps"`, `"mbck"`, `"mwu"`).
#[must_use]
pub fn is_known_key(name: &str) -> bool {
    kanata_parser::keys::str_to_oscode(name).is_some()
}
