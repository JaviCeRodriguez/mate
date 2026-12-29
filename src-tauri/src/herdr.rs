//! Opt-in herdr-core terminal transport. The pinned 0.1.23 protocol is used
//! through `hc connect`; Codex structured chat remains on app-server.

use crate::{
    provider::Control,
    runtime::{
        parse_reply, supports_generation_one, EventTracker, FrameBuffer, RuntimeTerminalState,
    },
};
use serde_json::{json, Value};
use sha2::{Digest, Sha256};
use std::{
    collections::VecDeque,
    fs::{self, File},
    io::{Read, Write},
    path::{Path, PathBuf},
    process::{Child, ChildStdin, Command, Stdio},
    sync::{
        atomic::{AtomicBool, Ordering},
        mpsc::{self, Receiver, RecvTimeoutError},
    },
    thread,
    time::{Duration, Instant},
};

const VERSION: &str = "hc 0.1.23";
const MAX_LINE: usize = 1024 * 1024;
const INITIAL_STREAM_CREDIT: usize = 256 * 1024;
const MAX_INPUT_QUEUE: usize = 512 * 1024;
const MAX_QUEUED_EVENTS: usize = 1024 * 1024;
#[cfg(windows)]
const PINNED_BINARY_SHA256: &str =
    "8694237ae5e205e4c625aa1dbb8d3eb232f4d14e8b718ef7015f276c53d0a50a";
#[cfg(all(target_os = "linux", target_arch = "x86_64"))]
const PINNED_BINARY_SHA256: &str =
    "10efdba04b80f46be9c13a68fc28f9293084456f778f60c49f1ed0e4e6eedbee";
#[cfg(all(target_os = "macos", target_arch = "aarch64"))]
const PINNED_BINARY_SHA256: &str =
    "afd6f11c0ba7cc84ed69b5dd4eced3d997d72e8db2ed527b8bacc1fa5064f66d";
#[cfg(all(target_os = "macos", target_arch = "x86_64"))]
const PINNED_BINARY_SHA256: &str =
    "0827660faee1324331b96013bdf6f9aed57b5e802fd9d344ab5933c9230c0f2a";

#[derive(Clone)]
pub struct Config {
    pub binary: PathBuf,
    pub state_home: PathBuf,
    pub config_home: PathBuf,
    pub session: String,
}

#[cfg(unix)]
fn isolated_runtime_dir(config: &Config) -> Result<PathBuf, String> {
    use std::os::unix::fs::{DirBuilderExt, PermissionsExt};

    let mut hash = Sha256::new();
    hash.update(config.state_home.to_string_lossy().as_bytes());
    hash.update(config.session.as_bytes());
    let suffix = hash.finalize()[..12]
        .iter()
        .map(|b| format!("{b:02x}"))
        .collect::<String>();
    let dir = PathBuf::from("/tmp").join(format!("mate-hc-{suffix}"));
    match fs::DirBuilder::new().mode(0o700).create(&dir) {
        Ok(()) => {}
        Err(error) if error.kind() == std::io::ErrorKind::AlreadyExists => {}
        Err(_) => return Err("Could not create hc runtime directory".into()),
    }
    let metadata = fs::symlink_metadata(&dir).map_err(|_| "hc runtime directory unavailable")?;
    if !metadata.file_type().is_dir() || metadata.permissions().mode() & 0o777 != 0o700 {
        return Err("hc runtime directory is not private".into());
    }
    Ok(dir)
}

fn core_command(config: &Config) -> Result<Command, String> {
    let mut command = Command::new(&config.binary);
    command
        .env("HC_SESSION", &config.session)
        .env("XDG_STATE_HOME", &config.state_home)
        .env("XDG_CONFIG_HOME", &config.config_home)
        .env("HERDR_TELEMETRY", "0")
        .env("DO_NOT_TRACK", "1");
    #[cfg(unix)]
    command.env("XDG_RUNTIME_DIR", isolated_runtime_dir(config)?);
    Ok(command)
}

fn prepare_private_dir(path: &Path) -> Result<(), String> {
    fs::create_dir_all(path).map_err(|_| "Could not create hc directory")?;
    let metadata = fs::symlink_metadata(path).map_err(|_| "hc directory unavailable")?;
    if !metadata.file_type().is_dir() {
        return Err("hc directory must not be a link".into());
    }
    #[cfg(unix)]
    {
        use std::os::unix::fs::PermissionsExt;
        fs::set_permissions(path, fs::Permissions::from_mode(0o700))
            .map_err(|_| "Could not secure hc directory")?;
        if fs::metadata(path)
            .map_err(|_| "hc directory unavailable")?
            .permissions()
            .mode()
            & 0o777
            != 0o700
        {
            return Err("hc directory is not private".into());
        }
    }
    Ok(())
}

/// The preview is enabled only by an explicit path and expected executable
/// digest, checked against the pinned digest for each supported target.
pub fn selected_binary() -> Result<Option<PathBuf>, String> {
    let Some(path) = std::env::var_os("MATE_HC_BINARY") else {
        return Ok(None);
    };
    let expected = std::env::var("MATE_HC_SHA256")
        .map_err(|_| "Set MATE_HC_SHA256 for the opt-in herdr-core binary")?;
    if expected.len() != 64 || !expected.bytes().all(|b| b.is_ascii_hexdigit()) {
        return Err("Invalid herdr-core SHA-256".into());
    }
    let path = PathBuf::from(path);
    let mut file = File::open(&path).map_err(|_| "herdr-core binary unavailable")?;
    let mut hasher = Sha256::new();
    let mut bytes = [0u8; 8192];
    loop {
        let read = file
            .read(&mut bytes)
            .map_err(|_| "Could not hash herdr-core binary")?;
        if read == 0 {
            break;
        }
        hasher.update(&bytes[..read]);
    }
    let actual = hasher
        .finalize()
        .iter()
        .map(|b| format!("{b:02x}"))
        .collect::<String>();
    if actual != expected.to_ascii_lowercase() {
        return Err("herdr-core binary hash mismatch".into());
    }
    #[cfg(not(any(
        windows,
        all(target_os = "linux", target_arch = "x86_64"),
        all(target_os = "macos", target_arch = "aarch64"),
        all(target_os = "macos", target_arch = "x86_64")
    )))]
    return Err("No pinned herdr-core binary for this platform".into());
    #[cfg(any(
        windows,
        all(target_os = "linux", target_arch = "x86_64"),
        all(target_os = "macos", target_arch = "aarch64"),
        all(target_os = "macos", target_arch = "x86_64")
    ))]
    if actual != PINNED_BINARY_SHA256 {
        return Err("herdr-core binary differs from pinned 0.1.23 build".into());
    }
    let output = Command::new(&path)
        .arg("--version")
        .output()
        .map_err(|_| "Could not read herdr-core version")?;
    if !output.status.success() || String::from_utf8_lossy(&output.stdout).trim() != VERSION {
        return Err("Unsupported herdr-core version; expected 0.1.23".into());
    }
    Ok(Some(path))
}

