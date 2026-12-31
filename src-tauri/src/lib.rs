//! Tauri shell. Holds state, exposes typed commands and events, owns the
//! tray. Editing logic lives in `kanata-studio-core`, process supervision in
//! `kanata-studio-runner`.

mod commands;
mod language;
mod per_app;
mod quit;
mod settings;
mod storage;
mod tray;
mod update;

use std::sync::atomic::AtomicBool;
use std::sync::Mutex;

use kanata_studio_core::History;
use kanata_studio_runner::{Options, RunnerEvent, RunnerMode, Supervisor};
use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Manager, RunEvent, WebviewWindowBuilder, WindowEvent};
use tauri_plugin_autostart::{MacosLauncher, ManagerExt as _};
use tauri_specta::{collect_commands, collect_events, Builder, Event as _};

use crate::language::Language;
use crate::settings::Settings;

/// Passed by the login item so the app starts hidden in the tray.
const MINIMIZED_FLAG: &str = "--minimized";

pub struct AppState {
    pub history: Mutex<History>,
    pub settings: Mutex<Settings>,
    pub language: Mutex<Language>,
    pub supervisor: Supervisor,
    /// This is the first start after an update.
    pub updated: AtomicBool,
    /// The program in front, if it has keys of its own.
    pub front_app: Mutex<Option<per_app::FrontApp>>,
    /// The window has text that was not added to the changes.
    pub unadded_text: Mutex<bool>,
}

/// Runner updates pushed to the frontend.
#[derive(Debug, Clone, Serialize, Deserialize, specta::Type, tauri_specta::Event)]
pub struct RunnerEventMsg(pub RunnerEvent);

/// Whole percents of the running download: kanata, or an update of this app.
#[derive(Debug, Clone, Serialize, Deserialize, specta::Type, tauri_specta::Event)]
pub struct DownloadProgress(pub u8);

/// Command and event registry shared by the app and the bindings exporter.
#[must_use]
pub fn specta_builder() -> Builder<tauri::Wry> {
    Builder::<tauri::Wry>::new()
        .commands(collect_commands![
            commands::get_snapshot,
            commands::apply_intent,
            commands::reset_project,
            commands::undo_edit,
            commands::redo_edit,
            commands::save_project,
            commands::get_runner,
            commands::start_kanata,
            commands::stop_kanata,
            commands::reload_kanata,
            commands::change_kanata_layer,
            commands::get_settings,
            commands::set_settings,
            commands::detect_kanata,
            commands::pick_kanata,
            commands::kanata_folder,
            commands::pick_folder,
            commands::download_kanata,
            commands::open_kanata_downloads,
            commands::open_kanata_guide,
            commands::open_releases,
            commands::check_update,
            commands::install_update,
            commands::was_updated,
            commands::get_front_app,
            commands::open_programs,
            commands::pick_program,
            commands::set_language,
            commands::set_unadded_text,
            commands::quit_app,
        ])
        .events(collect_events![RunnerEventMsg, DownloadProgress, per_app::FrontAppChanged, quit::QuitAsked])
}

pub(crate) fn show_main(app: &AppHandle) {
    if let Some(w) = app.get_webview_window("main") {
        let _ = w.show();
        let _ = w.unminimize();
        let _ = w.set_focus();
    }
}

pub(crate) fn autostart(app: &AppHandle, enable: bool) {
    let launcher = app.autolaunch();
    let _ = if enable { launcher.enable() } else { launcher.disable() };
}

/// Quit the app. A systemd service keeps running on purpose; a child
/// process is stopped so no orphaned kanata is left holding the keyboard.
pub(crate) async fn quit(app: &AppHandle) {
    let state = app.state::<AppState>();
    let keep = state
        .settings
        .lock()
        .map(|s| s.mode == RunnerMode::SystemdUser)
        .unwrap_or(false);
    state.supervisor.shutdown(!keep).await;
    app.exit(0);
}

fn forward_runner_events(app: &AppHandle, supervisor: &Supervisor) {
    let mut rx = supervisor.subscribe();
    let app = app.clone();
    tauri::async_runtime::spawn(async move {
        loop {
            match rx.recv().await {
                Ok(ev) => {
                    if let RunnerEvent::State { state } = &ev {
                        tray::update(&app, state);
                    }
                    let _ = RunnerEventMsg(ev).emit(&app);
                }
                Err(tokio::sync::broadcast::error::RecvError::Lagged(_)) => {}
                Err(tokio::sync::broadcast::error::RecvError::Closed) => break,
            }
        }
    });
}

