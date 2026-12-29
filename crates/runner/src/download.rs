//! Gets kanata from its releases on GitHub.

use std::io::{Cursor, Read as _};
use std::path::{Path, PathBuf};
use std::time::Duration;

use serde::Deserialize;
use sha2::{Digest as _, Sha256};

use crate::{arch, kanata_version};

/// Far above the real size (under 10 MB), so a wrong answer cannot fill the memory.
const MAX_SIZE: u64 = 100 * 1024 * 1024;

#[derive(Debug, thiserror::Error)]
pub enum DownloadError {
    #[error("{0}")]
    Network(String),
    #[error("the newest kanata release has no file called {0}")]
    NoFile(String),
    #[error("the downloaded file is damaged")]
    Damaged,
    #[error("{0}")]
    Save(#[from] std::io::Error),
}

impl From<reqwest::Error> for DownloadError {
    fn from(e: reqwest::Error) -> Self {
        Self::Network(root_cause(&e))
    }
}

/// The innermost message, because the outer one of a failed request only names
/// the address and not what is wrong.
#[must_use]
pub fn root_cause(e: &dyn std::error::Error) -> String {
    let mut cause = e;
    while let Some(inner) = cause.source() {
        cause = inner;
    }
    cause.to_string()
}

/// Where releases come from. Tests use their own server.
#[derive(Debug, Clone)]
pub struct Source {
    /// Describes the newest release.
    pub latest: String,
    /// Files are at `{files}/{tag}/{name}`.
    pub files: String,
}

impl Default for Source {
    fn default() -> Self {
        Self {
            latest: "https://api.github.com/repos/jtroo/kanata/releases/latest".into(),
            files: "https://github.com/jtroo/kanata/releases/download".into(),
        }
    }
}

#[derive(Deserialize)]
struct ReleaseInfo {
    tag_name: String,
    assets: Vec<Asset>,
}

#[derive(Deserialize)]
struct Asset {
    name: String,
    /// `sha256:<hex>`
    digest: Option<String>,
}

/// The archive for this computer and the plain program inside it: no tray icon
/// of its own, no extra driver, and it cannot run commands.
fn file_names(os: &str, arch: &str) -> (String, String) {
    match os {
        "windows" => (
            format!("windows-binaries-{arch}.zip"),
            format!("kanata_windows_tty_winIOv2_{arch}.exe"),
        ),
        _ => (format!("{os}-binaries-{arch}.zip"), format!("kanata_{os}_{arch}")),
    }
}

/// The newest release, ready to be downloaded.
#[derive(Debug)]
pub struct Release {
    client: reqwest::Client,
    url: String,
    sha256: String,
    /// Name of the program inside the archive.
    program: String,
    version: String,
}

impl Release {
    /// Ask which release is the newest.
    pub async fn latest(source: &Source) -> Result<Self, DownloadError> {
        let client = reqwest::Client::builder()
            .user_agent("kanata-studio")
            .https_only(source.latest.starts_with("https:"))
            .connect_timeout(Duration::from_secs(15))
            .read_timeout(Duration::from_secs(30))
            .build()?;
        let text = client.get(&source.latest).send().await?.error_for_status()?.text().await?;
        let info: ReleaseInfo =
            serde_json::from_str(&text).map_err(|e| DownloadError::Network(e.to_string()))?;

        let (archive, program) = file_names(std::env::consts::OS, arch::native());
        // The tag becomes part of a file name and an address.
        let plain = |c: char| c.is_ascii_alphanumeric() || matches!(c, '.' | '-');
        let version = info.tag_name.trim_start_matches('v').to_owned();
        if version.is_empty() || !version.chars().all(plain) {
            return Err(DownloadError::Network(format!("unexpected version {:?}", info.tag_name)));
        }
        let sha256 = info
            .assets
            .iter()
            .find(|a| a.name == archive)
            .and_then(|a| a.digest.as_deref()?.strip_prefix("sha256:"))
            .ok_or_else(|| DownloadError::NoFile(archive.clone()))?
            .to_ascii_lowercase();
        Ok(Self {
            client,
            url: format!("{}/{}/{archive}", source.files, info.tag_name),
            sha256,
            program,
            version,
        })
    }

    /// For example `1.13.0`.
    #[must_use]
    pub fn version(&self) -> &str {
        &self.version
    }

