//! Which program is in front, and which ones are open. Windows only.
//!
//! This only reads what Windows tells everybody: window titles and file names.
//! To find out what is in front, it does not even open the program, because
//! some games watch for others doing that.

use serde::{Deserialize, Serialize};

/// Whether this works on the current system.
pub const SUPPORTED: bool = cfg!(windows);

/// A program the user can choose.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[cfg_attr(feature = "specta", derive(specta::Type))]
#[serde(rename_all = "camelCase")]
pub struct OpenProgram {
    /// File name such as `chrome.exe`.
    pub exe: String,
    /// What its maker calls it, such as "Google Chrome".
    pub name: String,
    /// Title of its window. Empty for a program that was picked as a file.
    pub title: String,
    /// Probably a game, judging by its folder.
    pub game: bool,
    /// Its icon as a `data:` address, if it has one.
    pub icon: Option<String>,
}

/// Folders where the big shops put games, in lower case.
#[cfg(any(windows, test))]
const GAME_FOLDERS: &[&str] = &[
    "\\steamapps\\common\\",
    "\\epic games\\",
    "\\riot games\\",
    "\\xboxgames\\",
    "\\ea games\\",
    "\\ubisoft game launcher\\games\\",
    "\\gog galaxy\\games\\",
    "\\gog games\\",
];
/// The shops themselves.
#[cfg(any(windows, test))]
const NOT_GAMES: &[&str] = &["\\epic games\\launcher\\", "\\riot games\\riot client\\"];

#[cfg(any(windows, test))]
fn is_game(path: &str) -> bool {
    let path = path.to_lowercase().replace('/', "\\");
    GAME_FOLDERS.iter().any(|f| path.contains(f)) && !NOT_GAMES.iter().any(|f| path.contains(f))
}

/// Adds the title of the window. Many games only have a file name such as `cs2`,
/// and their title says it better.
#[cfg(any(windows, test))]
fn with_title(mut program: OpenProgram, title: String) -> OpenProgram {
    let file = program.exe.rsplit_once('.').map_or(program.exe.as_str(), |(stem, _)| stem);
    if program.game && program.name.eq_ignore_ascii_case(file) && !title.trim().is_empty() {
        title.trim().clone_into(&mut program.name);
    }
    program.title = title;
    program
}

#[cfg(not(windows))]
mod os {
    use super::OpenProgram;

    #[must_use]
    pub fn front_window() -> isize {
        0
    }
    #[must_use]
    pub fn program_of(_window: isize) -> Option<String> {
        None
    }
    #[must_use]
    pub fn any_key_down() -> bool {
        false
    }
    #[must_use]
    pub fn open_programs() -> Vec<OpenProgram> {
        Vec::new()
    }
    #[must_use]
    pub fn describe(_path: &std::path::Path) -> Option<OpenProgram> {
        None
    }
}

#[cfg(windows)]
#[allow(unsafe_code)]
mod os {
    use std::collections::BTreeMap;
    use std::ffi::{c_void, OsStr, OsString};
    use std::os::windows::ffi::{OsStrExt as _, OsStringExt as _};
    use std::path::{Path, PathBuf};
    use std::ptr::null_mut;

