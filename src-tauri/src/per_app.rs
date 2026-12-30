//! Different keys, or a normal keyboard, while certain programs are in front.
//!
//! Which programs is part of the project (`Project::apps`), and only the saved
//! project counts, as for every other key. Kanata knows nothing about this: it
//! is told to change its layer, or stopped and started again.

use std::time::{Duration, Instant};

use kanata_studio_core::{AppKeys, Project};
use kanata_studio_runner::{programs, RunnerMode, RunnerState, RunnerStatus};
use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Manager};
use tauri_specta::Event as _;

use crate::{commands, tray, AppState};

const TICK: Duration = Duration::from_millis(100);
/// While nothing is set up, only look whether that changed.
const IDLE: Duration = Duration::from_secs(1);
/// Windows on the way to another one, such as the Alt+Tab list, do not count.
const SETTLE: Duration = Duration::from_millis(100);
/// A key that seems to be down for longer is probably no key at all.
const MAX_WAIT: Duration = Duration::from_secs(10);

/// The entry whose program is in front, for the window and the tray.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, specta::Type)]
pub struct FrontApp {
    /// Name of the entry, such as "Games".
    pub name: String,
    /// Kanata was turned off for it and comes back afterwards.
    pub paused: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize, specta::Type, tauri_specta::Event)]
pub struct FrontAppChanged(pub Option<FrontApp>);

/// Watches which program is in front.
struct Front {
    window: isize,
    since: Instant,
    known: bool,
    program: Option<String>,
}

impl Front {
    fn look(&mut self) -> Option<&str> {
        let window = programs::front_window();
        // Nothing is in front for a moment while one window follows another.
        if window != 0 && window != self.window {
            self.window = window;
            self.since = Instant::now();
            self.known = false;
        }
        if !self.known && self.since.elapsed() >= SETTLE {
            self.program = programs::program_of(self.window);
            // Otherwise it is still opening, so look again.
            self.known = self.program.is_some();
        }
        self.program.as_deref()
    }
}

/// What the program in front needs.
#[derive(Debug, Clone, PartialEq, Eq)]
enum Want {
    Normal,
    Layer(String),
    Off,
}

fn find(project: &Project, program: Option<&str>) -> Option<(String, Want)> {
    let app = project.apps.iter().find(|a| program.is_some_and(|p| a.matches(p)))?;
    let want = match &app.keys {
        AppKeys::Layer { layer, .. } => Want::Layer(layer.clone()),
        AppKeys::Off => Want::Off,
    };
    Some((app.name.clone(), want))
}

#[derive(Debug, PartialEq, Eq)]
enum Step {
    Nothing,
    Switch(String),
    Stop,
    Start,
}

/// Decides what to do, without doing it.
#[derive(Default)]
struct Switcher {
    /// Layer that was chosen last. `None` is the first one.
    layer: Option<String>,
    /// Kanata that was told so. A new one starts on the first layer again.
    pid: Option<u32>,
    /// Kanata was stopped here, so it has to be started here.
    paused: bool,
    waiting: Option<Instant>,
}

impl Switcher {
    fn next(&mut self, want: &Want, run: &RunnerState, key_down: impl Fn() -> bool) -> Step {
        let active = run.status.is_active();
        // The user was faster.
        self.paused &= !active;

        // Only a kanata that belongs to this app can be stopped.
        let stop = *want == Want::Off && active && run.mode == RunnerMode::ChildProcess;
        let start = *want != Want::Off && self.paused;
        if stop || start {
            // A key that is down while kanata comes or goes could get stuck.
            let since = *self.waiting.get_or_insert_with(Instant::now);
            if key_down() && since.elapsed() < MAX_WAIT {
                return Step::Nothing;
            }
            self.waiting = None;
            self.paused = stop;
            return if stop { Step::Stop } else { Step::Start };
        }
        self.waiting = None;

        let pid = match run.status {
            RunnerStatus::Running { pid } => pid,
            _ => None,
        };
        if !run.tcp_connected || pid != self.pid {
            self.layer = None;
            self.pid = pid;
        }
        // Kanata may not know the layer yet, for example until it is reloaded.
        let layer = match want {
            Want::Layer(l) if run.layer_names.contains(l) => Some(l),
            _ => None,
        };
        if !run.tcp_connected || self.layer.as_ref() == layer {
            return Step::Nothing;
        }
        self.layer = layer.cloned();
        match layer.or(run.layer_names.first()) {
            Some(l) => Step::Switch(l.clone()),
            None => Step::Nothing,
        }
    }
}

/// Tell the window and the tray.
fn publish(app: &AppHandle, front: Option<FrontApp>) {
    let state = app.state::<AppState>();
    let changed = {
        let mut shown = commands::lock(&state.front_app);
        let changed = *shown != front;
        shown.clone_from(&front);
        changed
    };
    if changed {
        tray::update(app, &state.supervisor.state());
        let _ = FrontAppChanged(front).emit(app);
    }
}

