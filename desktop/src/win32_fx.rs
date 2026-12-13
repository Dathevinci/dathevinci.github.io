use std::ffi::OsStr;
use std::os::windows::ffi::OsStrExt;
use windows_sys::Win32::Foundation::{GetLastError, ERROR_ALREADY_EXISTS, HANDLE, HWND};
use windows_sys::Win32::Graphics::Dwm::{
    DwmSetWindowAttribute, DWMWA_BORDER_COLOR, DWMWA_CAPTION_COLOR, DWMWA_TEXT_COLOR,
    DWMWA_USE_IMMERSIVE_DARK_MODE, DWMWA_WINDOW_CORNER_PREFERENCE, DWMWCP_ROUND,
};
use windows_sys::Win32::Graphics::Gdi::CreateSolidBrush;
use windows_sys::Win32::System::Threading::CreateMutexW;
use windows_sys::Win32::UI::Shell::ShellExecuteW;
use windows_sys::Win32::UI::WindowsAndMessaging::{
    FindWindowW, SetClassLongPtrW, SetForegroundWindow, ShowWindow, GCLP_HBRBACKGROUND, SW_RESTORE,
    SW_SHOWNORMAL,
};

fn to_wide(s: &str) -> Vec<u16> {
    OsStr::new(s).encode_wide().chain(std::iter::once(0)).collect()
}

/// Applies native Windows 11 immersive obsidian titlebar (#07060b), ivory title text,
/// rounded corners, plum-obsidian hairline border, and obsidian class brush (zero white flash).
pub fn style_obsidian_window(hwnd: isize) {
    let h = hwnd as HWND;
    unsafe {
        let dark: i32 = 1;
        let _ = DwmSetWindowAttribute(
            h,
            DWMWA_USE_IMMERSIVE_DARK_MODE as u32,
            &dark as *const i32 as *const _,
            std::mem::size_of::<i32>() as u32,
        );
        // COLORREF is 0x00BBGGRR -> pure obsidian #07060b
        let caption_color: u32 = 0x000b0607;
        let _ = DwmSetWindowAttribute(
            h,
            DWMWA_CAPTION_COLOR as u32,
            &caption_color as *const u32 as *const _,
            std::mem::size_of::<u32>() as u32,
        );
        // Soft pearl-ivory title text #e8dce6
        let text_color: u32 = 0x00e6dce8;
        let _ = DwmSetWindowAttribute(
            h,
            DWMWA_TEXT_COLOR as u32,
            &text_color as *const u32 as *const _,
            std::mem::size_of::<u32>() as u32,
        );
        let corner: i32 = DWMWCP_ROUND;
        let _ = DwmSetWindowAttribute(
            h,
            DWMWA_WINDOW_CORNER_PREFERENCE as u32,
            &corner as *const i32 as *const _,
            std::mem::size_of::<i32>() as u32,
        );
        // Subtle plum-obsidian border #322036
        let border_color: u32 = 0x00362032;
        let _ = DwmSetWindowAttribute(
            h,
            DWMWA_BORDER_COLOR as u32,
            &border_color as *const u32 as *const _,
            std::mem::size_of::<u32>() as u32,
        );
        // Obsidian background brush eliminates any white flash on startup/resize
        let obsidian_brush = CreateSolidBrush(0x000b0607);
        if !obsidian_brush.is_null() {
            SetClassLongPtrW(h, GCLP_HBRBACKGROUND, obsidian_brush as isize);
        }
    }
}

/// Keeps a named Win32 mutex alive for single-instance enforcement.
pub struct SingleInstanceGuard {
    _handle: HANDLE,
}

impl SingleInstanceGuard {
    pub fn acquire(window_title: &str) -> Option<Self> {
        let name = to_wide("Local\\DaVinciDesktopSingleInstance_v1");
        unsafe {
            let handle = CreateMutexW(std::ptr::null(), 1, name.as_ptr());
            if handle.is_null() {
                return Some(Self { _handle: handle });
            }
            if GetLastError() == ERROR_ALREADY_EXISTS {
                let title_w = to_wide(window_title);
                let existing = FindWindowW(std::ptr::null(), title_w.as_ptr());
                if !existing.is_null() {
                    ShowWindow(existing, SW_RESTORE);
                    SetForegroundWindow(existing);
                }
                return None;
            }
            Some(Self { _handle: handle })
        }
    }
}

pub fn open_external_url(url: &str) {
    let op = to_wide("open");
    let target = to_wide(url);
    unsafe {
        ShellExecuteW(
            std::ptr::null_mut(),
            op.as_ptr(),
            target.as_ptr(),
            std::ptr::null(),
            std::ptr::null(),
            SW_SHOWNORMAL,
        );
    }
}