    use windows_sys::core::BOOL;
    use windows_sys::Win32::Foundation::{CloseHandle, HWND, INVALID_HANDLE_VALUE, LPARAM};
    use windows_sys::Win32::Graphics::Dwm::{DwmGetWindowAttribute, DWMWA_CLOAKED};
    use windows_sys::Win32::Graphics::Gdi::{
        DeleteObject, GetDC, GetDIBits, ReleaseDC, BITMAPINFO, BITMAPINFOHEADER, BI_RGB, DIB_RGB_COLORS, HBITMAP,
        HDC,
    };
    use windows_sys::Win32::Storage::FileSystem::{
        GetFileVersionInfoSizeW, GetFileVersionInfoW, VerQueryValueW,
    };
    use windows_sys::Win32::System::Diagnostics::ToolHelp::{
        CreateToolhelp32Snapshot, Process32FirstW, Process32NextW, PROCESSENTRY32W, TH32CS_SNAPPROCESS,
    };
    use windows_sys::Win32::System::Threading::{
        GetCurrentProcessId, OpenProcess, QueryFullProcessImageNameW, PROCESS_QUERY_LIMITED_INFORMATION,
    };
    use windows_sys::Win32::UI::Input::KeyboardAndMouse::GetAsyncKeyState;
    use windows_sys::Win32::UI::WindowsAndMessaging::{
        DestroyIcon, EnumChildWindows, EnumWindows, GetForegroundWindow, GetIconInfo, GetShellWindow,
        GetWindowLongW, GetWindowTextW, GetWindowThreadProcessId, IsWindowVisible, PrivateExtractIconsW,
        GWL_EXSTYLE, HICON, ICONINFO, WS_EX_TOOLWINDOW,
    };

    use super::{is_game, with_title, OpenProgram};

    /// Apps from the Microsoft Store live inside a window of this program.
    const STORE_FRAME: &str = "applicationframehost.exe";

    fn wide(s: &OsStr) -> Vec<u16> {
        s.encode_wide().chain([0]).collect()
    }

    fn text(buffer: &[u16]) -> String {
        let end = buffer.iter().position(|c| *c == 0).unwrap_or(buffer.len());
        String::from_utf16_lossy(&buffer[..end])
    }

    fn file_name(path: &Path) -> String {
        path.file_name().map(|n| n.to_string_lossy().into_owned()).unwrap_or_default()
    }

    #[must_use]
    pub fn front_window() -> isize {
        // SAFETY: takes nothing and may return null.
        unsafe { GetForegroundWindow() as isize }
    }

    fn process_of(window: HWND) -> u32 {
        let mut pid = 0;
        // SAFETY: a window that is gone leaves `pid` at 0.
        unsafe { GetWindowThreadProcessId(window, &raw mut pid) };
        pid
    }

    /// File name of a process, from the list of all processes.
    fn name_of(pid: u32) -> Option<String> {
        // SAFETY: the snapshot is checked and closed, and the entry has its
        // size set as required.
        unsafe {
            let all = CreateToolhelp32Snapshot(TH32CS_SNAPPROCESS, 0);
            if all == INVALID_HANDLE_VALUE {
                return None;
            }
            let mut entry: PROCESSENTRY32W = std::mem::zeroed();
            entry.dwSize = u32::try_from(size_of::<PROCESSENTRY32W>()).ok()?;
            let mut found = None;
            let mut more = Process32FirstW(all, &raw mut entry);
            while more != 0 {
                if entry.th32ProcessID == pid {
                    found = Some(text(&entry.szExeFile));
                    break;
                }
                more = Process32NextW(all, &raw mut entry);
            }
            CloseHandle(all);
            found
        }
    }

    /// The process a store app really runs in: the first other one inside.
    fn inner_process(window: HWND) -> Option<u32> {
        struct Search {
            frame: u32,
            found: Option<u32>,
        }
        unsafe extern "system" fn visit(child: HWND, data: LPARAM) -> BOOL {
            // SAFETY: `data` is the `Search` below, which outlives the call.
            let search = unsafe { &mut *(data as *mut Search) };
            let pid = process_of(child);
            if pid != 0 && pid != search.frame {
                search.found = Some(pid);
                return 0;
            }
            1
        }
        let mut search = Search { frame: process_of(window), found: None };
        // SAFETY: the callback only runs during this call.
        unsafe { EnumChildWindows(window, Some(visit), &raw mut search as LPARAM) };
        search.found
    }

    /// File name of the program a window belongs to. `None` if the window is
    /// gone, or is the frame of a store app that has not moved in yet.
    #[must_use]
    pub fn program_of(window: isize) -> Option<String> {
        let window = window as HWND;
        let name = name_of(process_of(window))?;
        if name.eq_ignore_ascii_case(STORE_FRAME) {
            return inner_process(window).and_then(name_of);
        }
        Some(name)
    }