/// Not created by Tauri itself, because the portable version has to say where
/// the webview keeps its data first.
fn open_main_window(app: &AppHandle) -> tauri::Result<()> {
    for config in &app.config().app.windows {
        let mut window = WebviewWindowBuilder::from_config(app, config)?;
        if let Some(dir) = storage::webview_dir() {
            window = window.data_directory(dir);
        }
        window.build()?;
    }
    Ok(())
}

/// # Panics
/// Panics if the Tauri runtime fails to start.
pub fn run() {
    let builder = specta_builder();

    #[cfg(debug_assertions)]
    builder
        .export(
            specta_typescript::Typescript::default()
                .header("// @ts-nocheck\n// Generated by tauri-specta. Do not edit.\n"),
            concat!(env!("CARGO_MANIFEST_DIR"), "/../src/lib/bindings.ts"),
        )
        .expect("failed to export TypeScript bindings");

    let app = tauri::Builder::default()
        // Must be the first plugin: a second launch focuses the running app.
        .plugin(tauri_plugin_single_instance::init(|app, _argv, _cwd| show_main(app)))
        .plugin(tauri_plugin_autostart::init(
            MacosLauncher::LaunchAgent,
            Some(vec![MINIMIZED_FLAG]),
        ))
        // Both are only called from Rust, so the webview gets no permission
        // to open files or URLs itself.
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .invoke_handler(builder.invoke_handler())
        .setup(move |app| {
            builder.mount_events(app).map_err(|e| format!("event registry: {e:?}"))?;
            let handle = app.handle().clone();

            let settings = storage::load_settings(&handle);
            let history = storage::load(&storage::dir(&handle)?);
            let supervisor = Supervisor::spawn(tauri::async_runtime::handle().inner(), Options::default());
            let updated = update::finish(&handle);
            let start_on_launch =
                settings.start_on_launch || updated.as_ref().is_some_and(|u| u.kanata_was_running);

            app.manage(AppState {
                history: Mutex::new(history),
                settings: Mutex::new(settings),
                language: Mutex::new(Language::default()),
                supervisor: supervisor.clone(),
                updated: AtomicBool::new(updated.is_some()),
                front_app: Mutex::new(None),
                unadded_text: Mutex::new(false),
            });
            app.manage(update::Pending::default());
            tray::build(&handle)?;
            tray::update(&handle, &supervisor.state());
            forward_runner_events(&handle, &supervisor);
            per_app::spawn(handle.clone());
            open_main_window(&handle)?;

            // An update passes the old arguments on, but whoever clicked "Update"
            // wants to see the app again.
            if updated.is_none() && std::env::args().any(|a| a == MINIMIZED_FLAG) {
                if let Some(w) = app.get_webview_window("main") {
                    let _ = w.hide();
                }
            }
            if start_on_launch {
                tauri::async_runtime::spawn(async move {
                    // Not found is shown in the UI; nothing else to do here.
                    let _ = commands::start(&handle).await;
                });
            }
            Ok(())
        })
        .on_window_event(|window, event| {
            if let WindowEvent::CloseRequested { api, .. } = event {
                let to_tray = window
                    .state::<AppState>()
                    .settings
                    .lock()
                    .map(|s| s.close_to_tray)
                    .unwrap_or(true);
                if to_tray {
                    api.prevent_close();
                    let _ = window.hide();
                }
            }
        })
        .build(tauri::generate_context!())
        .expect("error while building Kanata Studio");

    app.run(|app, event| {
        // Last window closed without close-to-tray: stop kanata, then exit.
        if let RunEvent::ExitRequested { code: None, api, .. } = event {
            api.prevent_exit();
            let app = app.clone();
            tauri::async_runtime::spawn(async move { quit(&app).await });
        }
    });
}

#[cfg(test)]
mod tests {
    /// `cargo test -p kanata-studio export_bindings` regenerates the TS types
    /// without launching the app (useful in CI and on headless machines).
    #[test]
    fn export_bindings() {
        super::specta_builder()
            .export(
                specta_typescript::Typescript::default()
                    .header("// @ts-nocheck\n// Generated by tauri-specta. Do not edit.\n"),
                concat!(env!("CARGO_MANIFEST_DIR"), "/../src/lib/bindings.ts"),
            )
            .expect("failed to export TypeScript bindings");
    }
}
