//! GUI-side model of a kanata configuration.
//!
//! The model is the single source of truth. The frontend sends intents, the
//! backend mutates the [`Project`] and renders it to `.kbd` text. Anything the
//! GUI cannot represent is preserved verbatim through [`Action::Raw`].

use std::collections::BTreeMap;

use serde::{Deserialize, Serialize};

/// A kanata key name exactly as it appears in `defsrc` (`"caps"`, `"mbck"`).
pub type KeyName = String;

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "specta", derive(specta::Type))]
#[serde(rename_all = "camelCase")]
pub struct Project {
    /// Layout ids used by the visual editor, e.g. `["ansi_tkl", "mouse_5btn"]`.
    pub layouts: Vec<String>,
    /// `defcfg` entries rendered in insertion order.
    pub defcfg: Vec<(String, String)>,
    /// `defsrc` order. Every layer is rendered against this order.
    pub src: Vec<KeyName>,
    pub layers: Vec<Layer>,
    pub aliases: BTreeMap<String, Action>,
    /// Keys pressed together. Older project files do not have any.
    #[serde(default)]
    pub combos: Vec<Combo>,
    /// The user's own top-level `.kbd` code, added to the end of the file.
    #[serde(default)]
    pub extra: String,
    /// Programs in which the keyboard works differently. Kanata itself knows
    /// nothing about programs, so the app acts on these.
    #[serde(default)]
    pub apps: Vec<AppProfile>,
}

/// What happens while one of some programs is in front.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "specta", derive(specta::Type))]
#[serde(rename_all = "camelCase")]
pub struct AppProfile {
    /// Free text for people, such as "Games".
    pub name: String,
    pub programs: Vec<AppProgram>,
    pub keys: AppKeys,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "specta", derive(specta::Type))]
#[serde(rename_all = "camelCase")]
pub struct AppProgram {
    /// File name such as `chrome.exe`. Not the path, because updates move
    /// programs around.
    pub exe: String,
    /// What people call it, such as "Google Chrome".
    pub name: String,
    /// Probably a game, whose rules may not allow changed keys.
    #[serde(default)]
    pub game: bool,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "specta", derive(specta::Type))]
#[serde(tag = "kind", rename_all = "kebab-case")]
pub enum AppKeys {
    /// This layer takes the place of the first one. Keys it does not change
    /// work as on the first one.
    Layer {
        layer: String,
        /// Whether key combos work there as well.
        combos: bool,
    },
    /// Kanata does not run at all.
    Off,
}

impl AppProfile {
    /// The layer it uses, if any.
    #[must_use]
    pub fn layer(&self) -> Option<&str> {
        match &self.keys {
            AppKeys::Layer { layer, .. } => Some(layer),
            AppKeys::Off => None,
        }
    }

    /// `exe` is the file name of a program, in any case.
    #[must_use]
    pub fn matches(&self, exe: &str) -> bool {
        self.programs.iter().any(|p| p.same_file(exe))
    }
}

impl AppProgram {
    #[must_use]
    pub fn same_file(&self, exe: &str) -> bool {
        self.exe.to_lowercase() == exe.to_lowercase()
    }
}

/// Several keys pressed at the same moment that do something of their own.
/// Works on every layer (`defchordsv2`).
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "specta", derive(specta::Type))]
#[serde(rename_all = "camelCase")]
pub struct Combo {
    pub keys: Vec<KeyName>,
    pub action: Action,
    /// All keys have to go down within this time.
    pub timeout_ms: u16,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "specta", derive(specta::Type))]
#[serde(rename_all = "camelCase")]
pub struct Layer {
    pub name: String,
    /// Accent colour used by the GUI only (never rendered to `.kbd`).
    pub color: Option<String>,
    /// Missing entries render as `_` (transparent).
    pub map: BTreeMap<KeyName, Action>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, PartialOrd, Ord, Serialize, Deserialize)]
