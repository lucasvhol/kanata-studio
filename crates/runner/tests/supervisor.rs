//! End-to-end tests against the `fake-kanata` binary.

use std::net::TcpListener;
use std::path::PathBuf;
use std::sync::atomic::{AtomicU16, Ordering};
use std::time::Duration;

use kanata_studio_runner::{
    FailureCause, LaunchSpec, LogStream, Options, RunnerError, RunnerEvent, RunnerMode, RunnerState,
    RunnerStatus, Supervisor,
};

const CFG: &str = "(defcfg)\n(defsrc a)\n(deflayer base a)\n(deflayer nav left)\n";

/// A port of its own for every test. Below the range the system hands out by
/// itself, so no connection made meanwhile can take it.
fn free_port() -> u16 {
    static NEXT: AtomicU16 = AtomicU16::new(0);
    let start = 20_000 + u16::try_from(std::process::id() % 100).unwrap() * 100;
    loop {
        let port = start + NEXT.fetch_add(1, Ordering::Relaxed);
        if TcpListener::bind(("127.0.0.1", port)).is_ok() {
            return port;
        }
    }
}

fn fake() -> PathBuf {
    PathBuf::from(env!("CARGO_BIN_EXE_fake-kanata"))
}

struct Fixture {
    sup: Supervisor,
    dir: PathBuf,
    port: u16,
}

impl Fixture {
    fn new(name: &str, cfg: &str) -> Self {
        let dir = std::env::temp_dir().join(format!("ks-runner-{name}-{}", std::process::id()));
        std::fs::create_dir_all(&dir).unwrap();
        std::fs::write(dir.join("cfg.kbd"), cfg).unwrap();
        let options = Options {
            backoff: vec![Duration::from_millis(50); 3],
            failure_window: Duration::from_secs(60),
        };
        Self {
            sup: Supervisor::spawn(&tokio::runtime::Handle::current(), options),
            dir,
            port: free_port(),
        }
    }

    fn spec(&self, mode: RunnerMode) -> LaunchSpec {
        LaunchSpec {
            mode,
            kanata: fake(),
            cfg: self.dir.join("cfg.kbd"),
            port: self.port,
            extra_args: vec![],
        }
    }

    fn write_cfg(&self, text: &str) {
        std::fs::write(self.dir.join("cfg.kbd"), text).unwrap();
    }

    /// Wait until the state satisfies `pred`.
    async fn until(&self, what: &str, pred: impl Fn(&RunnerState) -> bool) -> RunnerState {
        let mut rx = self.sup.subscribe();
        let deadline = tokio::time::Instant::now() + Duration::from_secs(5);
        loop {
            let s = self.sup.state();
            if pred(&s) {
                return s;
            }
            tokio::select! {
                _ = rx.recv() => {}
                () = tokio::time::sleep_until(deadline) => panic!("timed out waiting for {what}: {s:#?}"),
            }
        }
    }
}

impl Drop for Fixture {
    fn drop(&mut self) {
        let _ = std::fs::remove_dir_all(&self.dir);
    }
}

/// Saving right after the start used to report that kanata is not running.
#[tokio::test(flavor = "multi_thread")]
async fn waits_for_a_starting_kanata_but_not_for_a_missing_one() {
    let f = Fixture::new("connected", CFG);
    let long = Duration::from_secs(5);
    assert!(!f.sup.connected(long).await, "not started");
    f.sup.start(f.spec(RunnerMode::ChildProcess)).await.unwrap();
    assert!(f.sup.connected(long).await);
    f.sup.reload().await.unwrap();
    f.sup.stop().await.unwrap();

    f.sup.start(f.spec(RunnerMode::External)).await.unwrap();
    let asked = std::time::Instant::now();
    assert!(!f.sup.connected(long).await);
    assert!(asked.elapsed() < Duration::from_secs(1), "nobody knows when it appears");
}

#[tokio::test(flavor = "multi_thread")]
async fn runs_connects_and_follows_layers() {
    let f = Fixture::new("layers", CFG);
    f.sup.start(f.spec(RunnerMode::ChildProcess)).await.unwrap();

    let s = f.until("tcp", |s| s.tcp_connected && !s.layer_names.is_empty()).await;
    assert!(matches!(s.status, RunnerStatus::Running { pid: Some(_) }));
    assert_eq!(s.layer_names, ["base", "nav"]);
    f.until("current layer", |s| s.active_layer.as_deref() == Some("base")).await;

    f.sup.change_layer("nav".into()).await.unwrap();
    f.until("nav", |s| s.active_layer.as_deref() == Some("nav")).await;

    // Logs are captured with ANSI colours removed.
    let logs = f.sup.logs();
    assert!(logs.iter().any(|l| l.stream == LogStream::Stdout && l.text == "[INFO] kanata v1.11.0-fake starting"), "{logs:#?}");

    f.sup.stop().await.unwrap();
    let s = f.sup.state();
    assert_eq!(s.status, RunnerStatus::Stopped { reason: None });
    assert!(!s.tcp_connected);
}

