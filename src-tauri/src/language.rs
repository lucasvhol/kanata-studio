//! The few texts the native side shows itself: tray menu and file dialog.
//! Everything else is translated in the frontend (`src/lib/i18n`).

use kanata_studio_runner::{RunnerState, RunnerStatus};
use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Copy, PartialEq, Eq, Default, Serialize, Deserialize, specta::Type)]
pub enum Language {
    #[default]
    #[serde(rename = "en")]
    English,
    #[serde(rename = "es")]
    Spanish,
    #[serde(rename = "pt-BR")]
    BrazilianPortuguese,
    #[serde(rename = "zh-CN")]
    SimplifiedChinese,
}

/// Fixed texts, in one place per language.
pub struct Texts {
    pub start: &'static str,
    pub stop: &'static str,
    pub reload: &'static str,
    pub layer: &'static str,
    pub open: &'static str,
    pub quit: &'static str,
    pub choose_kanata: &'static str,
    pub choose_folder: &'static str,
    pub choose_program: &'static str,
    stopped: &'static str,
    pub paused: &'static str,
    starting: &'static str,
    running: &'static str,
    restarting: &'static str,
    failed: &'static str,
}

const ENGLISH: Texts = Texts {
    start: "Start kanata",
    stop: "Stop kanata",
    reload: "Reload config",
    layer: "Layer",
    open: "Open Kanata Studio",
    quit: "Quit",
    choose_kanata: "Choose the kanata program",
    choose_folder: "Choose a folder for kanata",
    choose_program: "Choose a program",
    stopped: "kanata stopped",
    paused: "kanata off in this program",
    starting: "kanata starting…",
    running: "kanata running",
    restarting: "kanata restarting…",
    failed: "kanata failed, open for details",
};

const SPANISH: Texts = Texts {
    start: "Iniciar kanata",
    stop: "Detener kanata",
    reload: "Volver a cargar la configuración",
    layer: "Capa",
    open: "Abrir Kanata Studio",
    quit: "Salir",
    choose_kanata: "Elegir el programa kanata",
    choose_folder: "Elegir una carpeta para kanata",
    choose_program: "Elegir un programa",
    stopped: "kanata detenido",
    paused: "kanata desactivado en este programa",
    starting: "kanata iniciando…",
    running: "kanata funcionando",
    restarting: "kanata reiniciando…",
    failed: "kanata falló, abre para ver los detalles",
};

const BRAZILIAN_PORTUGUESE: Texts = Texts {
    start: "Iniciar kanata",
    stop: "Parar kanata",
    reload: "Recarregar a configuração",
    layer: "Camada",
    open: "Abrir o Kanata Studio",
    quit: "Sair",
    choose_kanata: "Escolher o programa kanata",
    choose_folder: "Escolher uma pasta para o kanata",
    choose_program: "Escolher um programa",
    stopped: "kanata parado",
    paused: "kanata desligado neste programa",
    starting: "kanata iniciando…",
    running: "kanata rodando",
    restarting: "kanata reiniciando…",
    failed: "kanata falhou, abra para ver os detalhes",
};

const SIMPLIFIED_CHINESE: Texts = Texts {
    start: "启动 kanata",
    stop: "停止 kanata",
    reload: "重新加载配置",
    layer: "层",
    open: "打开 Kanata Studio",
    quit: "退出",
    choose_kanata: "选择 kanata 程序",
    choose_folder: "选择 kanata 的存放文件夹",
    choose_program: "选择程序",
    stopped: "kanata 已停止",
    paused: "kanata 在此程序中已关闭",
    starting: "kanata 正在启动…",
    running: "kanata 正在运行",
    restarting: "kanata 正在重新启动…",
    failed: "kanata 运行失败，打开窗口查看详情",
};

impl Language {
    #[must_use]
    pub const fn texts(self) -> &'static Texts {
        match self {
            Self::English => &ENGLISH,
            Self::Spanish => &SPANISH,
            Self::BrazilianPortuguese => &BRAZILIAN_PORTUGUESE,
            Self::SimplifiedChinese => &SIMPLIFIED_CHINESE,
        }
    }

    /// One line for the tray: what kanata is doing and on which layer.
    #[must_use]
    pub fn status(self, s: &RunnerState) -> String {
        let t = self.texts();
        let base = match s.status {
            RunnerStatus::Stopped { .. } => t.stopped,
            RunnerStatus::Starting => t.starting,
            RunnerStatus::Running { .. } => t.running,
            RunnerStatus::Restarting { .. } => t.restarting,
            RunnerStatus::Failed { .. } => t.failed,
        };
        match &s.active_layer {
            Some(layer) => format!("{base} · {layer}"),
            None => base.to_owned(),
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    /// The frontend sends its locale id as is.
    #[test]
    fn ids_match_the_frontend_locales() {
        for (id, lang) in [
            ("en", Language::English),
            ("es", Language::Spanish),
            ("pt-BR", Language::BrazilianPortuguese),
            ("zh-CN", Language::SimplifiedChinese),
        ] {
            assert_eq!(serde_json::from_value::<Language>(id.into()).unwrap(), lang);
        }
    }

    #[test]
    fn status_names_the_active_layer() {
        let state = RunnerState {
            status: RunnerStatus::Running { pid: None },
            active_layer: Some("nav".into()),
            ..RunnerState::default()
        };
        assert_eq!(Language::English.status(&state), "kanata running · nav");
        assert_eq!(Language::Spanish.status(&state), "kanata funcionando · nav");
        assert_eq!(
            Language::BrazilianPortuguese.status(&state),
            "kanata rodando · nav"
        );
        assert_eq!(
            Language::SimplifiedChinese.status(&state),
            "kanata 正在运行 · nav"
        );
    }
}
