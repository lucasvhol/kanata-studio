use std::collections::HashMap;
use std::sync::atomic::Ordering;
use std::time::{Duration, Instant};

use kanata_studio_core::{render, uses_mouse, validate, EditError, History, Intent, Problem, Project};
use kanata_studio_runner::download::{DownloadError, Release, Source};
use kanata_studio_runner::programs::{self, OpenProgram};
use kanata_studio_runner::{
    find_kanata, kanata_version, LaunchSpec, LogLine, RunnerError, RunnerMode, RunnerState,
};
use serde::Serialize;
use tauri::{AppHandle, Manager, State};
use tauri_plugin_dialog::DialogExt as _;
use tauri_plugin_opener::OpenerExt as _;
use tauri_specta::Event as _;

use crate::language::Language;
use crate::per_app::FrontApp;
use crate::settings::Settings;
use crate::update::{self, UpdateError, UpdateInfo};
use crate::{storage, tray, AppState, DownloadProgress};

/// Where the UI sends people to get kanata itself.
const KANATA_DOWNLOADS: &str = "https://github.com/jtroo/kanata/releases/latest";
const RELEASES: &str = "https://github.com/lucasvhol/kanata-studio/releases/latest";
const KANATA_GUIDE: &str = "https://github.com/jtroo/kanata/blob/main/docs/config.adoc";

/// Everything the editor needs after any change, in one round trip.
#[derive(Debug, Clone, Serialize, specta::Type)]
#[serde(rename_all = "camelCase")]
pub struct Snapshot {
    pub project: Project,
    /// Rendered `.kbd` text.
    pub kbd: String,
    /// First problem reported by kanata's parser, if any.
    pub problem: Option<Problem>,
    /// Edited since the last save, so kanata does not use it yet.
    pub dirty: bool,
    /// How many keys, combos and so on that are.
    pub changes: u32,
    pub can_undo: bool,
    pub can_redo: bool,
}

