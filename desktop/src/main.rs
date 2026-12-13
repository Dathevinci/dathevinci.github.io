#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod ad_shield;
mod state;
mod win32_fx;

use state::{load_state, save_state, webview_data_dir, AppState};
use std::cell::RefCell;
use std::rc::Rc;
use tao::dpi::LogicalSize;
use tao::event::{Event, WindowEvent};
use tao::event_loop::{ControlFlow, EventLoopBuilder};
use tao::platform::windows::WindowExtWindows;
use tao::window::{Fullscreen, Icon, WindowBuilder};
use tray_icon::menu::{Menu, MenuEvent, MenuItem, PredefinedMenuItem};
use tray_icon::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use wry::{WebContext, WebViewBuilder, WebViewBuilderExtWindows};

const APP_VERSION: &str = env!("CARGO_PKG_VERSION");
const SITE_ORIGIN: &str = "https://www.dathevinci.xyz";
const DOWNLOAD_PORTAL: &str = "https://dathevinci.github.io/";
const BROWSER_ARGS: &str = "--enable-gpu-rasterization --enable-zero-copy --enable-smooth-scrolling --disable-background-timer-throttling --disable-renderer-backgrounding --autoplay-policy=no-user-gesture-required --disable-features=CalculateNativeWinOcclusion";

const RUNTIME_JS_TEMPLATE: &str = include_str!("../ui/desktop_runtime.js");
const BUTTERFLY_POSTER_B64: &str = include_str!("../assets/butterfly_poster.b64");
const ICON_RGBA_32: &[u8] = include_bytes!("../assets/icon_32x32.rgba");