struct Wire {
    child: Child,
    input: ChildStdin,
    chunks: Receiver<Vec<u8>>,
    plain: Vec<u8>,
    frames: FrameBuffer,
    event_channel: Option<u32>,
    events: VecDeque<(u32, u8, Vec<u8>)>,
    event_bytes: usize,
}

struct InputWindow {
    credit: usize,
    queued_bytes: usize,
    queued: VecDeque<Vec<u8>>,
}

impl InputWindow {
    fn new() -> Self {
        Self {
            credit: INITIAL_STREAM_CREDIT,
            queued_bytes: 0,
            queued: VecDeque::new(),
        }
    }

    fn enqueue(&mut self, data: Vec<u8>) -> Result<(), String> {
        if self.queued_bytes.saturating_add(data.len()) > MAX_INPUT_QUEUE {
            return Err("hc terminal input backlog exceeded limit".into());
        }
        self.queued_bytes += data.len();
        self.queued.push_back(data);
        Ok(())
    }

    fn grant(&mut self, amount: u32) {
        self.credit = self
            .credit
            .saturating_add(amount as usize)
            .min(MAX_INPUT_QUEUE);
    }

    fn ready(&mut self) -> Option<Vec<u8>> {
        let size = self.queued.front()?.len();
        if size > self.credit {
            return None;
        }
        self.credit -= size;
        self.queued_bytes -= size;
        self.queued.pop_front()
    }
}

impl Wire {
    fn connect(config: &Config) -> Result<Self, String> {
        prepare_private_dir(&config.state_home)?;
        prepare_private_dir(&config.config_home)?;
        let mut child = core_command(config)?
            .arg("connect")
            .stdin(Stdio::piped())
            .stdout(Stdio::piped())
            .stderr(if cfg!(test) {
                Stdio::inherit()
            } else {
                Stdio::null()
            })
            .spawn()
            .map_err(|_| "Could not start hc connect")?;
        let input = child.stdin.take().ok_or("hc stdin unavailable")?;
        let mut output = child.stdout.take().ok_or("hc stdout unavailable")?;
        let (sender, chunks) = mpsc::sync_channel(32);
        thread::spawn(move || {
            let mut buf = [0u8; 8192];
            while let Ok(size) = output.read(&mut buf) {
                if size == 0 || sender.send(buf[..size].to_vec()).is_err() {
                    break;
                }
            }
        });
        Ok(Self {
            child,
            input,
            chunks,
            plain: Vec::new(),
            frames: FrameBuffer::default(),
            event_channel: None,
            events: VecDeque::new(),
            event_bytes: 0,
        })
    }

    fn chunk(&self, deadline: Instant, cancel: &AtomicBool) -> Result<Option<Vec<u8>>, String> {
        if cancel.load(Ordering::Acquire) {
            return Err("Terminal cancelled".into());
        }
        if Instant::now() >= deadline {
            return Err("hc response timed out".into());
        }
        match self.chunks.recv_timeout(Duration::from_millis(40)) {
            Ok(bytes) => Ok(Some(bytes)),
            Err(RecvTimeoutError::Timeout) => Ok(None),
            Err(RecvTimeoutError::Disconnected) => Err("hc connection closed".into()),
        }
    }

    fn plain_call(
        &mut self,
        id: u64,
        method: &str,
        params: Value,
        cancel: &AtomicBool,
    ) -> Result<Value, String> {
        let request = json!({"jsonrpc":"2.0","id":id,"method":method,"params":params});
        self.input
            .write_all(request.to_string().as_bytes())
            .and_then(|_| self.input.write_all(b"\n"))
            .and_then(|_| self.input.flush())
            .map_err(|_| "Could not send hc hello")?;
        let deadline = Instant::now() + Duration::from_secs(10);
        loop {
            if let Some(end) = self.plain.iter().position(|b| *b == b'\n') {
                let line = self.plain.drain(..=end).collect::<Vec<_>>();
                let result =
                    parse_reply(&line, id).map_err(|e| format!("Invalid hc hello: {e:?}"))?;
                let remainder = std::mem::take(&mut self.plain);
                self.frames
                    .push(&remainder)
                    .map_err(|_| "Invalid hc frame after hello")?;
                return Ok(result);
            }
            if self.plain.len() > MAX_LINE {
                return Err("hc hello too large".into());
            }
            if let Some(bytes) = self.chunk(deadline, cancel)? {
                self.plain.extend_from_slice(&bytes);
            }
        }
    }

    fn frame(&mut self, channel: u32, kind: u8, payload: &[u8]) -> Result<(), String> {
        let length = u32::try_from(payload.len()).map_err(|_| "hc frame too large")?;
        self.input
            .write_all(&channel.to_le_bytes())
            .and_then(|_| self.input.write_all(&[kind]))
            .and_then(|_| self.input.write_all(&length.to_le_bytes()))
            .and_then(|_| self.input.write_all(payload))
            .and_then(|_| self.input.flush())
            .map_err(|_| "Could not send hc frame".into())
    }