    #[must_use]
    pub fn any_key_down() -> bool {
        // Mouse buttons are 1 to 6, and 255 is not a key.
        // SAFETY: only reads the state of a key.
        (1..255).any(|key| unsafe { GetAsyncKeyState(key) } < 0)
    }

    fn path_of(pid: u32) -> Option<PathBuf> {
        let mut buffer = [0u16; 1024];
        let mut length = u32::try_from(buffer.len()).ok()?;
        // SAFETY: the handle is checked and closed, and `length` is the size
        // of the buffer.
        let ok = unsafe {
            let process = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, 0, pid);
            if process.is_null() {
                return None;
            }
            let ok = QueryFullProcessImageNameW(process, 0, buffer.as_mut_ptr(), &raw mut length);
            CloseHandle(process);
            ok
        };
        (ok != 0).then(|| OsString::from_wide(&buffer[..length as usize]).into())
    }

    /// "File description" in the file's properties, which is what the task
    /// manager shows.
    fn description(path: &Path) -> Option<String> {
        let path = wide(path.as_os_str());
        // SAFETY: the buffer has the size Windows asked for, and the pointers
        // from `VerQueryValueW` point into it and are only used here.
        unsafe {
            let size = GetFileVersionInfoSizeW(path.as_ptr(), null_mut());
            if size == 0 {
                return None;
            }
            let mut info = vec![0u8; size as usize];
            if GetFileVersionInfoW(path.as_ptr(), 0, size, info.as_mut_ptr().cast()) == 0 {
                return None;
            }
            let query = |block: &str| {
                let block = wide(OsStr::new(block));
                let mut value: *mut c_void = null_mut();
                let mut length = 0;
                let ok = VerQueryValueW(info.as_ptr().cast(), block.as_ptr(), &raw mut value, &raw mut length);
                (ok != 0 && !value.is_null() && length > 0).then_some((value.cast::<u16>().cast_const(), length))
            };
            let (languages, bytes) = query("\\VarFileInfo\\Translation")?;
            if bytes < 4 {
                return None;
            }
            let (language, codepage) = (languages.read_unaligned(), languages.add(1).read_unaligned());
            let (value, length) =
                query(&format!("\\StringFileInfo\\{language:04x}{codepage:04x}\\FileDescription"))?;
            let name = text(std::slice::from_raw_parts(value, length as usize)).trim().to_owned();
            (!name.is_empty()).then_some(name)
        }
    }

    /// Sharp on screens with a scale of up to 160%.
    const ICON_SIZE: i32 = 64;
    const ICON_PIXELS: usize = (ICON_SIZE * ICON_SIZE) as usize;

    /// Colours of a picture as blue, green, red and alpha, from the top.
    fn pixels(screen: HDC, picture: HBITMAP) -> Option<Vec<u8>> {
        let mut bytes = vec![0u8; ICON_PIXELS * 4];
        // SAFETY: the header asks for exactly as many bytes as there are.
        let lines = unsafe {
            let mut info: BITMAPINFO = std::mem::zeroed();
            info.bmiHeader = BITMAPINFOHEADER {
                biSize: u32::try_from(size_of::<BITMAPINFOHEADER>()).ok()?,
                biWidth: ICON_SIZE,
                biHeight: -ICON_SIZE,
                biPlanes: 1,
                biBitCount: 32,
                biCompression: BI_RGB,
                ..std::mem::zeroed()
            };
            GetDIBits(
                screen,
                picture,
                0,
                ICON_SIZE.unsigned_abs(),
                bytes.as_mut_ptr().cast(),
                &raw mut info,
                DIB_RGB_COLORS,
            )
        };
        (lines == ICON_SIZE).then_some(bytes)
    }

    fn icon_pixels(icon: HICON) -> Option<Vec<u8>> {
        // SAFETY: both pictures belong to us after `GetIconInfo` and are
        // deleted, as is the screen that is only needed for the conversion.
        let (colour, mask) = unsafe {
            let mut info: ICONINFO = std::mem::zeroed();
            if GetIconInfo(icon, &raw mut info) == 0 {
                return None;
            }
            let screen = GetDC(null_mut());
            let result = (pixels(screen, info.hbmColor), pixels(screen, info.hbmMask));
            ReleaseDC(null_mut(), screen);
            DeleteObject(info.hbmColor);
            DeleteObject(info.hbmMask);
            result
        };
        let mut rgba = colour?;
        // Old icons have no alpha. What is black in the mask is visible.
        let old = rgba.chunks_exact(4).all(|p| p[3] == 0);
        let mask = mask.filter(|_| old);
        for (i, p) in rgba.chunks_exact_mut(4).enumerate() {
            p.swap(0, 2);
            if let Some(mask) = &mask {
                p[3] = if mask[i * 4] == 0 { 255 } else { 0 };
            }
        }
        rgba.chunks_exact(4).any(|p| p[3] != 0).then_some(rgba)
    }

    fn icon_of(path: &Path) -> Option<String> {
        use base64::prelude::{Engine as _, BASE64_STANDARD};

        let path = wide(path.as_os_str());
        let mut icon: HICON = null_mut();
        let mut id = 0;
        // SAFETY: room for one icon is given and one is asked for.
        let found = unsafe {
            PrivateExtractIconsW(path.as_ptr(), 0, ICON_SIZE, ICON_SIZE, &raw mut icon, &raw mut id, 1, 0)
        };
        if found != 1 || icon.is_null() {
            return None;
        }
        let rgba = icon_pixels(icon);
        // SAFETY: the icon was made for us above and is not used again.
        unsafe { DestroyIcon(icon) };

        let mut file = Vec::new();
        let size = ICON_SIZE.unsigned_abs();
        let mut png = png::Encoder::new(&mut file, size, size);
        png.set_color(png::ColorType::Rgba);
        png.set_depth(png::BitDepth::Eight);
        png.write_header().ok()?.write_image_data(&rgba?).ok()?;
        Some(format!("data:image/png;base64,{}", BASE64_STANDARD.encode(file)))
    }

    #[must_use]
    pub fn describe(path: &Path) -> Option<OpenProgram> {
        let exe = file_name(path);
        let stem = path.file_stem()?.to_string_lossy().into_owned();
        Some(OpenProgram {
            name: description(path).unwrap_or(stem),
            title: String::new(),
            game: is_game(&path.to_string_lossy()),
            icon: icon_of(path),
            exe,
        })
    }

    /// Whether people would see this window on their screen or task bar.
    fn is_shown(window: HWND) -> bool {
        // `cast_unsigned` needs a newer Rust.
        #[allow(clippy::cast_sign_loss)]
        const CLOAKED: u32 = DWMWA_CLOAKED as u32;
        let mut cloaked = 0u32;
        // SAFETY: only reads from a window; `cloaked` has the size given.
        unsafe {
            // The desktop is a window too.
            window != GetShellWindow()
                && IsWindowVisible(window) != 0
                && i64::from(GetWindowLongW(window, GWL_EXSTYLE)) & i64::from(WS_EX_TOOLWINDOW) == 0
                && (DwmGetWindowAttribute(window, CLOAKED, (&raw mut cloaked).cast(), 4) != 0
                    || cloaked == 0)
        }
    }

    fn title_of(window: HWND) -> String {
        let mut buffer = [0u16; 256];
        // SAFETY: the length is that of the buffer.
        unsafe { GetWindowTextW(window, buffer.as_mut_ptr(), 256) };
        text(&buffer)
    }

    #[must_use]
    pub fn open_programs() -> Vec<OpenProgram> {
        unsafe extern "system" fn visit(window: HWND, data: LPARAM) -> BOOL {
            // SAFETY: `data` is the list below, which outlives the call.
            let windows = unsafe { &mut *(data as *mut Vec<HWND>) };
            windows.push(window);
            1
        }
        let mut windows: Vec<HWND> = Vec::new();
        // SAFETY: the callback only runs during this call.
        unsafe { EnumWindows(Some(visit), &raw mut windows as LPARAM) };
        // SAFETY: takes nothing.
        let own = unsafe { GetCurrentProcessId() };

        let mut found = BTreeMap::new();
        for window in windows.into_iter().filter(|w| is_shown(*w)) {
            let title = title_of(window);
            let mut pid = process_of(window);
            if title.is_empty() || pid == own {
                continue;
            }
            if name_of(pid).is_some_and(|n| n.eq_ignore_ascii_case(STORE_FRAME)) {
                let Some(inner) = inner_process(window) else { continue };
                pid = inner;
            }
            // A protected program does not tell its path, but has a name.
            let program = path_of(pid).and_then(|p| describe(&p)).or_else(|| {
                name_of(pid).map(|exe| OpenProgram {
                    name: title.clone(),
                    title: String::new(),
                    game: false,
                    icon: None,
                    exe,
                })
            });
            if let Some(p) = program {
                // Windows come in front to back, so the first title is the latest.
                found.entry(p.exe.to_lowercase()).or_insert_with(|| with_title(p, title));
            }
        }
        let mut programs: Vec<_> = found.into_values().collect();
        programs.sort_by_key(|p| p.name.to_lowercase());
        programs
    }
}

