//! The processor kanata has to be built for.

/// As in the names of kanata's release files.
#[cfg(not(windows))]
pub fn native() -> &'static str {
    match std::env::consts::ARCH {
        "aarch64" => "arm64",
        _ => "x64",
    }
}

/// As in the names of kanata's release files. Asks Windows, because this app
/// is an x64 program even on a PC with an ARM processor.
#[cfg(windows)]
#[allow(unsafe_code)]
pub fn native() -> &'static str {
    use windows_sys::Win32::System::SystemInformation::IMAGE_FILE_MACHINE_ARM64;
    use windows_sys::Win32::System::Threading::{GetCurrentProcess, IsWow64Process2};

    let (mut process, mut machine) = (0, 0);
    // SAFETY: the pseudo handle is always valid and both pointers are to
    // live local variables.
    let ok = unsafe { IsWow64Process2(GetCurrentProcess(), &mut process, &mut machine) };
    if ok != 0 && machine == IMAGE_FILE_MACHINE_ARM64 {
        "arm64"
    } else {
        "x64"
    }
}