    fn next_frame(
        &mut self,
        deadline: Instant,
        cancel: &AtomicBool,
    ) -> Result<Option<(u32, u8, Vec<u8>)>, String> {
        if let Some(event) = self.events.pop_front() {
            self.event_bytes -= event.2.len();
            return Ok(Some(event));
        }
        self.next_raw_frame(deadline, cancel)
    }

    fn next_raw_frame(
        &mut self,
        deadline: Instant,
        cancel: &AtomicBool,
    ) -> Result<Option<(u32, u8, Vec<u8>)>, String> {
        if let Some(frame) = self.frames.next().map_err(|_| "Invalid hc frame")? {
            return Ok(Some(frame));
        }
        if let Some(bytes) = self.chunk(deadline, cancel)? {
            self.frames.push(&bytes).map_err(|_| "Invalid hc frame")?;
        }
        self.frames.next().map_err(|_| "Invalid hc frame".into())
    }

    fn framed_call(
        &mut self,
        id: u64,
        method: &str,
        params: Value,
        cancel: &AtomicBool,
    ) -> Result<Value, String> {
        let request = json!({"jsonrpc":"2.0","id":id,"method":method,"params":params});
        self.frame(0, 0, request.to_string().as_bytes())?;
        let deadline = Instant::now() + Duration::from_secs(10);
        loop {
            if let Some((channel, kind, payload)) = self.next_raw_frame(deadline, cancel)? {
                if channel != 0 || kind != 0 {
                    if self.event_channel == Some(channel) && kind == 0 {
                        self.event_bytes = self.event_bytes.saturating_add(payload.len());
                        if self.event_bytes > MAX_QUEUED_EVENTS {
                            return Err("hc event backlog exceeded limit".into());
                        }
                        self.events.push_back((channel, kind, payload));
                        continue;
                    }
                    return Err("Unexpected hc stream frame during request".into());
                }
                let message: Value =
                    serde_json::from_slice(&payload).map_err(|_| "Invalid hc JSON-RPC response")?;
                if message.get("method").is_some() {
                    // Notifications do not grant permissions or alter request identity.
                    continue;
                }
                return parse_reply(&payload, id).map_err(|e| format!("hc request failed: {e:?}"));
            }
        }
    }
}

impl Drop for Wire {
    fn drop(&mut self) {
        let _ = self.child.kill();
        let _ = self.child.wait();
    }
}

struct EventObserver {
    wire: Wire,
    channel: u32,
    tracker: EventTracker,
}

impl EventObserver {
    fn connect(config: &Config, label: &str, cancel: &AtomicBool) -> Result<(Self, Value), String> {
        let mut wire = Wire::connect(config)?;
        let hello = wire.plain_call(1, "hello", json!({"generation":1,"framed":true}), cancel)?;
        check_hello(&hello)?;
        let snapshot = wire.framed_call(
            2,
            "events.subscribe",
            json!({"labels":{"mate_workspace":label}}),
            cancel,
        )?;
        let channel = snapshot["channel"]
            .as_u64()
            .and_then(|n| u32::try_from(n).ok())
            .filter(|n| *n != 0)
            .ok_or("hc event subscription omitted channel")?;
        let tracker =
            EventTracker::from_snapshot(&snapshot).map_err(|_| "Invalid hc event snapshot")?;
        Ok((
            Self {
                wire,
                channel,
                tracker,
            },
            snapshot,
        ))
    }

    fn terminal_state(&self, address: &str) -> Option<RuntimeTerminalState> {
        self.tracker.terminal_state(address)
    }

    fn poll(&mut self, cancel: &AtomicBool) -> Result<bool, String> {
        let Some((channel, kind, payload)) = self
            .wire
            .next_frame(Instant::now() + Duration::from_millis(5), cancel)?
        else {
            return Ok(false);
        };
        if channel != self.channel || kind != 0 {
            return Err("Unexpected hc event frame".into());
        }
        self.tracker
            .push(&payload)
            .map_err(|_| "Invalid hc event notification")?;
        self.wire
            .frame(channel, 1, &(payload.len() as u32).to_le_bytes())?;
        Ok(true)
    }
}

fn check_hello(result: &Value) -> Result<(), String> {
    let methods = result["methods"]
        .as_array()
        .ok_or("hc hello omitted methods")?;
    for required in [
        "terminal.run",
        "terminal.list",
        "terminal.attach",
        "terminal.kill",
        "events.subscribe",
    ] {
        if !methods.iter().any(|m| m.as_str() == Some(required)) {
            return Err(format!("hc lacks {required}"));
        }
    }
    if !supports_generation_one(result)
        || result["framed"] != true
        || result["version"].as_str() != Some("0.1.23")
        || !result["features"].is_array()
    {
        return Err("Incompatible hc hello".into());
    }
    Ok(())
}

pub fn preflight(config: &Config, cancel: &AtomicBool) -> Result<(), String> {
    let mut wire = Wire::connect(config)?;
    let hello = wire.plain_call(1, "hello", json!({"generation":1,"framed":true}), cancel)?;
    check_hello(&hello)?;
    let list = wire.framed_call(2, "terminal.list", json!({}), cancel)?;
    if !list["terminals"].is_array() {
        return Err("hc terminal list unavailable".into());
    }
    Ok(())
}

fn workspace_label(root: &Path) -> String {
    let mut hash = Sha256::new();
    hash.update(root.to_string_lossy().as_bytes());
    hash.finalize()
        .iter()
        .take(12)
        .map(|b| format!("{b:02x}"))
        .collect()
}

fn runtime_state_text(state: Option<RuntimeTerminalState>) -> &'static str {
    match state {
        Some(RuntimeTerminalState::Live) => "herdr-core terminal live",
        Some(RuntimeTerminalState::Lost) => "herdr-core terminal process lost",
        Some(RuntimeTerminalState::Finished) => "herdr-core terminal finished",
        None => "herdr-core terminal state unknown",
    }
}