#[derive(Debug, thiserror::Error, Serialize, specta::Type)]
#[serde(tag = "kind", content = "detail", rename_all = "kebab-case")]
pub enum CommandError {
    #[error(transparent)]
    Edit(#[from] EditError),
    #[error(transparent)]
    Runner(#[from] RunnerError),
    #[error("{0}")]
    Io(String),
    #[error("kanata was not found. Set its path in Settings or add it to PATH")]
    KanataNotFound,
    #[error("the config is invalid: {0}")]
    InvalidConfig(String),
    #[error("kanata could not be downloaded: {0}")]
    Download(String),
    #[error("the update did not work: {0}")]
    Update(String),
}

impl From<UpdateError> for CommandError {
    fn from(e: UpdateError) -> Self {
        Self::Update(e.to_string())
    }
}

impl From<DownloadError> for CommandError {
    fn from(e: DownloadError) -> Self {
        match e {
            // The folder is the problem, not the connection.
            DownloadError::Save(e) => e.into(),
            e => Self::Download(e.to_string()),
        }
    }
}

impl From<std::io::Error> for CommandError {
    fn from(e: std::io::Error) -> Self {
        Self::Io(e.to_string())
    }
}

fn check(project: &Project) -> (String, Option<Problem>) {
    let kbd = render(project);
    let problem = validate(&kbd, HashMap::new()).err();
    (kbd, problem)
}

fn snapshot(history: &History) -> Snapshot {
    let project = history.project().clone();
    let (kbd, problem) = check(&project);
    Snapshot {
        project,
        kbd,
        problem,
        dirty: history.dirty(),
        changes: history.changes(),
        can_undo: history.can_undo(),
        can_redo: history.can_redo(),
    }
}

pub(crate) fn lock<T>(m: &std::sync::Mutex<T>) -> std::sync::MutexGuard<'_, T> {
    // A poisoned lock only means an earlier command panicked mid-edit; the
    // value itself is still valid, so keep going.
    m.lock().unwrap_or_else(std::sync::PoisonError::into_inner)
}

// ---- editor ----------------------------------------------------------------

#[tauri::command]
pub fn get_snapshot(state: State<'_, AppState>) -> Snapshot {
    snapshot(&lock(&state.history))
}

/// Change the project and remember it as a draft for the next launch.
fn edit(app: &AppHandle, f: impl FnOnce(&mut History) -> Result<(), EditError>) -> Result<Snapshot, CommandError> {
    let state = app.state::<AppState>();
    let mut guard = lock(&state.history);
    f(&mut guard)?;
    // The draft is a safety net. Editing goes on even if the disk is full;
    // saving reports the error.
    let _ = storage::dir(app).and_then(|d| storage::save_draft(&d, guard.project()));
    Ok(snapshot(&guard))
}

/// Apply an edit atomically. On error the project is left unchanged.
#[tauri::command]
pub fn apply_intent(app: AppHandle, intent: Intent) -> Result<Snapshot, CommandError> {
    edit(&app, |h| h.apply(intent))
}

/// Put every key back to normal. Can be undone.
#[tauri::command]
pub fn reset_project(app: AppHandle) -> Result<Snapshot, CommandError> {
    edit(&app, |h| {
        h.reset();
        Ok(())
    })
}

#[tauri::command]
pub fn undo_edit(app: AppHandle) -> Result<Snapshot, CommandError> {
    edit(&app, |h| {
        h.undo();
        Ok(())
    })
}

#[tauri::command]
pub fn redo_edit(app: AppHandle) -> Result<Snapshot, CommandError> {
    edit(&app, |h| {
        h.redo();
        Ok(())
    })
}

#[derive(Debug, Clone, Serialize, specta::Type)]
#[serde(tag = "kind", rename_all = "kebab-case")]
pub enum ReloadOutcome {
    /// Kanata is not running, nothing to reload.
    NotRunning,
    /// Kanata works with the new config, if necessary after a restart.
    Reloaded,
    /// Kanata has to start again to listen to the mouse, and only the person
    /// who started it can do that.
    NeedsRestart,
    Failed { message: String },
}

#[derive(Debug, Clone, Serialize, specta::Type)]
#[serde(rename_all = "camelCase")]
pub struct SaveOutcome {
    pub snapshot: Snapshot,
    pub reload: ReloadOutcome,
}

/// Write project + `.kbd` without reloading. Refuses invalid configs.
pub(crate) fn write_config(app: &AppHandle) -> Result<Snapshot, CommandError> {
    let state = app.state::<AppState>();
    // Held while writing, so an edit made meanwhile cannot lose its draft.
    let mut history = lock(&state.history);
    let project = history.project().clone();
    let (kbd, problem) = check(&project);
    if let Some(p) = problem {
        return Err(CommandError::InvalidConfig(p.message));
    }
    storage::save(&storage::dir(app)?, &project, &kbd)?;
    history.mark_saved(project);
    Ok(snapshot(&history))
}

/// How long a save waits for a kanata that is still starting.
const CONNECT_TIMEOUT: Duration = Duration::from_secs(5);

/// How long a restart waits until no key is down. A key that is held while
/// kanata stops could get stuck.
const KEYS_UP_TIMEOUT: Duration = Duration::from_secs(1);

#[derive(Debug, PartialEq, Eq)]
enum Apply {
    Reload,
    Restart,
    /// Reload, and say that the mouse needs a restart.
    ReloadAndTell,
}

/// Kanata looks for mouse keys only when it starts. If there were none,
/// reloading does not make it listen to the mouse.
fn how_to_apply(kbd: &str, started_with: Option<&str>, mode: RunnerMode) -> Apply {
    if !uses_mouse(kbd) || started_with.is_some_and(uses_mouse) {
        Apply::Reload
    } else if mode == RunnerMode::External {
        Apply::ReloadAndTell
    } else {
        Apply::Restart
    }
}

/// Make the running kanata use the file that was just written.
async fn apply(app: &AppHandle, kbd: &str) -> Result<ReloadOutcome, CommandError> {
    let supervisor = app.state::<AppState>().supervisor.clone();
    match how_to_apply(kbd, supervisor.started_with().as_deref(), supervisor.state().mode) {
        Apply::Reload => supervisor.reload().await?,
        Apply::ReloadAndTell => {
            supervisor.reload().await?;
            return Ok(ReloadOutcome::NeedsRestart);
        }
        Apply::Restart => {
            let asked = Instant::now();
            while programs::any_key_down() && asked.elapsed() < KEYS_UP_TIMEOUT {
                tokio::time::sleep(Duration::from_millis(20)).await;
            }
            start(app).await?;
            if !supervisor.connected(CONNECT_TIMEOUT).await {
                return Err(RunnerError::NotConnected.into());
            }
        }
    }
    Ok(ReloadOutcome::Reloaded)
}

/// Persist the project, write the generated `.kbd` and, if kanata is
/// running, make it use the change immediately.
#[tauri::command]
pub async fn save_project(app: AppHandle) -> Result<SaveOutcome, CommandError> {
    let snapshot = write_config(&app)?;
    let supervisor = app.state::<AppState>().supervisor.clone();
    // Kanata may just be starting, with the file from before this save.
    let reload = if supervisor.connected(CONNECT_TIMEOUT).await {
        apply(&app, &snapshot.kbd).await.unwrap_or_else(|e| ReloadOutcome::Failed { message: e.to_string() })
    } else {
        ReloadOutcome::NotRunning
    };
    Ok(SaveOutcome { snapshot, reload })
}

// ---- runner ----------------------------------------------------------------

#[derive(Debug, Clone, Serialize, specta::Type)]
#[serde(rename_all = "camelCase")]
pub struct RunnerSnapshot {
    pub state: RunnerState,
    pub logs: Vec<LogLine>,
}

#[tauri::command]
pub fn get_runner(state: State<'_, AppState>) -> RunnerSnapshot {
    RunnerSnapshot {
        state: state.supervisor.state(),
        logs: state.supervisor.logs(),
    }
}

pub(crate) fn launch_spec(app: &AppHandle, settings: &Settings) -> Result<LaunchSpec, CommandError> {
    let explicit = settings.kanata_path.as_deref().map(storage::from_stored);
    let kanata = find_kanata(explicit.as_deref()).ok_or(CommandError::KanataNotFound)?;
    let cfg = storage::kbd_path(app)?;
    if !cfg.exists() {
        // First run: kanata needs a file to start with.
        write_config(app)?;
    }
    Ok(LaunchSpec {
        mode: settings.mode,
        kanata,
        cfg,
        port: settings.port,
        extra_args: settings.extra_args.clone(),
    })
}

pub(crate) async fn start(app: &AppHandle) -> Result<(), CommandError> {
    let state = app.state::<AppState>();
    let settings = lock(&state.settings).clone();
    let spec = launch_spec(app, &settings)?;
    Ok(state.supervisor.start(spec).await?)
}

#[tauri::command]
pub async fn start_kanata(app: AppHandle) -> Result<(), CommandError> {
    start(&app).await
}

#[tauri::command]
pub async fn stop_kanata(state: State<'_, AppState>) -> Result<(), CommandError> {
    Ok(state.supervisor.stop().await?)
}

#[tauri::command]
pub async fn reload_kanata(state: State<'_, AppState>) -> Result<(), CommandError> {
    Ok(state.supervisor.reload().await?)
}

#[tauri::command]
pub async fn change_kanata_layer(state: State<'_, AppState>, layer: String) -> Result<(), CommandError> {
    Ok(state.supervisor.change_layer(layer).await?)
}

// ---- settings --------------------------------------------------------------

#[tauri::command]
pub fn get_settings(state: State<'_, AppState>) -> Settings {
    lock(&state.settings).clone()
}

/// Save settings. Restarts kanata if a launch option changed while running.
#[tauri::command]
pub async fn set_settings(app: AppHandle, settings: Settings) -> Result<Settings, CommandError> {
    let state = app.state::<AppState>();
    let previous = std::mem::replace(&mut *lock(&state.settings), settings.clone());
    storage::save_settings(&app, &settings)?;

    if settings.launch_at_login != previous.launch_at_login {
        crate::autostart(&app, settings.launch_at_login);
    }
    if settings.launch_differs(&previous) && state.supervisor.state().status.is_active() {
        start(&app).await?;
    }
    Ok(settings)
}

#[derive(Debug, Clone, Serialize, specta::Type)]
#[serde(rename_all = "camelCase")]
pub struct KanataInfo {
    pub path: Option<String>,
    pub version: Option<String>,
    pub error: Option<String>,
}

/// Locate kanata (explicit path or `PATH`) and read its version.
#[tauri::command]
pub async fn detect_kanata(path: Option<String>) -> KanataInfo {
    let explicit = path.filter(|p| !p.trim().is_empty()).map(|p| storage::from_stored(&p));
    let Some(found) = find_kanata(explicit.as_deref()) else {
        return KanataInfo {
            path: None,
            version: None,
            error: Some(if explicit.is_some() {
                "file not found".into()
            } else {
                "kanata is not on PATH".into()
            }),
        };
    };
    let (version, error) = match kanata_version(&found).await {
        Ok(v) => (Some(v), None),
        Err(e) => (None, Some(e)),
    };
    KanataInfo {
        path: Some(found.display().to_string()),
        version,
        error,
    }
}

/// Let the user pick the kanata program in a native file dialog.
#[tauri::command]
pub async fn pick_kanata(app: AppHandle) -> Option<String> {
    let title = lock(&app.state::<AppState>().language).texts().choose_kanata;
    let path = pick_file(&app, title, "kanata").await?;
    Some(storage::to_stored(path).display().to_string())
}

/// `kind` names the files in the dialog's list of file types.
async fn pick_file(app: &AppHandle, title: &str, kind: &str) -> Option<std::path::PathBuf> {
    let (tx, rx) = tokio::sync::oneshot::channel();
    let mut dialog = app.dialog().file().set_title(title);
    if cfg!(windows) {
        dialog = dialog.add_filter(kind, &["exe"]);
    }
    if let Some(w) = app.get_webview_window("main") {
        dialog = dialog.set_parent(&w);
    }
    dialog.pick_file(move |f| {
        let _ = tx.send(f);
    });
    rx.await.ok().flatten()?.into_path().ok()
}

/// Where a downloaded kanata goes unless the user picks another folder.
#[tauri::command]
pub fn kanata_folder(app: AppHandle) -> Result<String, CommandError> {
    Ok(storage::kanata_dir(&app)?.display().to_string())
}

/// Let the user pick the folder for the download in a native dialog.
#[tauri::command]
pub async fn pick_folder(app: AppHandle) -> Option<String> {
    let title = lock(&app.state::<AppState>().language).texts().choose_folder;
    let (tx, rx) = tokio::sync::oneshot::channel();
    let mut dialog = app.dialog().file().set_title(title);
    if let Some(w) = app.get_webview_window("main") {
        dialog = dialog.set_parent(&w);
    }
    dialog.pick_folder(move |f| {
        let _ = tx.send(f);
    });
    let path = rx.await.ok().flatten()?.into_path().ok()?;
    Some(path.display().to_string())
}

/// Download the newest kanata into `folder` and return the program's path.
/// `None` means that `installed` already is the newest version.
#[tauri::command]
pub async fn download_kanata(
    app: AppHandle,
    folder: String,
    installed: Option<String>,
) -> Result<Option<String>, CommandError> {
    let release = Release::latest(&Source::default()).await?;
    if installed.as_deref() == Some(release.version()) {
        return Ok(None);
    }
    let path = release
        .save(folder.as_ref(), |percent| {
            let _ = DownloadProgress(percent).emit(&app);
        })
        .await?;
    Ok(Some(storage::to_stored(path).display().to_string()))
}

fn open_page(app: &AppHandle, url: &str) -> Result<(), CommandError> {
    app.opener()
        .open_url(url, None::<&str>)
        .map_err(|e| CommandError::Io(e.to_string()))
}

/// Open kanata's download page in the default browser.
#[tauri::command]
pub fn open_kanata_downloads(app: AppHandle) -> Result<(), CommandError> {
    open_page(&app, KANATA_DOWNLOADS)
}

/// Open kanata's configuration guide in the default browser.
#[tauri::command]
pub fn open_kanata_guide(app: AppHandle) -> Result<(), CommandError> {
    open_page(&app, KANATA_GUIDE)
}

/// Open the download page of this app in the default browser.
#[tauri::command]
pub fn open_releases(app: AppHandle) -> Result<(), CommandError> {
    open_page(&app, RELEASES)
}

// ---- programs with keys of their own ---------------------------------------

/// The program in front, if it has keys of its own.
#[tauri::command]
pub fn get_front_app(state: State<'_, AppState>) -> Option<FrontApp> {
    lock(&state.front_app).clone()
}

/// Programs with a window, to choose from.
#[tauri::command]
pub async fn open_programs() -> Vec<OpenProgram> {
    // Reads a file per program, which can take a moment.
    tauri::async_runtime::spawn_blocking(programs::open_programs)
        .await
        .unwrap_or_default()
}

/// Let the user choose a program that is not open. `None` when cancelled.
#[tauri::command]
pub async fn pick_program(app: AppHandle) -> Option<OpenProgram> {
    let title = lock(&app.state::<AppState>().language).texts().choose_program;
    programs::describe(&pick_file(&app, title, "exe").await?)
}

// ---- updates of this app ---------------------------------------------------

/// Look for a newer version of this app. `None` means this is the newest.
#[tauri::command]
pub async fn check_update(app: AppHandle) -> Result<Option<UpdateInfo>, CommandError> {
    Ok(update::check(&app).await?)
}

/// Install the version `check_update` found and open it.
#[tauri::command]
pub async fn install_update(app: AppHandle) -> Result<(), CommandError> {
    Ok(update::install(&app).await?)
}

/// Whether this is the first start after an update. Only true once.
#[tauri::command]
pub fn was_updated(state: State<'_, AppState>) -> bool {
    state.updated.swap(false, Ordering::Relaxed)
}

/// Language for the tray and native dialogs. The frontend owns the choice and
/// sends it on every start, so it is not stored here.
#[tauri::command]
pub fn set_language(app: AppHandle, language: Language) {
    let state = app.state::<AppState>();
    *lock(&state.language) = language;
    tray::update(&app, &state.supervisor.state());
}

// ---- quitting ---------------------------------------------------------------

/// Text that is only in the window, so the tray has to ask before it quits.
#[tauri::command]
pub fn set_unadded_text(state: State<'_, AppState>, there: bool) {
    *lock(&state.unadded_text) = there;
}

/// The user was asked, and wants to quit anyway.
#[tauri::command]
pub async fn quit_app(app: AppHandle) {
    crate::quit(&app).await;
}

#[cfg(test)]
mod tests {
    use kanata_studio_core::Action;