/// Follow the program in front until the app closes.
pub fn spawn(app: AppHandle) {
    if !programs::SUPPORTED {
        return;
    }
    tauri::async_runtime::spawn(async move {
        let mut switcher = Switcher::default();
        let mut front = Front {
            window: 0,
            since: Instant::now(),
            known: true,
            program: None,
        };
        loop {
            let state = app.state::<AppState>();
            let on = commands::lock(&state.settings).per_app && !commands::lock(&state.history).saved().apps.is_empty();
            let found = if on {
                let program = front.look();
                find(commands::lock(&state.history).saved(), program)
            } else {
                None
            };
            let (name, want) = found.map_or((None, Want::Normal), |(n, w)| (Some(n), w));

            let run = state.supervisor.state();
            let step = switcher.next(&want, &run, programs::any_key_down);
            // Before the step, so nobody sees "stopped" without the reason.
            let working = run.status.is_active() || switcher.paused;
            publish(&app, name.filter(|_| working).map(|name| FrontApp { name, paused: switcher.paused }));
            // Errors show up in the state of the runner.
            let _ = match step {
                Step::Nothing => Ok(()),
                Step::Switch(layer) => state.supervisor.change_layer(layer).await.map_err(Into::into),
                Step::Stop => state.supervisor.stop().await.map_err(Into::into),
                Step::Start => commands::start(&app).await,
            };
            let rest = if on || switcher.paused { TICK } else { IDLE };
            tokio::time::sleep(rest).await;
        }
    });
}

#[cfg(test)]
mod tests {
    use kanata_studio_core::{AppProfile, AppProgram};

    use super::*;

    fn running(pid: u32) -> RunnerState {
        RunnerState {
            status: RunnerStatus::Running { pid: Some(pid) },
            tcp_connected: true,
            active_layer: Some("base".into()),
            layer_names: vec!["base".into(), "games".into()],
            ..RunnerState::default()
        }
    }

    const UP: fn() -> bool = || false;
    const DOWN: fn() -> bool = || true;

    fn layer(name: &str) -> Want {
        Want::Layer(name.into())
    }

    fn switch(name: &str) -> Step {
        Step::Switch(name.into())
    }

    #[test]
    fn programs_are_found_by_file_name() {
        let entry = |name: &str, exe: &str, keys| AppProfile {
            name: name.into(),
            programs: vec![AppProgram { exe: exe.into(), name: exe.into(), game: false }],
            keys,
        };
        let project = Project {
            apps: vec![
                entry("Games", "Game.exe", AppKeys::Off),
                entry("Work", "word.exe", AppKeys::Layer { layer: "work".into(), combos: true }),
            ],
            ..Project::blank()
        };
        assert_eq!(find(&project, Some("GAME.EXE")), Some(("Games".into(), Want::Off)));
        assert_eq!(find(&project, Some("word.exe")), Some(("Work".into(), layer("work"))));
        assert_eq!(find(&project, Some("other.exe")), None);
        assert_eq!(find(&project, None), None);
    }

    #[test]
    fn changes_the_layer_once_and_back() {
        let mut s = Switcher::default();
        let run = running(1);
        assert_eq!(s.next(&Want::Normal, &run, UP), Step::Nothing);
        assert_eq!(s.next(&layer("games"), &run, DOWN), switch("games"));
        assert_eq!(s.next(&layer("games"), &run, UP), Step::Nothing);
        assert_eq!(s.next(&Want::Normal, &run, UP), switch("base"));
        // From here on, the user may choose another layer in the tray.
        assert_eq!(s.next(&Want::Normal, &run, UP), Step::Nothing);
    }

    #[test]
    fn a_new_kanata_is_told_again() {
        let mut s = Switcher::default();
        assert_eq!(s.next(&layer("games"), &running(1), UP), switch("games"));
        assert_eq!(s.next(&layer("games"), &running(2), UP), switch("games"));
        let starting = RunnerState { tcp_connected: false, ..running(2) };
        assert_eq!(s.next(&layer("games"), &starting, UP), Step::Nothing);
        assert_eq!(s.next(&layer("games"), &running(2), UP), switch("games"));
    }

    #[test]
    fn an_unknown_layer_means_normal_keys() {
        let mut s = Switcher::default();
        assert_eq!(s.next(&layer("new"), &running(1), UP), Step::Nothing);
        assert_eq!(s.next(&layer("games"), &running(1), UP), switch("games"));
        assert_eq!(s.next(&layer("new"), &running(1), UP), switch("base"));
    }

    #[test]
    fn turns_kanata_off_and_on_between_keys() {
        let mut s = Switcher::default();
        let stopped = RunnerState::default();
        assert_eq!(s.next(&Want::Off, &running(1), DOWN), Step::Nothing);
        assert!(!s.paused);
        assert_eq!(s.next(&Want::Off, &running(1), UP), Step::Stop);
        assert!(s.paused);
        assert_eq!(s.next(&Want::Off, &stopped, UP), Step::Nothing);
        assert_eq!(s.next(&layer("games"), &stopped, DOWN), Step::Nothing);
        assert_eq!(s.next(&layer("games"), &stopped, UP), Step::Start);
        assert_eq!(s.next(&layer("games"), &running(2), UP), switch("games"));
    }

    #[test]
    fn leaves_a_kanata_alone_that_it_did_not_stop() {
        let mut s = Switcher::default();
        // Stopped by the user, before or while the program is in front.
        assert_eq!(s.next(&Want::Off, &RunnerState::default(), UP), Step::Nothing);
        assert_eq!(s.next(&Want::Normal, &RunnerState::default(), UP), Step::Nothing);
        // Started by the user somewhere else.
        let external = RunnerState { mode: RunnerMode::External, ..running(1) };
        assert_eq!(s.next(&Want::Off, &external, UP), Step::Nothing);
        // Started again by the user while it was off.
        assert_eq!(s.next(&Want::Off, &running(1), UP), Step::Stop);
        assert_eq!(s.next(&Want::Normal, &running(2), UP), Step::Nothing);
        assert_eq!(s.next(&Want::Normal, &RunnerState::default(), UP), Step::Nothing);
    }
}