fn matching_live_terminal<'a>(
    list: &'a Value,
    root: &Path,
    program: &Path,
) -> Result<Option<&'a Value>, String> {
    let terminals = list["terminals"]
        .as_array()
        .ok_or("hc terminal list missing")?;
    let live = terminals
        .iter()
        .filter(|t| t["state"] == "live")
        .collect::<Vec<_>>();
    if live.len() > 1 {
        return Err("Multiple Mate terminals found for this workspace".into());
    }
    let Some(terminal) = live.first() else {
        return Ok(None);
    };
    let cwd = terminal["cwd"].as_str().ok_or("hc terminal cwd missing")?;
    let executable = terminal["argv"][0]
        .as_str()
        .ok_or("hc terminal argv missing")?;
    let selected_root = root
        .canonicalize()
        .map_err(|_| "Selected workspace unavailable")?;
    let reported_root = Path::new(cwd)
        .canonicalize()
        .map_err(|_| "hc terminal cwd unavailable")?;
    let selected_program = program
        .canonicalize()
        .map_err(|_| "Selected CLI unavailable")?;
    let reported_program = Path::new(executable)
        .canonicalize()
        .map_err(|_| "hc terminal CLI unavailable")?;
    if reported_root != selected_root
        || reported_program != selected_program
        || terminal["keep"] != false
        || terminal["labels"]["mate_workspace"].as_str() != Some(workspace_label(root).as_str())
    {
        return Err("hc terminal does not match this workspace or CLI".into());
    }
    Ok(Some(terminal))
}

fn kill_terminal(config: &Config, address: &str) -> Result<(), String> {
    let mut child = core_command(config)?
        .args(["kill", "--json", address])
        .stdout(Stdio::null())
        .stderr(Stdio::null())
        .spawn()
        .map_err(|_| "Could not request hc terminal stop")?;
    let deadline = Instant::now() + Duration::from_secs(5);
    loop {
        if let Some(status) = child.try_wait().map_err(|_| "hc stop status unavailable")? {
            return if status.success() {
                Ok(())
            } else {
                Err("hc terminal stop failed".into())
            };
        }
        if Instant::now() >= deadline {
            let _ = child.kill();
            let _ = child.wait();
            return Err("hc terminal stop timed out".into());
        }
        thread::sleep(Duration::from_millis(20));
    }
}

pub fn run_program<F: FnMut(&str, Vec<u8>, &str)>(
    config: &Config,
    root: &Path,
    program: &Path,
    args: &[&str],
    cancel: &AtomicBool,
    control: Receiver<Control>,
    mut emit: F,
) -> Result<(), String> {
    let mut wire = Wire::connect(config)?;
    let hello = wire.plain_call(1, "hello", json!({"generation":1,"framed":true}), cancel)?;
    check_hello(&hello)?;
    let label = workspace_label(root);
    let name = format!("mate-{label}");
    let (observer, list) = EventObserver::connect(config, &label, cancel)?;
    let existing = matching_live_terminal(&list, root, program)?;
    let reused = existing.is_some();
    let run = if let Some(existing) = existing {
        existing.clone()
    } else {
        let mut argv = vec![program.to_string_lossy().into_owned()];
        argv.extend(args.iter().map(|s| s.to_string()));
        let started = wire.framed_call(
            3,
            "terminal.run",
            json!({"argv":argv,"cwd":root,"name":name,"keep":false,"wait":false,"no_parent":true,"no_notify":true,"size":{"rows":25,"cols":100},"labels":{"mate_workspace":label}}),
            cancel,
        );
        match started {
            Ok(value) => value,
            Err(error) => {
                // The reply may have been lost after core accepted the run.
                // Never kill by a reused name: another Mate window may own it.
                // The next explicit Start can reconcile the workspace label.
                return Err(error);
            }
        }
    };
    let address = match run["address"].as_str() {
        Some(address) => address.to_string(),
        None => {
            return Err("hc omitted terminal address".into());
        }
    };
    let mut detached = false;
    let mut observer = Some(observer);
    let outcome = (|| -> Result<(), String> {
        let attached = wire.framed_call(
            4,
            "terminal.attach",
            json!({"terminal":address,"rows":25,"cols":100,"history":0,"observe":false}),
            cancel,
        )?;
        let channel = attached["channel"]
            .as_u64()
            .and_then(|n| u32::try_from(n).ok())
            .filter(|n| *n != 0)
            .ok_or("hc omitted attach channel")?;
        emit(
            "ready",
            vec![],
            if reused {
                "Reattached Claude Code terminal on herdr-core"
            } else {
                "Claude Code terminal on herdr-core"
            },
        );
        wire.frame(channel, 4, &[1])?; // FOCUS: viewer gained focus.
        let started = Instant::now();
        let mut input_window = InputWindow::new();
        let mut observed_state = observer.as_ref().and_then(|o| o.terminal_state(&address));
        let mut observer_retry = Instant::now();
        loop {
            if cancel.load(Ordering::Acquire)
                || started.elapsed() > Duration::from_secs(60 * 60 * 8)
            {
                break Ok(());
            }
            for _ in 0..16 {
                match control.try_recv() {
                    Ok(Control::TerminalInput { data }) => input_window.enqueue(data)?,
                    Ok(Control::TerminalCredit { bytes }) => {
                        wire.frame(channel, 1, &bytes.to_le_bytes())?;
                    }
                    Ok(Control::TerminalResize { rows, cols }) => {
                        let mut size = Vec::with_capacity(4);
                        size.extend_from_slice(&cols.clamp(20, 400).to_le_bytes());
                        size.extend_from_slice(&rows.clamp(5, 200).to_le_bytes());
                        wire.frame(channel, 3, &size)?;
                    }
                    Ok(Control::TerminalDetach) => {
                        detached = true;
                        wire.frame(channel, 2, &[])?;
                        break;
                    }
                    Ok(Control::Approval { .. }) => {}
                    Err(_) => break,
                }
            }
            if detached {
                break Ok(());
            }
            if observer.is_none() && Instant::now() >= observer_retry {
                match EventObserver::connect(config, &label, cancel) {
                    Ok((reconnected, _)) => {
                        observed_state = reconnected.terminal_state(&address);
                        emit("status", vec![], runtime_state_text(observed_state));
                        observer = Some(reconnected);
                    }
                    Err(_) => observer_retry = Instant::now() + Duration::from_secs(2),
                }
            }
            if let Some(events) = observer.as_mut() {
                match events.poll(cancel) {
                    Ok(true) => {
                        let state = events.terminal_state(&address);
                        if state != observed_state {
                            observed_state = state;
                            emit("status", vec![], runtime_state_text(state));
                        }
                    }
                    Ok(false) => {}
                    Err(_) => {
                        observer = None;
                        observed_state = None;
                        observer_retry = Instant::now() + Duration::from_secs(2);
                        emit(
                            "status",
                            vec![],
                            "herdr-core event stream interrupted; terminal state unknown",
                        );
                    }
                }
            }
            while let Some(data) = input_window.ready() {
                wire.frame(channel, 0, &data)?;
            }
            match wire.next_frame(Instant::now() + Duration::from_millis(100), cancel) {
                Ok(Some((seen, 0, bytes))) if seen == channel => {
                    emit("data", bytes, "");
                }
                Ok(Some((seen, 2, _))) if seen == channel => break Ok(()),
                Ok(Some((seen, 1, bytes))) if seen == channel && bytes.len() == 4 => {
                    input_window.grant(u32::from_le_bytes(bytes.try_into().unwrap()));
                }
                Ok(Some((0, 0, _))) | Ok(None) => {} // Async status is reconciled separately.
                Ok(Some(_)) => break Err("Unexpected hc attach frame".into()),
                Err(e) if e == "hc response timed out" => {}
                Err(e) if e == "Terminal cancelled" => break Ok(()),
                Err(e) => break Err(e),
            }
        }
    })();
    if detached {
        emit("status", vec![], "Detached; terminal remains in herdr-core");
        return outcome;
    }
    if preserve_terminal_after_transport_error(&outcome, cancel.load(Ordering::Acquire)) {
        emit(
            "status",
            vec![],
            "herdr-core connection failed; terminal remains available for explicit reattachment",
        );
        return outcome;
    }
    let stopped = kill_terminal(config, &address);
    if stopped.is_ok() {
        emit("status", vec![], "Terminal closed");
    } else {
        emit(
            "status",
            vec![],
            "Terminal may still be running in herdr-core",
        );
    }
    outcome.and(stopped)
}