    use super::*;

    const EMPTY: &str = "(defcfg)\n(defsrc a)\n(deflayer base a)\n";
    const MOUSE: &str = "(defcfg)\n(defsrc a mbck)\n(deflayer base a C-c)\n";

    /// Kanata kept ignoring the mouse, and the app said that it works now.
    #[test]
    fn the_first_mouse_change_restarts_kanata() {
        for mode in [RunnerMode::ChildProcess, RunnerMode::SystemdUser] {
            assert_eq!(how_to_apply(MOUSE, Some(EMPTY), mode), Apply::Restart);
            assert_eq!(how_to_apply(MOUSE, None, mode), Apply::Restart, "nobody knows what it started with");
        }
        assert_eq!(how_to_apply(MOUSE, Some(EMPTY), RunnerMode::External), Apply::ReloadAndTell);
    }

    #[test]
    fn everything_else_only_reloads() {
        for mode in [RunnerMode::ChildProcess, RunnerMode::SystemdUser, RunnerMode::External] {
            assert_eq!(how_to_apply(MOUSE, Some(MOUSE), mode), Apply::Reload);
            assert_eq!(how_to_apply(EMPTY, Some(EMPTY), mode), Apply::Reload);
            assert_eq!(how_to_apply(EMPTY, Some(MOUSE), mode), Apply::Reload, "kanata lets go of the mouse by itself");
        }
    }

    /// With the files the app really writes.
    #[test]
    fn a_mouse_button_in_the_project_is_noticed() {
        let mut history = History::new(Project::blank(), Project::blank());
        let before = render(history.project());
        let set = |key: &str| Intent::SetAction {
            layer: "base".into(),
            key: key.into(),
            action: Some(Action::key("esc")),
        };
        history.apply(set("caps")).unwrap();
        let caps = render(history.project());
        assert_eq!(how_to_apply(&caps, Some(&before), RunnerMode::ChildProcess), Apply::Reload);
        history.apply(set("mwu")).unwrap();
        let wheel = render(history.project());
        assert_eq!(how_to_apply(&wheel, Some(&caps), RunnerMode::ChildProcess), Apply::Restart);
    }
}