#[cfg_attr(feature = "specta", derive(specta::Type))]
#[serde(rename_all = "lowercase")]
pub enum Mod {
    Ctrl,
    Shift,
    Alt,
    AltGr,
    Meta,
}

impl Mod {
    /// Prefix used in kanata's chord syntax, e.g. `C-S-tab`.
    #[must_use]
    pub const fn prefix(self) -> &'static str {
        match self {
            Self::Ctrl => "C-",
            Self::Shift => "S-",
            Self::Alt => "A-",
            Self::AltGr => "AG-",
            Self::Meta => "M-",
        }
    }
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "specta", derive(specta::Type))]
#[serde(tag = "kind", rename_all = "kebab-case", rename_all_fields = "camelCase")]
pub enum Action {
    /// Output a key, optionally with modifiers held.
    Key {
        name: KeyName,
        #[serde(default)]
        mods: Vec<Mod>,
    },
    TapHold {
        tap: Box<Action>,
        hold: Box<Action>,
        tap_ms: u16,
        hold_ms: u16,
    },
    LayerWhileHeld {
        layer: String,
    },
    LayerSwitch {
        layer: String,
    },
    OneShot {
        action: Box<Action>,
        timeout_ms: u16,
    },
    Macro {
        steps: Vec<Action>,
    },
    Alias {
        name: String,
    },
    Transparent,
    NoOp,
    /// Escape hatch for anything the GUI cannot model. Rendered verbatim.
    Raw {
        text: String,
    },
}

impl Action {
    #[must_use]
    pub fn key(name: impl Into<String>) -> Self {
        Self::Key {
            name: name.into(),
            mods: Vec::new(),
        }
    }
}

impl Project {
    /// A keyboard on which every key still works normally. New users start
    /// here, so installing the app never remaps anything by itself.
    #[must_use]
    pub fn blank() -> Self {
        Self {
            layouts: vec!["ansi_tkl".into(), "mouse_5btn".into()],
            defcfg: vec![("process-unmapped-keys".into(), "yes".into())],
            src: Vec::new(),
            layers: vec![Layer {
                name: "base".into(),
                color: None,
                map: BTreeMap::new(),
            }],
            aliases: BTreeMap::new(),
            combos: Vec::new(),
            extra: String::new(),
            apps: Vec::new(),
        }
    }

    /// Example project with a bit of everything, used in tests.
    #[must_use]
    pub fn starter() -> Self {
        let src: Vec<KeyName> = ["caps", "a", "s", "d", "f", "mbck", "mfwd"]
            .into_iter()
            .map(String::from)
            .collect();

        let mut base = BTreeMap::new();
        base.insert(
            "caps".into(),
            Action::TapHold {
                tap: Box::new(Action::key("esc")),
                hold: Box::new(Action::LayerWhileHeld { layer: "nav".into() }),
                tap_ms: 200,
                hold_ms: 200,
            },
        );
        base.insert("mbck".into(), Action::Alias { name: "back".into() });

        let mut nav = BTreeMap::new();
        nav.insert("s".into(), Action::key("left"));
        nav.insert("d".into(), Action::key("down"));
        nav.insert("f".into(), Action::key("right"));
        nav.insert(
            "mfwd".into(),
            Action::Key {
                name: "tab".into(),
                mods: vec![Mod::Ctrl],
            },
        );

        let mut aliases = BTreeMap::new();
        aliases.insert("back".into(), Action::key("mbck"));

        Self {
            layouts: vec!["ansi_tkl".into(), "mouse_5btn".into()],
            defcfg: vec![("process-unmapped-keys".into(), "yes".into())],
            src,
            layers: vec![
                Layer {
                    name: "base".into(),
                    color: None,
                    map: base,
                },
                Layer {
                    name: "nav".into(),
                    color: Some("#4f8cff".into()),
                    map: nav,
                },
            ],
            aliases,
            combos: Vec::new(),
            extra: String::new(),
            apps: Vec::new(),
        }
    }
}