fn preserve_terminal_after_transport_error(outcome: &Result<(), String>, cancelled: bool) -> bool {
    outcome.is_err() && !cancelled
}

#[cfg(test)]
fn stop_test_core(config: &Config) {
    if let Ok(mut command) = core_command(config) {
        let _ = command.args(["server", "stop"]).output();
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[cfg(unix)]
    #[test]
    fn isolated_runtime_socket_is_short_and_private() {
        use std::os::unix::{ffi::OsStrExt, fs::PermissionsExt};
        let scratch = tempfile::tempdir().unwrap();
        let config = Config {
            binary: PathBuf::from("/bin/false"),
            state_home: scratch.path().join("state"),
            config_home: scratch.path().join("config"),
            session: "mate-test-socket".into(),
        };
        let runtime = isolated_runtime_dir(&config).unwrap();
        let socket = runtime
            .join("herdr-core")
            .join(format!("{}.sock", config.session));
        assert!(socket.as_os_str().as_bytes().len() < 100);
        assert_eq!(
            fs::metadata(&runtime).unwrap().permissions().mode() & 0o777,
            0o700
        );
        fs::remove_dir(runtime).unwrap();
    }

    #[cfg(unix)]
    #[test]
    fn hc_state_dirs_are_private_and_links_are_rejected() {
        use std::os::unix::{fs::symlink, fs::PermissionsExt};
        let scratch = tempfile::tempdir().unwrap();
        let state = scratch.path().join("state");
        prepare_private_dir(&state).unwrap();
        assert_eq!(
            fs::metadata(&state).unwrap().permissions().mode() & 0o777,
            0o700
        );
        let link = scratch.path().join("linked-state");
        symlink(&state, &link).unwrap();
        assert!(prepare_private_dir(&link).is_err());
    }

    #[test]
    #[ignore = "Requires pinned hc binary; tests abrupt client loss with a disposable shell"]
    fn isolated_abrupt_client_loss_allows_explicit_reattach() {
        let binary = selected_binary().unwrap().expect("MATE_HC_BINARY required");
        let scratch = tempfile::tempdir().unwrap();
        let config = Config {
            binary,
            state_home: scratch.path().join("state"),
            config_home: scratch.path().join("config"),
            session: format!("mate-crash-{}", std::process::id()),
        };
        let cancel = AtomicBool::new(false);
        let result = (|| -> Result<(), String> {
            let mut first = Wire::connect(&config)?;
            let hello =
                first.plain_call(1, "hello", json!({"generation":1,"framed":true}), &cancel)?;
            check_hello(&hello)?;
            #[cfg(windows)]
            let argv = json!(["C:\\Windows\\System32\\cmd.exe", "/D", "/Q", "/K"]);
            #[cfg(not(windows))]
            let argv = json!(["/bin/sh", "-c", "sleep 30"]);
            let run = first.framed_call(
                2,
                "terminal.run",
                json!({"argv":argv,"cwd":scratch.path(),"name":"mate-crash-test","keep":false,"wait":false,"no_parent":true,"no_notify":true,"labels":{"mate_crash":"yes"}}),
                &cancel,
            )?;
            let address = run["address"]
                .as_str()
                .ok_or("hc omitted terminal address")?;
            let attached = first.framed_call(
                3,
                "terminal.attach",
                json!({"terminal":address,"rows":25,"cols":100,"history":0,"observe":false}),
                &cancel,
            )?;
            if attached["channel"].as_u64().unwrap_or(0) == 0 {
                return Err("hc attach channel unavailable".into());
            }
            drop(first); // Simulate a client process loss: no CLOSE/detach request.
            let mut second = Wire::connect(&config)?;
            let hello =
                second.plain_call(1, "hello", json!({"generation":1,"framed":true}), &cancel)?;
            check_hello(&hello)?;
            let list = second.framed_call(
                2,
                "terminal.list",
                json!({"labels":{"mate_crash":"yes"}}),
                &cancel,
            )?;
            if list["terminals"]
                .as_array()
                .and_then(|t| t.first())
                .and_then(|t| t["address"].as_str())
                != Some(address)
            {
                return Err("Terminal disappeared after client disconnect".into());
            }
            let attached = second.framed_call(
                3,
                "terminal.attach",
                json!({"terminal":address,"rows":25,"cols":100,"history":0,"observe":false}),
                &cancel,
            )?;
            let channel = attached["channel"]
                .as_u64()
                .and_then(|n| u32::try_from(n).ok())
                .ok_or("reattach channel unavailable")?;
            second.frame(channel, 2, &[])?;
            Ok(())
        })();
        let _ = kill_terminal(&config, "mate-crash-test");
        stop_test_core(&config);
        assert!(result.is_ok(), "{result:?}");
    }

    #[test]
    #[ignore = "Requires pinned hc binary; restarts only an isolated no-agent core"]
    fn isolated_core_restart_reconciles_running_shell() {
        let binary = selected_binary().unwrap().expect("MATE_HC_BINARY required");
        let scratch = tempfile::tempdir().unwrap();
        let config = Config {
            binary,
            state_home: scratch.path().join("state"),
            config_home: scratch.path().join("config"),
            session: format!("mate-restart-{}", std::process::id()),
        };
        let cancel = AtomicBool::new(false);
        let result = (|| -> Result<(), String> {
            let mut first = Wire::connect(&config)?;
            let hello =
                first.plain_call(1, "hello", json!({"generation":1,"framed":true}), &cancel)?;
            check_hello(&hello)?;
            #[cfg(windows)]
            let argv = json!(["C:\\Windows\\System32\\cmd.exe", "/D", "/Q", "/K"]);
            #[cfg(not(windows))]
            let argv = json!(["/bin/sh", "-c", "sleep 30"]);
            let run = first.framed_call(
                2,
                "terminal.run",
                json!({"argv":argv,"cwd":scratch.path(),"name":"mate-core-restart","keep":false,"wait":false,"no_parent":true,"no_notify":true,"labels":{"mate_restart":"yes"}}),
                &cancel,
            )?;
            let address = run["address"]
                .as_str()
                .ok_or("hc omitted terminal address")?;
            drop(first);
            let status = core_command(&config)?
                .args(["server", "restart", "--json"])
                .output()
                .map_err(|_| "Could not restart isolated hc core")?;
            if !status.status.success() {
                return Err("Isolated hc core restart failed".into());
            }
            let mut second = Wire::connect(&config)?;
            let hello =
                second.plain_call(1, "hello", json!({"generation":1,"framed":true}), &cancel)?;
            check_hello(&hello)?;
            let list = second.framed_call(
                2,
                "terminal.list",
                json!({"labels":{"mate_restart":"yes"}}),
                &cancel,
            )?;
            if list["terminals"]
                .as_array()
                .and_then(|t| t.first())
                .and_then(|t| t["address"].as_str())
                != Some(address)
            {
                return Err("Running terminal was lost across core restart".into());
            }
            let attached = second.framed_call(
                3,
                "terminal.attach",
                json!({"terminal":address,"rows":25,"cols":100,"history":0,"observe":false}),
                &cancel,
            )?;
            if attached["channel"].as_u64().unwrap_or(0) == 0 {
                return Err("Reattach after core restart failed".into());
            }
            Ok(())
        })();
        let _ = kill_terminal(&config, "mate-core-restart");
        stop_test_core(&config);
        assert!(result.is_ok(), "{result:?}");
    }

    #[test]
    #[ignore = "Requires pinned hc binary; launches two isolated disposable shells"]
    fn isolated_two_workspaces_have_independent_lifetimes() {
        let binary = selected_binary().unwrap().expect("MATE_HC_BINARY required");
        let scratch = tempfile::tempdir().unwrap();
        let config = Config {
            binary,
            state_home: scratch.path().join("state"),
            config_home: scratch.path().join("config"),
            session: format!("mate-two-{}", std::process::id()),
        };
        let roots = [scratch.path().join("one"), scratch.path().join("two")];
        for root in &roots {
            fs::create_dir_all(root).unwrap();
        }
        #[cfg(windows)]
        let program = PathBuf::from("C:\\Windows\\System32\\cmd.exe");
        #[cfg(windows)]
        let args: Vec<&'static str> = vec!["/D", "/Q", "/K"];
        #[cfg(not(windows))]
        let program = PathBuf::from("/bin/sh");
        #[cfg(not(windows))]
        let args: Vec<&'static str> = vec!["-c", "sleep 30"];
        let cancels = [
            std::sync::Arc::new(AtomicBool::new(false)),
            std::sync::Arc::new(AtomicBool::new(false)),
        ];
        let (ready_tx, ready_rx) = mpsc::channel();
        let mut handles = Vec::new();
        for index in 0..2 {
            let config = config.clone();
            let root = roots[index].clone();
            let program = program.clone();
            let args = args.clone();
            let cancel = cancels[index].clone();
            let ready_tx = ready_tx.clone();
            let (_sender, controls) = mpsc::sync_channel(2);
            handles.push(thread::spawn(move || {
                run_program(
                    &config,
                    &root,
                    &program,
                    &args,
                    &cancel,
                    controls,
                    |kind, _, _| {
                        if kind == "ready" {
                            let _ = ready_tx.send(index);
                        }
                    },
                )
            }));
        }
        let result = (|| -> Result<(), String> {
            let mut ready = Vec::new();
            for _ in 0..2 {
                ready.push(
                    ready_rx
                        .recv_timeout(Duration::from_secs(10))
                        .map_err(|_| "Both terminals did not become ready")?,
                );
            }
            if ready[0] == ready[1] {
                return Err("Only one terminal became ready".into());
            }
            let cancel = AtomicBool::new(false);
            let mut wire = Wire::connect(&config)?;
            let hello =
                wire.plain_call(1, "hello", json!({"generation":1,"framed":true}), &cancel)?;
            check_hello(&hello)?;
            let list = wire.framed_call(2, "terminal.list", json!({}), &cancel)?;
            if list["terminals"].as_array().map(|t| t.len()) != Some(2) {
                return Err("hc did not retain two terminals".into());
            }
            cancels[0].store(true, Ordering::Release);
            for _ in 0..50 {
                thread::sleep(Duration::from_millis(100));
                let remaining = wire.framed_call(3, "terminal.list", json!({}), &cancel)?;
                let terminals = remaining["terminals"]
                    .as_array()
                    .ok_or("hc list unavailable")?;
                if terminals.is_empty() {
                    return Err("Stopping one terminal stopped both".into());
                }
                if terminals.len() == 1 {
                    if terminals[0]["cwd"].as_str() == Some(roots[1].to_string_lossy().as_ref()) {
                        return Ok(());
                    }
                    return Err("Wrong terminal survived cancellation".into());
                }
            }
            Err("First terminal did not stop within five seconds".into())
        })();
        for cancel in &cancels {
            cancel.store(true, Ordering::Release);
        }
        let joined = handles
            .into_iter()
            .map(|handle| handle.join())
            .collect::<Vec<_>>();
        stop_test_core(&config);
        assert!(result.is_ok(), "{result:?}");
        for run in joined {
            let run = run.expect("terminal worker panicked");
            assert!(run.is_ok(), "{run:?}");
        }
    }

    #[test]
    #[ignore = "Requires pinned hc binary; tests isolated no-agent event order and reconnect"]
    fn isolated_event_order_and_reconnect() {
        let binary = selected_binary().unwrap().expect("MATE_HC_BINARY required");
        let scratch = tempfile::tempdir().unwrap();
        let config = Config {
            binary,
            state_home: scratch.path().join("state"),
            config_home: scratch.path().join("config"),
            session: format!("mate-events-{}", std::process::id()),
        };
        let cancel = AtomicBool::new(false);
        let result = (|| -> Result<(), String> {
            let mut wire = Wire::connect(&config)?;
            let hello =
                wire.plain_call(1, "hello", json!({"generation":1,"framed":true}), &cancel)?;
            check_hello(&hello)?;
            let subscription = wire.framed_call(
                2,
                "events.subscribe",
                json!({"labels":{"mate_workspace":"probe"}}),
                &cancel,
            )?;
            let channel = subscription["channel"].as_u64().ok_or("no event channel")? as u32;
            wire.event_channel = Some(channel);
            let mut tracker =
                EventTracker::from_snapshot(&subscription).map_err(|_| "bad snapshot")?;
            #[cfg(windows)]
            let program = Path::new("C:\\Windows\\System32\\cmd.exe");
            #[cfg(not(windows))]
            let program = Path::new("/bin/sh");
            let started = wire.framed_call(
                3,
                "terminal.run",
                json!({"argv":[program],"cwd":scratch.path(),"name":"mate-event-probe","keep":false,"wait":false,"no_parent":true,"no_notify":true,"labels":{"mate_workspace":"probe"}}),
                &cancel,
            )?;
            let address = started["address"].as_str().ok_or("no terminal address")?;
            for _ in 0..10 {
                if let Some((seen, 0, payload)) =
                    wire.next_frame(Instant::now() + Duration::from_millis(100), &cancel)?
                {
                    if seen == channel {
                        tracker.push(&payload).map_err(|_| "bad event")?;
                    }
                }
                if tracker.terminal_state(address) == Some(RuntimeTerminalState::Live) {
                    break;
                }
            }
            if tracker.terminal_state(address) != Some(RuntimeTerminalState::Live) {
                return Err("created event missing".into());
            }
            drop(wire);
            let (mut reconnected, _) = EventObserver::connect(&config, "probe", &cancel)?;
            if reconnected.terminal_state(address) != Some(RuntimeTerminalState::Live) {
                return Err("reconnect snapshot omitted live terminal".into());
            }
            kill_terminal(&config, address)?;
            for _ in 0..20 {
                reconnected.poll(&cancel)?;
                if reconnected.terminal_state(address) == Some(RuntimeTerminalState::Finished) {
                    return Ok(());
                }
            }
            Err("finished event missing".into())
        })();
        let _ = kill_terminal(&config, "mate-event-probe");
        stop_test_core(&config);
        assert!(result.is_ok(), "{result:?}");
    }

    #[test]
    fn transport_failure_keeps_terminal_for_explicit_retry() {
        let failed: Result<(), String> = Err("hc connection closed".into());
        assert!(preserve_terminal_after_transport_error(&failed, false));
        assert!(!preserve_terminal_after_transport_error(&failed, true));
        assert!(!preserve_terminal_after_transport_error(&Ok(()), false));
    }

    #[test]
    fn hello_rejects_missing_capabilities_and_version() {
        let good = json!({"generation":1,"version":"0.1.23","framed":true,"features":[],"methods":["terminal.run","terminal.list","terminal.attach","terminal.kill","events.subscribe"]});
        assert!(check_hello(&good).is_ok());
        let mut missing = good.clone();
        missing["methods"] = json!(["terminal.run"]);
        assert!(check_hello(&missing).is_err());
        let mut newer = good;
        newer["version"] = json!("0.1.24");
        assert!(check_hello(&newer).is_err());
    }

    #[test]
    fn input_window_waits_for_credit_and_bounds_backlog() {
        let mut input = InputWindow::new();
        input.enqueue(vec![b'a'; INITIAL_STREAM_CREDIT]).unwrap();
        input.enqueue(vec![b'b'; 10]).unwrap();
        assert_eq!(input.ready().unwrap().len(), INITIAL_STREAM_CREDIT);
        assert!(input.ready().is_none());
        input.grant(10);
        assert_eq!(input.ready().unwrap(), vec![b'b'; 10]);
        assert!(input.enqueue(vec![0; MAX_INPUT_QUEUE + 1]).is_err());
    }

    #[test]
    #[ignore = "Requires an explicitly supplied, hash-verified hc 0.1.23 binary; runs no agent"]
    fn isolated_live_attach_and_cancel() {
        let binary = selected_binary().unwrap().expect("MATE_HC_BINARY required");
        let scratch = tempfile::tempdir().unwrap();
        let config = Config {
            binary,
            state_home: scratch.path().join("state"),
            config_home: scratch.path().join("config"),
            session: format!("mate-test-{}", std::process::id()),
        };
        let cancel = AtomicBool::new(false);
        preflight(&config, &cancel).unwrap();
        let (_sender, control) = mpsc::sync_channel(1);
        #[cfg(windows)]
        let program = Path::new("C:\\Windows\\System32\\cmd.exe");
        #[cfg(windows)]
        let args: &[&str] = &["/D", "/Q", "/K", "echo MATE_HC_SMOKE"];
        #[cfg(not(windows))]
        let program = Path::new("/bin/sh");
        #[cfg(not(windows))]
        let args: &[&str] = &["-c", "printf MATE_HC_SMOKE; sleep 30"];
        let mut output = String::new();
        let result = run_program(
            &config,
            scratch.path(),
            program,
            args,
            &cancel,
            control,
            |kind, bytes, _| {
                if kind == "data" {
                    output.push_str(&String::from_utf8_lossy(&bytes));
                    if output.contains("MATE_HC_SMOKE") {
                        cancel.store(true, Ordering::Release);
                    }
                }
            },
        );
        stop_test_core(&config);
        assert!(result.is_ok(), "{result:?}");
        assert!(output.contains("MATE_HC_SMOKE"));
    }

    #[test]
    #[ignore = "Requires pinned hc binary; uses only a disposable shell and isolated state"]
    fn isolated_detach_and_reattach() {
        let binary = selected_binary().unwrap().expect("MATE_HC_BINARY required");
        let scratch = tempfile::tempdir().unwrap();
        let config = Config {
            binary,
            state_home: scratch.path().join("state"),
            config_home: scratch.path().join("config"),
            session: format!("mate-reattach-{}", std::process::id()),
        };
        #[cfg(windows)]
        let program = Path::new("C:\\Windows\\System32\\cmd.exe");
        #[cfg(windows)]
        let args: &[&str] = &["/D", "/Q", "/K", "echo MATE_REATTACH_SMOKE"];
        #[cfg(not(windows))]
        let program = Path::new("/bin/sh");
        #[cfg(not(windows))]
        let args: &[&str] = &["-c", "printf MATE_REATTACH_SMOKE; sleep 30"];
        let result = (|| -> Result<(), String> {
            let first_cancel = AtomicBool::new(false);
            let (sender, control) = mpsc::sync_channel(1);
            let mut output = String::new();
            run_program(
                &config,
                scratch.path(),
                program,
                args,
                &first_cancel,
                control,
                |kind, bytes, _| {
                    if kind == "data" {
                        output.push_str(&String::from_utf8_lossy(&bytes));
                        if output.contains("MATE_REATTACH_SMOKE") {
                            let _ = sender.try_send(Control::TerminalDetach);
                        }
                    }
                },
            )?;
            let second_cancel = AtomicBool::new(false);
            let (_sender, control) = mpsc::sync_channel(1);
            let mut reattached = false;
            run_program(
                &config,
                scratch.path(),
                program,
                args,
                &second_cancel,
                control,
                |kind, bytes, text| {
                    if kind == "ready" && text.starts_with("Reattached") {
                        reattached = true;
                        second_cancel.store(true, Ordering::Release);
                    }
                    let _ = bytes;
                },
            )?;
            if !reattached {
                return Err("hc did not reattach existing terminal".into());
            }
            Ok(())
        })();
        stop_test_core(&config);
        assert!(result.is_ok(), "{result:?}");
    }

    #[test]
    #[ignore = "Requires pinned hc binary; sends only a disposable shell input"]
    fn isolated_input_resize_and_cancel() {
        let binary = selected_binary().unwrap().expect("MATE_HC_BINARY required");
        let scratch = tempfile::tempdir().unwrap();
        let config = Config {
            binary,
            state_home: scratch.path().join("state"),
            config_home: scratch.path().join("config"),
            session: format!("mate-input-{}", std::process::id()),
        };
        let cancel = std::sync::Arc::new(AtomicBool::new(false));
        let watchdog = cancel.clone();
        thread::spawn(move || {
            thread::sleep(Duration::from_secs(10));
            watchdog.store(true, Ordering::Release);
        });
        let (sender, control) = mpsc::sync_channel(4);
        #[cfg(windows)]
        let program = Path::new("C:\\Windows\\System32\\cmd.exe");
        #[cfg(windows)]
        let args: &[&str] = &["/D", "/Q", "/K"];
        #[cfg(not(windows))]
        let program = Path::new("/bin/sh");
        #[cfg(not(windows))]
        let args: &[&str] = &[];
        let mut output = String::new();
        let result = run_program(
            &config,
            scratch.path(),
            program,
            args,
            &cancel,
            control,
            |kind, bytes, _| {
                if kind == "ready" {
                    sender
                        .try_send(Control::TerminalResize {
                            rows: 30,
                            cols: 100,
                        })
                        .unwrap();
                    sender
                        .try_send(Control::TerminalInput {
                            data: b"echo MATE_INPUT_SMOKE\r".to_vec(),
                        })
                        .unwrap();
                }
                if kind == "data" {
                    output.push_str(&String::from_utf8_lossy(&bytes));
                    if output.contains("MATE_INPUT_SMOKE") {
                        cancel.store(true, Ordering::Release);
                    }
                }
            },
        );
        stop_test_core(&config);
        assert!(result.is_ok(), "{result:?}");
        assert!(output.contains("MATE_INPUT_SMOKE"));
    }
}