pub use os::{any_key_down, describe, front_window, open_programs, program_of};

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn games_are_recognised_by_their_folder() {
        for path in [
            r"C:\Program Files (x86)\Steam\steamapps\common\Counter-Strike Global Offensive\game\bin\win64\cs2.exe",
            r"D:\Epic Games\Fortnite\FortniteGame\Binaries\Win64\FortniteClient-Win64-Shipping.exe",
            "E:/XboxGames/Halo/halo.exe",
        ] {
            assert!(is_game(path), "{path}");
        }
        for path in [
            r"C:\Program Files\Google\Chrome\Application\chrome.exe",
            r"C:\Program Files (x86)\Steam\steam.exe",
            r"C:\Program Files (x86)\Epic Games\Launcher\Portal\Binaries\Win64\EpicGamesLauncher.exe",
        ] {
            assert!(!is_game(path), "{path}");
        }
    }

    #[test]
    fn a_game_without_a_proper_name_is_called_like_its_window() {
        let named = |name: &str, game, title: &str| {
            let p = OpenProgram {
                exe: "cs2.exe".into(),
                name: name.into(),
                title: String::new(),
                game,
                icon: None,
            };
            let p = with_title(p, title.into());
            assert_eq!(p.title, title);
            p.name
        };
        assert_eq!(named("cs2", true, "Counter-Strike 2"), "Counter-Strike 2");
        assert_eq!(named("CS2", true, " Counter-Strike 2 "), "Counter-Strike 2");
        assert_eq!(named("Counter-Strike", true, "Loading"), "Counter-Strike");
        assert_eq!(named("cs2", true, " "), "cs2");
        // Elsewhere the title is often a document or a web page.
        assert_eq!(named("cs2", false, "Letter"), "cs2");
    }

    #[cfg(windows)]
    #[test]
    fn programs_have_the_name_from_their_properties() {
        let windows = std::env::var("SystemRoot").unwrap();
        let cmd = describe(&std::path::Path::new(&windows).join(r"System32\cmd.exe")).unwrap();
        assert_eq!(cmd.exe, "cmd.exe");
        assert_ne!(cmd.name, "cmd", "the description is missing");
        let icon = cmd.icon.expect("an icon");
        // Every PNG starts like this, and an empty picture would be smaller.
        assert!(icon.starts_with("data:image/png;base64,iVBORw0KGgo") && icon.len() > 500, "{}", icon.len());
        let test = describe(&std::env::current_exe().unwrap()).unwrap();
        assert!(test.exe.starts_with(&test.name), "{test:?}");
    }

    #[test]
    fn looking_never_fails() {
        let _ = (program_of(front_window()), program_of(0), any_key_down());
        for p in open_programs() {
            assert!(!p.exe.is_empty() && !p.name.is_empty(), "{p:?}");
        }
    }
}