#[tokio::test(flavor = "multi_thread")]
async fn reload_reports_success_and_failure() {
    let f = Fixture::new("reload", CFG);
    f.sup.start(f.spec(RunnerMode::ChildProcess)).await.unwrap();
    f.until("tcp", |s| s.tcp_connected).await;

    f.write_cfg(&format!("{CFG}(deflayer sym 1)\n"));
    f.sup.reload().await.unwrap();
    f.until("new layer list", |s| s.layer_names.len() == 3).await;

    f.write_cfg(&format!("{CFG};; fake:bad\n"));
    let err = f.sup.reload().await.unwrap_err();
    assert!(matches!(err, RunnerError::ReloadFailed(_)), "{err:?}");

    f.sup.stop().await.unwrap();
}

/// Kanata sets up the mouse only once, so the app has to know with what.
#[tokio::test(flavor = "multi_thread")]
async fn remembers_the_config_of_the_start_and_not_of_a_reload() {
    let f = Fixture::new("started-with", CFG);
    assert_eq!(f.sup.started_with(), None);
    f.sup.start(f.spec(RunnerMode::ChildProcess)).await.unwrap();
    f.until("tcp", |s| s.tcp_connected).await;
    assert_eq!(f.sup.started_with().as_deref(), Some(CFG));

    let new = format!("{CFG}(deflayer sym 1)\n");
    f.write_cfg(&new);
    f.sup.reload().await.unwrap();
    assert_eq!(f.sup.started_with().as_deref(), Some(CFG), "reloaded");

    f.sup.start(f.spec(RunnerMode::ChildProcess)).await.unwrap();
    assert_eq!(f.sup.started_with(), Some(new), "restarted");
}

#[tokio::test(flavor = "multi_thread")]
async fn a_restart_after_a_crash_counts_as_a_start() {
    let bad = format!("{CFG};; fake:exit=1\n");
    let f = Fixture::new("crash-config", &bad);
    f.sup.start(f.spec(RunnerMode::ChildProcess)).await.unwrap();
    assert_eq!(f.sup.started_with(), Some(bad));
    f.until("crash", |s| matches!(s.status, RunnerStatus::Restarting { .. })).await;
    f.write_cfg(CFG);
    f.until("tcp", |s| s.tcp_connected).await;
    assert_eq!(f.sup.started_with().as_deref(), Some(CFG));
}

#[tokio::test(flavor = "multi_thread")]
async fn reload_works_with_older_protocol() {
    let f = Fixture::new("oldproto", &format!("{CFG};; fake:old-protocol\n"));
    f.sup.start(f.spec(RunnerMode::ChildProcess)).await.unwrap();
    f.until("tcp", |s| s.tcp_connected).await;
    tokio::time::timeout(Duration::from_secs(2), f.sup.reload())
        .await
        .expect("should not wait for the reload timeout")
        .unwrap();
    f.sup.stop().await.unwrap();
}

#[tokio::test(flavor = "multi_thread")]
async fn crash_loop_gives_up_after_backoff() {
    let f = Fixture::new("crash", &format!("{CFG};; fake:exit=3\n"));
    let mut rx = f.sup.subscribe();
    f.sup.start(f.spec(RunnerMode::ChildProcess)).await.unwrap();

    let s = f.until("failed", |s| matches!(s.status, RunnerStatus::Failed { .. })).await;
    let RunnerStatus::Failed { cause, message } = s.status else { unreachable!() };
    assert_eq!(cause, FailureCause::KeepsExiting);
    assert!(message.contains("code 3"), "{message}");
    assert!(message.contains("simulated failure"), "last output is included: {message}");

    let mut restarts = 0;
    while let Ok(ev) = rx.try_recv() {
        if let RunnerEvent::State { state: RunnerState { status: RunnerStatus::Restarting { .. }, .. } } = ev {
            restarts += 1;
        }
    }
    assert_eq!(restarts, 3);
}

#[tokio::test(flavor = "multi_thread")]
async fn clean_exit_is_not_restarted() {
    let f = Fixture::new("clean", &format!("{CFG};; fake:exit=0\n"));
    f.sup.start(f.spec(RunnerMode::ChildProcess)).await.unwrap();
    let s = f.until("stopped", |s| matches!(s.status, RunnerStatus::Stopped { reason: Some(_) })).await;
    let RunnerStatus::Stopped { reason: Some(r) } = s.status else { unreachable!() };
    assert!(r.contains("emergency exit"), "{r}");
    tokio::time::sleep(Duration::from_millis(200)).await;
    assert!(matches!(f.sup.state().status, RunnerStatus::Stopped { .. }));
}

