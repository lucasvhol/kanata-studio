//! System tray: status, start/stop, reload, layer switching.

use std::sync::Mutex;

use kanata_studio_runner::{RunnerState, RunnerStatus};
use tauri::image::Image;
use tauri::menu::{CheckMenuItem, IsMenuItem, Menu, MenuEvent, MenuItem, PredefinedMenuItem, Submenu};
use tauri::tray::{MouseButton, MouseButtonState, TrayIcon, TrayIconBuilder, TrayIconEvent};
use tauri::{AppHandle, Manager, Wry};

use crate::language::Language;
use crate::AppState;

const ICON_RUNNING: &[u8] = include_bytes!("../icons/tray-running.png");
const ICON_STOPPED: &[u8] = include_bytes!("../icons/tray-stopped.png");

pub struct Tray {
    icon: TrayIcon,
    status: MenuItem<Wry>,
    toggle: MenuItem<Wry>,
    reload: MenuItem<Wry>,
    layers: Submenu<Wry>,
    open: MenuItem<Wry>,
    quit: MenuItem<Wry>,
    /// Last rendered layer list and active layer, to avoid rebuilding menus.
    shown: Mutex<(Vec<String>, Option<String>, bool)>,
}

/// Hidden while an installer takes over, or Windows keeps showing a dead icon.
pub fn set_visible(app: &AppHandle, visible: bool) {
    if let Some(tray) = app.try_state::<Tray>() {
        let _ = tray.icon.set_visible(visible);
    }
}

pub fn build(app: &AppHandle) -> tauri::Result<()> {
    let lang = Language::default();
    let t = lang.texts();
    let status = MenuItem::with_id(app, "status", lang.status(&RunnerState::default()), false, None::<&str>)?;
    let toggle = MenuItem::with_id(app, "toggle", t.start, true, None::<&str>)?;
    let reload = MenuItem::with_id(app, "reload", t.reload, false, None::<&str>)?;
    let layers = Submenu::with_id(app, "layers", t.layer, false)?;
    let open = MenuItem::with_id(app, "open", t.open, true, None::<&str>)?;
    let quit = MenuItem::with_id(app, "quit", t.quit, true, None::<&str>)?;

    let menu = Menu::with_items(
        app,
        &[
            &status,
            &PredefinedMenuItem::separator(app)?,
            &toggle,
            &reload,
            &layers,
            &PredefinedMenuItem::separator(app)?,
            &open,
            &quit,
        ],
    )?;

    let icon = TrayIconBuilder::with_id("main")
        .icon(Image::from_bytes(ICON_STOPPED)?)
        .tooltip("Kanata Studio")
        .menu(&menu)
        .show_menu_on_left_click(false)
        .on_menu_event(on_menu)
        .on_tray_icon_event(|tray, event| {
            if let TrayIconEvent::Click {
                button: MouseButton::Left,
                button_state: MouseButtonState::Up,
                ..
            } = event
            {
                crate::show_main(tray.app_handle());
            }
        })
        .build(app)?;

    app.manage(Tray {
        icon,
        status,
        toggle,
        reload,
        layers,
        open,
        quit,
        shown: Mutex::new((Vec::new(), None, false)),
    });
    Ok(())
}

fn on_menu(app: &AppHandle, event: MenuEvent) {
    let id = event.id().as_ref().to_owned();
    let app = app.clone();
    tauri::async_runtime::spawn(async move {
        let sup = app.state::<AppState>().supervisor.clone();
        match id.as_str() {
            "toggle" => {
                if sup.state().status.is_active() {
                    let _ = sup.stop().await;
                } else {
                    let _ = crate::commands::start(&app).await;
                }
            }
            "reload" => {
                let _ = sup.reload().await;
            }
            "open" => crate::show_main(&app),
            "quit" => crate::quit::from_tray(&app).await,
            other => {
                if let Some(layer) = other.strip_prefix("layer:") {
                    let _ = sup.change_layer(layer.to_owned()).await;
                }
            }
        }
    });
}

/// Reflect the runner state in the tray. Cheap when nothing changed.
pub fn update(app: &AppHandle, s: &RunnerState) {
    let Some(tray) = app.try_state::<Tray>() else { return };
    let lang = *app
        .state::<AppState>()
        .language
        .lock()
        .unwrap_or_else(std::sync::PoisonError::into_inner);
    let t = lang.texts();
    let paused = crate::commands::lock(&app.state::<AppState>().front_app)
        .as_ref()
        .is_some_and(|a| a.paused);
    let status = if paused { t.paused.to_owned() } else { lang.status(s) };
    let _ = tray.status.set_text(&status);
    let _ = tray.toggle.set_text(if s.status.is_active() { t.stop } else { t.start });
    let _ = tray.reload.set_text(t.reload);
    let _ = tray.layers.set_text(t.layer);
    let _ = tray.open.set_text(t.open);
    let _ = tray.quit.set_text(t.quit);
    let _ = tray.reload.set_enabled(s.tcp_connected);
    let _ = tray.layers.set_enabled(s.tcp_connected && !s.layer_names.is_empty());
    let _ = tray.icon.set_tooltip(Some(format!("Kanata Studio · {status}")));

    let mut shown = tray.shown.lock().unwrap_or_else(std::sync::PoisonError::into_inner);
    let running_icon = matches!(s.status, RunnerStatus::Running { .. }) && s.tcp_connected;
    if shown.2 != running_icon {
        let bytes = if running_icon { ICON_RUNNING } else { ICON_STOPPED };
        if let Ok(img) = Image::from_bytes(bytes) {
            let _ = tray.icon.set_icon(Some(img));
        }
        shown.2 = running_icon;
    }

    if shown.0 != s.layer_names || shown.1 != s.active_layer {
        if let Ok(items) = tray.layers.items() {
            for item in &items {
                let _ = tray.layers.remove(item);
            }
        }
        for name in &s.layer_names {
            let checked = s.active_layer.as_deref() == Some(name.as_str());
            if let Ok(item) =
                CheckMenuItem::with_id(app, format!("layer:{name}"), name, true, checked, None::<&str>)
            {
                let item: &dyn IsMenuItem<Wry> = &item;
                let _ = tray.layers.append(item);
            }
        }
        shown.0.clone_from(&s.layer_names);
        shown.1.clone_from(&s.active_layer);
    }
}