    /// Download into `folder` and return the program's path. `progress` gets
    /// whole percents.
    ///
    /// Every version has its own file name, because Windows does not allow
    /// replacing a program that is running.
    pub async fn save(self, folder: &Path, progress: impl FnMut(u8)) -> Result<PathBuf, DownloadError> {
        let target = folder.join(format!("kanata-v{}{}", self.version, std::env::consts::EXE_SUFFIX));
        if target.is_file() && kanata_version(&target).await.as_deref() == Ok(&self.version) {
            return Ok(target);
        }
        // Before the download, so a folder that cannot be used is known at once.
        std::fs::create_dir_all(folder)?;

        let archive = self.fetch(progress).await?;
        if hex(&Sha256::digest(&archive)) != self.sha256 {
            return Err(DownloadError::Damaged);
        }
        let program = unpack(&archive, &self.program)?;

        let part = target.with_extension("part");
        let saved = write_program(&part, &program).and_then(|()| std::fs::rename(&part, &target));
        if saved.is_err() {
            let _ = std::fs::remove_file(&part);
        }
        saved?;
        Ok(target)
    }

    async fn fetch(&self, mut progress: impl FnMut(u8)) -> Result<Vec<u8>, DownloadError> {
        let mut answer = self.client.get(&self.url).send().await?.error_for_status()?;
        let total = answer.content_length().unwrap_or(0);
        let mut data = Vec::new();
        let mut shown = 0;
        while let Some(chunk) = answer.chunk().await? {
            data.extend_from_slice(&chunk);
            let done = data.len() as u64;
            if done > MAX_SIZE {
                return Err(DownloadError::Damaged);
            }
            let percent = (done * 100).checked_div(total).unwrap_or(0).min(100);
            let percent = u8::try_from(percent).unwrap_or(100);
            if percent != shown {
                shown = percent;
                progress(percent);
            }
        }
        Ok(data)
    }
}

fn hex(bytes: &[u8]) -> String {
    use std::fmt::Write as _;
    bytes.iter().fold(String::new(), |mut s, b| {
        let _ = write!(s, "{b:02x}");
        s
    })
}

/// Reads one file from a zip archive. Nothing else in it is touched.
pub fn unpack(archive: &[u8], name: &str) -> Result<Vec<u8>, DownloadError> {
    let mut zip = zip::ZipArchive::new(Cursor::new(archive)).map_err(|_| DownloadError::Damaged)?;
    let file = zip.by_name(name).map_err(|_| DownloadError::NoFile(name.to_owned()))?;
    let mut out = Vec::new();
    file.take(MAX_SIZE).read_to_end(&mut out).map_err(|_| DownloadError::Damaged)?;
    Ok(out)
}

fn write_program(path: &Path, bytes: &[u8]) -> std::io::Result<()> {
    std::fs::write(path, bytes)?;
    #[cfg(unix)]
    {
        use std::os::unix::fs::PermissionsExt as _;
        std::fs::set_permissions(path, std::fs::Permissions::from_mode(0o755))?;
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use std::io::Write as _;

    use tokio::io::{AsyncReadExt as _, AsyncWriteExt as _};

    use super::*;

    fn archive_with(name: &str, content: &[u8]) -> Vec<u8> {
        let mut zip = zip::ZipWriter::new(Cursor::new(Vec::new()));
        for (n, c) in [("other.txt", b"no".as_slice()), (name, content)] {
            zip.start_file(n, zip::write::SimpleFileOptions::default()).unwrap();
            zip.write_all(c).unwrap();
        }
        zip.finish().unwrap().into_inner()
    }

    /// Serves one release until the test ends.
    async fn serve(tag: &str, digest: String, archive: Vec<u8>) -> Source {
        let (name, _) = file_names(std::env::consts::OS, arch::native());
        let info = format!(r#"{{"tag_name":"{tag}","assets":[{{"name":"{name}","digest":"sha256:{digest}"}}]}}"#);
        let file = format!("/files/{tag}/{name}");
        let listener = tokio::net::TcpListener::bind("127.0.0.1:0").await.unwrap();
        let base = format!("http://{}", listener.local_addr().unwrap());
        tokio::spawn(async move {
            while let Ok((mut s, _)) = listener.accept().await {
                let mut request = vec![0; 4096];
                let n = s.read(&mut request).await.unwrap();
                let path = String::from_utf8_lossy(&request[..n]).split(' ').nth(1).unwrap().to_owned();
                let (status, body) = match path.as_str() {
                    "/latest" => ("200 OK", info.as_bytes()),
                    p if p == file => ("200 OK", archive.as_slice()),
                    _ => ("404 Not Found", b"".as_slice()),
                };
                let head = format!("HTTP/1.1 {status}\r\ncontent-length: {}\r\nconnection: close\r\n\r\n", body.len());
                s.write_all(head.as_bytes()).await.unwrap();
                s.write_all(body).await.unwrap();
            }
        });
        Source { latest: format!("{base}/latest"), files: format!("{base}/files") }
    }

    struct TempDir(PathBuf);

    impl TempDir {
        fn new(name: &str) -> Self {
            let d = std::env::temp_dir().join(format!("ks-download-{name}-{}", std::process::id()));
            let _ = std::fs::remove_dir_all(&d);
            Self(d)
        }
    }

    impl Drop for TempDir {
        fn drop(&mut self) {
            let _ = std::fs::remove_dir_all(&self.0);
        }
    }

    #[tokio::test]
    async fn saves_only_the_plain_program() {
        let (_, program) = file_names(std::env::consts::OS, arch::native());
        let content = vec![7; 200_000];
        let archive = archive_with(&program, &content);
        let source = serve("v9.8.7", hex(&Sha256::digest(&archive)), archive).await;
        let dir = TempDir::new("ok");
        let folder = dir.0.join("new folder");

        let release = Release::latest(&source).await.unwrap();
        assert_eq!(release.version(), "9.8.7");
        let mut seen = Vec::new();
        let path = release.save(&folder, |p| seen.push(p)).await.unwrap();

        assert_eq!(path, folder.join(format!("kanata-v9.8.7{}", std::env::consts::EXE_SUFFIX)));
        assert_eq!(std::fs::read(&path).unwrap(), content);
        assert_eq!(std::fs::read_dir(&folder).unwrap().count(), 1);
        assert_eq!(seen.last(), Some(&100));
        assert!(seen.is_sorted());
    }

    #[tokio::test]
    async fn a_damaged_download_is_not_saved() {
        let archive = archive_with("x", b"x");
        let source = serve("v1.0.0", "0".repeat(64), archive).await;
        let dir = TempDir::new("damaged");
        let e = Release::latest(&source).await.unwrap().save(&dir.0, |_| {}).await.unwrap_err();
        assert!(matches!(e, DownloadError::Damaged), "{e:?}");
        assert_eq!(std::fs::read_dir(&dir.0).unwrap().count(), 0);
    }

    #[tokio::test]
    async fn a_release_without_our_program_is_explained() {
        let archive = archive_with("something-else", b"x");
        let source = serve("v1.0.0", hex(&Sha256::digest(&archive)), archive).await;
        let dir = TempDir::new("renamed");
        let e = Release::latest(&source).await.unwrap().save(&dir.0, |_| {}).await.unwrap_err();
        assert!(matches!(e, DownloadError::NoFile(_)), "{e:?}");
    }

    #[tokio::test]
    async fn a_strange_version_never_reaches_a_path() {
        for tag in ["../../evil", "v", "v1/2", "v1 2"] {
            let source = serve(tag, "0".repeat(64), Vec::new()).await;
            assert!(Release::latest(&source).await.is_err(), "{tag}");
        }
    }

    #[tokio::test]
    async fn no_connection_is_an_error() {
        let source = Source { latest: "http://127.0.0.1:1/latest".into(), files: String::new() };
        assert!(matches!(Release::latest(&source).await, Err(DownloadError::Network(_))));
    }

    #[test]
    fn names_match_kanatas_releases() {
        let names = |os, arch| {
            let (a, p) = file_names(os, arch);
            format!("{a} {p}")
        };
        assert_eq!(names("windows", "x64"), "windows-binaries-x64.zip kanata_windows_tty_winIOv2_x64.exe");
        assert_eq!(names("windows", "arm64"), "windows-binaries-arm64.zip kanata_windows_tty_winIOv2_arm64.exe");
        assert_eq!(names("macos", "arm64"), "macos-binaries-arm64.zip kanata_macos_arm64");
        assert_eq!(names("linux", "x64"), "linux-binaries-x64.zip kanata_linux_x64");
    }
}