#[derive(Debug, Clone)]
enum UserEvent {
    ContentIpc(String),
    UrlChanged(String),
    TrayShow,
    TrayNav(&'static str),
    TrayTogglePin,
    TrayCheckUpdate,
    TrayQuit,
}

fn main() {
    let _instance_guard = match win32_fx::SingleInstanceGuard::acquire("Da Vinci") {
        Some(g) => g,
        None => return,
    };

    let initial_state = load_state();
    let app_state = Rc::new(RefCell::new(initial_state.clone()));
    let is_fullscreen = Rc::new(RefCell::new(false));
    let is_pinned = Rc::new(RefCell::new(false));

    let event_loop = EventLoopBuilder::<UserEvent>::with_user_event().build();
    let proxy = event_loop.create_proxy();

    let win_icon = Icon::from_rgba(ICON_RGBA_32.to_vec(), 32, 32).ok();

    let window = WindowBuilder::new()
        .with_title("Da Vinci")
        .with_decorations(true)
        .with_resizable(true)
        .with_inner_size(LogicalSize::new(initial_state.width, initial_state.height))
        .with_min_inner_size(LogicalSize::new(920, 600))
        .with_maximized(initial_state.maximized)
        .with_window_icon(win_icon)
        .build(&event_loop)
        .expect("Failed to create Da Vinci window");

    win32_fx::style_obsidian_window(window.hwnd());

    // Native Windows System Tray Icon (Official Da Vinci Logo)
    let tray_menu = Menu::new();
    let item_show = MenuItem::new("Open Da Vinci", true, None);
    let item_anime = MenuItem::new("Anime", true, None);
    let item_manhwa = MenuItem::new("Manhwa", true, None);
    let item_novel = MenuItem::new("Light Novels", true, None);
    let item_cards = MenuItem::new("Cards & Duels", true, None);
    let item_pin = MenuItem::new("Toggle Always on Top", true, None);
    let item_update = MenuItem::new(format!("Check for Updates (v{APP_VERSION})"), true, None);
    let item_quit = MenuItem::new("Quit Da Vinci", true, None);
    let _ = tray_menu.append_items(&[
        &item_show,
        &PredefinedMenuItem::separator(),
        &item_anime,
        &item_manhwa,
        &item_novel,
        &item_cards,
        &PredefinedMenuItem::separator(),
        &item_pin,
        &item_update,
        &item_quit,
    ]);

    let id_show = item_show.id().clone();
    let id_anime = item_anime.id().clone();
    let id_manhwa = item_manhwa.id().clone();
    let id_novel = item_novel.id().clone();
    let id_cards = item_cards.id().clone();
    let id_pin = item_pin.id().clone();
    let id_update = item_update.id().clone();
    let id_quit = item_quit.id().clone();

    let tray_icon_img = tray_icon::Icon::from_rgba(ICON_RGBA_32.to_vec(), 32, 32).ok();
    let _tray = tray_icon_img.and_then(|icon| {
        TrayIconBuilder::new()
            .with_menu(Box::new(tray_menu))
            .with_tooltip("Da Vinci — Anime, Manhwa & Light Novels")
            .with_icon(icon)
            .build()
            .ok()
    });

    let proxy_menu = proxy.clone();
    MenuEvent::set_event_handler(Some(move |ev: MenuEvent| {
        if ev.id == id_show {
            let _ = proxy_menu.send_event(UserEvent::TrayShow);
        } else if ev.id == id_anime {
            let _ = proxy_menu.send_event(UserEvent::TrayNav("/anime"));
        } else if ev.id == id_manhwa {
            let _ = proxy_menu.send_event(UserEvent::TrayNav("/manhwa"));
        } else if ev.id == id_novel {
            let _ = proxy_menu.send_event(UserEvent::TrayNav("/novel"));
        } else if ev.id == id_cards {
            let _ = proxy_menu.send_event(UserEvent::TrayNav("/cards"));
        } else if ev.id == id_pin {
            let _ = proxy_menu.send_event(UserEvent::TrayTogglePin);
        } else if ev.id == id_update {
            let _ = proxy_menu.send_event(UserEvent::TrayCheckUpdate);
        } else if ev.id == id_quit {
            let _ = proxy_menu.send_event(UserEvent::TrayQuit);
        }
    }));

    let proxy_tray = proxy.clone();
    TrayIconEvent::set_event_handler(Some(move |ev: TrayIconEvent| {
        if let TrayIconEvent::Click {
            button: MouseButton::Left,
            button_state: MouseButtonState::Up,
            ..
        } = ev
        {
            let _ = proxy_tray.send_event(UserEvent::TrayShow);
        }
    }));

    // Single GPU-Accelerated Persistent WebView2 Instance
    let mut web_context = WebContext::new(Some(webview_data_dir()));
    let init_script = RUNTIME_JS_TEMPLATE
        .replace("__DV_VERSION__", APP_VERSION)
        .replace("__DV_BUTTERFLY_B64__", BUTTERFLY_POSTER_B64.trim());

    let start_url = format!("{}{}", SITE_ORIGIN, initial_state.last_path);
    let proxy_ipc = proxy.clone();
    let proxy_nav = proxy.clone();

    let webview = WebViewBuilder::with_web_context(&mut web_context)
        .with_background_color((7, 6, 11, 255))
        .with_additional_browser_args(BROWSER_ARGS)
        .with_initialization_script(&init_script)
        .with_url(&start_url)
        .with_hotkeys_zoom(false)
        .with_devtools(cfg!(debug_assertions))
        .with_ipc_handler(move |req| {
            let _ = proxy_ipc.send_event(UserEvent::ContentIpc(req.body().to_string()));
        })
        .with_navigation_handler(move |url: String| {
            if ad_shield::allow_main_navigation(&url) {
                let _ = proxy_nav.send_event(UserEvent::UrlChanged(url));
                true
            } else if ad_shield::is_trusted_external_open(&url) {
                win32_fx::open_external_url(&url);
                false
            } else {
                false
            }
        })
        .with_new_window_req_handler(|url: String| {
            if ad_shield::is_known_ad_or_redirect_spam(&url) {
                false
            } else if ad_shield::is_oauth_or_auth_url(&url) {
                true
            } else if ad_shield::is_davinci_url(&url) || ad_shield::is_trusted_external_open(&url) {
                win32_fx::open_external_url(&url);
                false
            } else {
                false
            }
        })
        .build(&window)
        .expect("Failed to create Da Vinci WebView");

    if initial_state.zoom_pct != 100 {
        let _ = webview.zoom(initial_state.zoom_pct as f64 / 100.0);
    }

    fn toast(wv: &wry::WebView, msg: &str) {
        let safe = msg.replace('\\', "").replace('\'', "");
        let _ = wv.evaluate_script(&format!(
            "window.__dvDesktopToast && window.__dvDesktopToast('{safe}');"
        ));
    }

    let apply_zoom = |delta: i32, reset: bool, st: &Rc<RefCell<AppState>>, wv: &wry::WebView| {
        let mut s = st.borrow_mut();
        s.zoom_pct = if reset {
            100
        } else {
            (s.zoom_pct + delta).clamp(70, 150)
        };
        let z = s.zoom_pct;
        let _ = wv.zoom(z as f64 / 100.0);
        save_state(&s);
        toast(wv, &format!("Zoom {z}%"));
    };

    let record_path = |raw: &str, st: &Rc<RefCell<AppState>>| {
        let path_part = if let Some(rest) = raw
            .strip_prefix("https://www.dathevinci.xyz")
            .or_else(|| raw.strip_prefix("https://dathevinci.xyz"))
        {
            let p = rest.split(['?', '#']).next().unwrap_or("/");
            if p.is_empty() { "/" } else { p }
        } else if raw.starts_with('/') {
            raw.split(['?', '#']).next().unwrap_or("/")
        } else {
            return;
        };
        if path_part.starts_with('/') && !path_part.starts_with("/api") && !path_part.starts_with("/auth") {
            st.borrow_mut().last_path = path_part.to_string();
        }
    };

    event_loop.run(move |event, _, control_flow| {
        *control_flow = ControlFlow::Wait;

        match event {
            Event::WindowEvent {
                event: WindowEvent::CloseRequested,
                ..
            } => {
                save_state(&app_state.borrow());
                *control_flow = ControlFlow::Exit;
            }
            Event::WindowEvent {
                event: WindowEvent::Resized(new_size),
                ..
            } => {
                if !window.is_maximized() && !*is_fullscreen.borrow() {
                    let sf = window.scale_factor();
                    let ls = new_size.to_logical::<u32>(sf);
                    if ls.width >= 920 && ls.height >= 600 {
                        let mut s = app_state.borrow_mut();
                        s.width = ls.width;
                        s.height = ls.height;
                        s.maximized = false;
                    }
                } else if window.is_maximized() {
                    app_state.borrow_mut().maximized = true;
                }
            }
            Event::UserEvent(ue) => match ue {
                UserEvent::ContentIpc(msg) => {
                    if let Some(cmd) = msg.strip_prefix("cmd:") {
                        match cmd {
                            "toggle-pin" => {
                                let mut p = is_pinned.borrow_mut();
                                *p = !*p;
                                window.set_always_on_top(*p);
                                toast(&webview, if *p { "Pinned on top" } else { "Unpinned" });
                            }
                            "fullscreen" => {
                                let mut fs = is_fullscreen.borrow_mut();
                                *fs = !*fs;
                                window.set_fullscreen(if *fs {
                                    Some(Fullscreen::Borderless(None))
                                } else {
                                    None
                                });
                            }
                            "zoom-in" => apply_zoom(10, false, &app_state, &webview),
                            "zoom-out" => apply_zoom(-10, false, &app_state, &webview),
                            "zoom-reset" => apply_zoom(0, true, &app_state, &webview),
                            "open-update-portal" => {
                                win32_fx::open_external_url(DOWNLOAD_PORTAL);
                            }
                            other if other.starts_with("nav:") => {
                                let route = &other[4..];
                                let _ = webview.load_url(&format!("{SITE_ORIGIN}{route}"));
                                record_path(route, &app_state);
                            }
                            _ => {}
                        }
                    } else if let Some(route) = msg.strip_prefix("route:") {
                        record_path(route, &app_state);
                    } else if msg == "fs:enter" {
                        *is_fullscreen.borrow_mut() = true;
                        window.set_fullscreen(Some(Fullscreen::Borderless(None)));
                    } else if msg == "fs:exit" {
                        *is_fullscreen.borrow_mut() = false;
                        window.set_fullscreen(None);
                    }
                }
                UserEvent::UrlChanged(url) => {
                    record_path(&url, &app_state);
                }
                UserEvent::TrayShow => {
                    window.set_minimized(false);
                    window.set_visible(true);
                    window.set_focus();
                }
                UserEvent::TrayNav(route) => {
                    window.set_minimized(false);
                    window.set_visible(true);
                    window.set_focus();
                    let _ = webview.load_url(&format!("{SITE_ORIGIN}{route}"));
                    record_path(route, &app_state);
                }
                UserEvent::TrayTogglePin => {
                    let mut p = is_pinned.borrow_mut();
                    *p = !*p;
                    window.set_always_on_top(*p);
                    toast(&webview, if *p { "Pinned on top" } else { "Unpinned" });
                }
                UserEvent::TrayCheckUpdate => {
                    window.set_minimized(false);
                    window.set_visible(true);
                    window.set_focus();
                    let _ = webview.evaluate_script(
                        "window.__dvCheckDesktopUpdate && window.__dvCheckDesktopUpdate(true);",
                    );
                }
                UserEvent::TrayQuit => {
                    save_state(&app_state.borrow());
                    *control_flow = ControlFlow::Exit;
                }
            },
            _ => {}
        }
    });
}