#[tokio::test(flavor = "multi_thread")]
async fn restart_replaces_the_running_process() {
    let f = Fixture::new("replace", CFG);
    f.sup.start(f.spec(RunnerMode::ChildProcess)).await.unwrap();
    let first = f.until("tcp", |s| s.tcp_connected).await;
    // Same port again: only works if the old process is really gone.
    f.sup.start(f.spec(RunnerMode::ChildProcess)).await.unwrap();
    let second = f.until("tcp again", |s| s.tcp_connected).await;
    assert_ne!(first.status, second.status, "new pid expected");
    f.sup.stop().await.unwrap();
}

#[tokio::test(flavor = "multi_thread")]
async fn external_mode_attaches_and_notices_loss() {
    let f = Fixture::new("external", CFG);
    let mut kanata = tokio::process::Command::new(fake())
        .args(f.spec(RunnerMode::External).args())
        .kill_on_drop(true)
        .spawn()
        .unwrap();

    f.sup.start(f.spec(RunnerMode::External)).await.unwrap();
    let s = f.until("attached", |s| s.tcp_connected).await;
    assert_eq!(s.status, RunnerStatus::Running { pid: None });

    kanata.kill().await.unwrap();
    f.until("waiting again", |s| !s.tcp_connected && s.status == RunnerStatus::Starting).await;

    f.sup.stop().await.unwrap();
    assert_eq!(f.sup.state().status, RunnerStatus::Stopped { reason: None });
}

#[tokio::test(flavor = "multi_thread")]
async fn missing_binary_fails_cleanly() {
    let f = Fixture::new("missing", CFG);
    let mut spec = f.spec(RunnerMode::ChildProcess);
    spec.kanata = "/definitely/not/kanata".into();
    let err = f.sup.start(spec).await.unwrap_err();
    assert!(matches!(err, RunnerError::Spawn(_)));
    assert!(matches!(
        f.sup.state().status,
        RunnerStatus::Failed { cause: FailureCause::CannotStart, .. }
    ));
}

#[tokio::test(flavor = "multi_thread")]
async fn version_detection() {
    assert_eq!(kanata_studio_runner::kanata_version(&fake()).await.unwrap(), "1.11.0-fake");
    assert_eq!(kanata_studio_runner::find_kanata(Some(&fake())), Some(fake()));
    assert_eq!(kanata_studio_runner::find_kanata(Some("/nope".as_ref())), None);
}

#[tokio::test(flavor = "multi_thread")]
async fn busy_port_is_reported_instead_of_starting_a_second_kanata() {
    let f = Fixture::new("busy", CFG);
    let _held = TcpListener::bind(("127.0.0.1", f.port)).unwrap();
    let err = f.sup.start(f.spec(RunnerMode::ChildProcess)).await.unwrap_err();
    assert_eq!(err, RunnerError::PortInUse(f.port));
    assert!(matches!(
        f.sup.state().status,
        RunnerStatus::Failed { cause: FailureCause::PortInUse, .. }
    ));
}

/// The child must die with its parent even when the parent is killed hard.
#[cfg(target_os = "linux")]
#[test]
fn child_dies_with_a_crashed_parent() {
    // Re-run this test binary as a "parent" that starts kanata and then aborts.
    if std::env::var_os("KS_ORPHAN_PARENT").is_some() {
        let rt = tokio::runtime::Runtime::new().unwrap();
        rt.block_on(async {
            let f = Fixture::new("orphan-parent", CFG);
            f.sup.start(f.spec(RunnerMode::ChildProcess)).await.unwrap();
            let s = f.until("running", |s| s.tcp_connected).await;
            if let RunnerStatus::Running { pid: Some(pid) } = s.status {
                println!("KANATA_PID={pid}");
            }
            std::process::abort(); // no destructors, no kill_on_drop
        });
    }

    let out = std::process::Command::new(std::env::current_exe().unwrap())
        .args(["--exact", "child_dies_with_a_crashed_parent", "--nocapture"])
        .env("KS_ORPHAN_PARENT", "1")
        .output()
        .unwrap();
    let stdout = String::from_utf8_lossy(&out.stdout);
    let pid: u32 = stdout
        .lines()
        .find_map(|l| l.strip_prefix("KANATA_PID="))
        .unwrap_or_else(|| panic!("no pid in output: {stdout}"))
        .parse()
        .unwrap();

    let proc_dir = PathBuf::from(format!("/proc/{pid}"));
    for _ in 0..50 {
        if !proc_dir.exists() {
            return;
        }
        std::thread::sleep(Duration::from_millis(50));
    }
    let _ = std::process::Command::new("kill").arg(pid.to_string()).status();
    panic!("kanata (pid {pid}) survived its crashed parent");
}
