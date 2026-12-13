use serde::{Deserialize, Serialize};
use std::fs;
use std::path::PathBuf;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AppState {
    pub width: u32,
    pub height: u32,
    pub maximized: bool,
    pub zoom_pct: i32,
    pub last_path: String,
}

impl Default for AppState {
    fn default() -> Self {
        Self {
            width: 1360,
            height: 860,
            maximized: false,
            zoom_pct: 100,
            last_path: "/anime".to_string(),
        }
    }
}

pub fn app_data_dir() -> PathBuf {
    let base = std::env::var("LOCALAPPDATA")
        .map(PathBuf::from)
        .unwrap_or_else(|_| std::env::temp_dir());
    let dir = base.join("DaVinci");
    let _ = fs::create_dir_all(&dir);
    dir
}

pub fn webview_data_dir() -> PathBuf {
    let dir = app_data_dir().join("WebView2Data");
    let _ = fs::create_dir_all(&dir);
    dir
}

fn state_path() -> PathBuf {
    app_data_dir().join("window-state.json")
}

pub fn load_state() -> AppState {
    let Ok(raw) = fs::read_to_string(state_path()) else {
        return AppState::default();
    };
    let mut st: AppState = serde_json::from_str(&raw).unwrap_or_default();
    st.width = st.width.clamp(960, 3840);
    st.height = st.height.clamp(620, 2160);
    st.zoom_pct = st.zoom_pct.clamp(70, 150);
    if !st.last_path.starts_with('/') {
        st.last_path = "/anime".to_string();
    }
    st
}

pub fn save_state(state: &AppState) {
    if let Ok(json) = serde_json::to_string_pretty(state) {
        let _ = fs::write(state_path(), json);
    }
}
