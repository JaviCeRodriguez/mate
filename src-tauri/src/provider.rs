use crate::{protocol as proto, sessions};
use command_group::{CommandGroup, GroupChild};
use serde::Serialize;
use serde_json::Value;
use std::{
    env,
    io::{BufRead, BufReader, Read, Write},
    path::{Path, PathBuf},
    process::{Command, Stdio},
    sync::{
        atomic::{AtomicBool, Ordering},
        mpsc::{self, Receiver, RecvTimeoutError, SyncSender},
        Arc,
    },
    thread,
    time::{Duration, Instant},
};
use tauri::{AppHandle, Emitter};

#[derive(Clone, Serialize)]
pub struct Provider {
    pub id: String,
    pub installed: bool,
    pub runnable: bool,
}
pub fn find_executable(name: &str) -> Option<PathBuf> {
    let directories = env::var_os("PATH")
        .into_iter()
        .flat_map(|p| env::split_paths(&p).collect::<Vec<_>>())
        .collect::<Vec<_>>();
    // Finder and desktop launchers do not necessarily inherit shell PATH.
    // Use conventional install locations without evaluating user shell code.
    #[cfg(not(windows))]
    let directories = {
        let mut directories = directories;
        directories.extend([
            PathBuf::from("/opt/homebrew/bin"),
            PathBuf::from("/usr/local/bin"),
        ]);
        if let Some(home) = env::var_os("HOME")
            .map(PathBuf::from)
            .filter(|p| p.is_absolute())
        {
            directories.extend([home.join(".local/bin"), home.join(".npm-global/bin")]);
        }
        directories
    };
    directories
        .into_iter()
        .filter(|d| d.is_absolute())
        .find_map(|dir| {
            #[cfg(windows)]
            let candidates = [dir.join(format!("{name}.exe"))];
            #[cfg(not(windows))]
            let candidates = [dir.join(name)];
            candidates.into_iter().find(|p| p.is_file())
        })
}
pub fn codex_binary() -> Option<PathBuf> {
    if let Some(path) = find_executable("codex") {
        return Some(path);
    }
    #[cfg(windows)]
    {
        let arch = match std::env::consts::ARCH {
            "x86_64" => ("x64", "x86_64"),
            "aarch64" => ("arm64", "aarch64"),
            _ => return None,
        };
        for base in env::var_os("PATH")
            .into_iter()
            .flat_map(|p| env::split_paths(&p).collect::<Vec<_>>())
            .filter(|d| d.is_absolute())
        {
            let candidate = base
                .join("node_modules")
                .join("@openai")
                .join("codex")
                .join("node_modules")
                .join("@openai")
                .join(format!("codex-win32-{}", arch.0))
                .join("vendor")
                .join(format!("{}-pc-windows-msvc", arch.1))
                .join("bin")
                .join("codex.exe");
            if candidate.is_file() {
                return Some(candidate);
            }
        }
    }
    None
}
pub fn providers() -> Vec<Provider> {
    let codex = codex_binary().is_some();
    vec![
        Provider {
            id: "codex".into(),
            installed: codex,
            runnable: codex,
        },
        Provider {
            id: "claude".into(),
            installed: find_executable("claude").is_some(),
            runnable: find_executable("claude").is_some(),
        },
    ]
}
#[derive(Clone, Serialize)]
pub struct HistoryMessage {
    kind: String,
    text: String,
}
#[derive(Clone, Serialize)]
pub struct AgentEvent {
    run_id: String,
    kind: String,
    text: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    item_id: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    approval: Option<proto::Approval>,
    #[serde(skip_serializing_if = "Option::is_none")]
    session_id: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    history: Option<Vec<HistoryMessage>>,
}
impl AgentEvent {
    fn new(id: &str, kind: &str, text: &str) -> Self {
        Self {
            run_id: id.into(),
            kind: kind.into(),
            text: text.into(),
            item_id: None,
            approval: None,
            session_id: None,
            history: None,
        }
    }
}
fn emit(app: &AppHandle, event: AgentEvent) {
    let _ = app.emit("mate-agent", event);
}
fn say(app: &AppHandle, id: &str, kind: &str, text: &str) {
    emit(app, AgentEvent::new(id, kind, text))
}
pub enum Control {
    Approval { token: String, decision: String },
    TerminalInput { data: Vec<u8> },
    TerminalCredit { bytes: u32 },
    TerminalResize { rows: u16, cols: u16 },
    TerminalDetach,
}
pub struct RunOptions {
    pub id: String,
    pub session_id: Option<String>,
    pub prompt: String,
    pub model: Option<String>,
    pub effort: Option<String>,
    pub writable: bool,
}
pub struct RunControl {
    pub id: String,
    pub cancel: Arc<AtomicBool>,
    pub sender: SyncSender<Control>,
    pub terminal: bool,
}

fn read_frame(reader: &mut impl BufRead) -> Result<Option<Vec<u8>>, String> {
    let mut line = Vec::new();
    loop {
        let buf = reader.fill_buf().map_err(|e| e.to_string())?;
        if buf.is_empty() {
            return if line.is_empty() {
                Ok(None)
            } else {
                Err("Truncated provider frame".into())
            };
        }
        let end = buf.iter().position(|&b| b == b'\n');
        let n = end.map(|i| i + 1).unwrap_or(buf.len());
        if line.len() + n > proto::MAX_FRAME {
            return Err("Provider frame exceeded limit".into());
        }
        line.extend_from_slice(&buf[..n]);
        reader.consume(n);
        if end.is_some() {
            return Ok(Some(line));
        }
    }
}
struct Wire {
    child: GroupChild,
    out: Receiver<Result<Value, String>>,
    tx: SyncSender<Value>,
}
impl Wire {
    fn start(root: &Path) -> Result<Self, String> {
        let binary =
            codex_binary().ok_or("Install Codex and sign in through the official CLI first")?;
        let command = Command::new(binary);
        Self::spawn(root, command)
    }
    fn spawn(root: &Path, mut command: Command) -> Result<Self, String> {
        command
            .args(["app-server", "--listen", "stdio://"])
            .current_dir(root)
            .stdin(Stdio::piped())
            .stdout(Stdio::piped())
            .stderr(Stdio::piped());
        #[cfg(windows)]
        {
            use std::os::windows::process::CommandExt;
            command.creation_flags(0x08000000);
        }
        // Windows Job Objects support kill-on-drop. Unix process groups
        // are killed and reaped explicitly by Wire::drop and error paths.
        let mut group = command.group();
        #[cfg(windows)]
        group.kill_on_drop(true);
        let mut child = group
            .spawn()
            .map_err(|_| "Could not start Codex app-server")?;
        let Some(mut stdin) = child.inner().stdin.take() else {
            let _ = child.kill();
            let _ = child.wait();
            return Err("No provider stdin".into());
        };
        let Some(stdout) = child.inner().stdout.take() else {
            let _ = child.kill();
            let _ = child.wait();
            return Err("No provider stdout".into());
        };
        let Some(stderr) = child.inner().stderr.take() else {
            let _ = child.kill();
            let _ = child.wait();
            return Err("No provider stderr".into());
        };
        let (out_tx, out) = mpsc::sync_channel(8);
        let (tx, input) = mpsc::sync_channel::<Value>(16);
        let writer = out_tx.clone();
        thread::spawn(move || {
            for msg in input {
                let result = serde_json::to_writer(&mut stdin, &msg)
                    .map_err(|_| ())
                    .and_then(|_| stdin.write_all(b"\n").map_err(|_| ()))
                    .and_then(|_| stdin.flush().map_err(|_| ()));
                if result.is_err() {
                    let _ = writer.send(Err("Provider input closed".into()));
                    break;
                }
            }
        });
        thread::spawn(move || {
            let mut reader = BufReader::new(stdout);
            loop {
                match read_frame(&mut reader) {
                    Ok(Some(line)) => match serde_json::from_slice::<Value>(&line) {
                        Ok(v) => {
                            if out_tx.send(Ok(v)).is_err() {
                                break;
                            }
                        }
                        Err(_) => {
                            let _ = out_tx.send(Err("Malformed app-server JSON frame".into()));
                            break;
                        }
                    },
                    Ok(None) => {
                        let _ = out_tx.send(Err("Provider connection closed".into()));
                        break;
                    }
                    Err(e) => {
                        let _ = out_tx.send(Err(e));
                        break;
                    }
                }
            }
        });
        thread::spawn(move || {
            let mut reader = BufReader::new(stderr);
            let mut buf = [0u8; 8192];
            while let Ok(n) = reader.read(&mut buf) {
                if n == 0 {
                    break;
                }
            }
        });
        Ok(Self { child, out, tx })
    }
    fn send(&self, v: Value) -> Result<(), String> {
        self.tx
            .try_send(v)
            .map_err(|_| "Provider output queue closed or full".into())
    }
    fn next(&self) -> Result<Option<Value>, String> {
        match self.out.recv_timeout(Duration::from_millis(80)) {
            Ok(Ok(v)) => Ok(Some(v)),
            Ok(Err(e)) => Err(e),
            Err(RecvTimeoutError::Timeout) => Ok(None),
            Err(_) => Err("Provider connection closed".into()),
        }
    }
    fn await_response(
        &self,
        id: u64,
        timeout: Duration,
        cancel: &AtomicBool,
    ) -> Result<Value, String> {
        let start = Instant::now();
        while start.elapsed() < timeout {
            if cancel.load(Ordering::Acquire) {
                return Err("Cancelled before starting turn".into());
            }
            if let Some(v) = self.next()? {
                if v.get("method").is_some() && v.get("id").is_some() {
                    self.send(proto::error_response(&v["id"]))?;
                    continue;
                }
                if v["id"] == id && v.get("method").is_none() {
                    if v.get("error").is_some() {
                        return Err("Codex rejected the request. Check installed CLI compatibility, login and settings.".into());
                    }
                    return v
                        .get("result")
                        .cloned()
                        .ok_or("Missing JSON-RPC result".into());
                }
            }
        }
        Err("Provider request timed out; no automatic retry".into())
    }
    fn handshake(&self, cancel: &AtomicBool) -> Result<(), String> {
        self.send(proto::initialize())?;
        self.await_response(1, Duration::from_millis(proto::HANDSHAKE_MS), cancel)?;
        self.send(proto::initialized())
    }
}
impl Drop for Wire {
    fn drop(&mut self) {
        let _ = self.child.kill();
        let _ = self.child.wait();
    }
}

#[derive(Clone, Serialize)]
pub struct Model {
    pub id: String,
    pub name: String,
    pub default: bool,
    pub efforts: Vec<String>,
}
pub fn models(root: &Path, cancel: &AtomicBool) -> Result<Vec<Model>, String> {
    let w = Wire::start(root)?;
    w.handshake(cancel)?;
    w.send(proto::model_list())?;
    let res = w.await_response(2, Duration::from_millis(proto::REQUEST_MS), cancel)?;
    parse_models(&res)
}
fn parse_models(res: &Value) -> Result<Vec<Model>, String> {
    let data = res["data"].as_array().ok_or("Model listing unavailable")?;
    Ok(data
        .iter()
        .filter(|m| m["hidden"] != true)
        .filter_map(|m| {
            let id = m["model"].as_str().or_else(|| m["id"].as_str())?;
            if id.len() > 128 {
                return None;
            }
            Some(Model {
                id: id.into(),
                name: proto::clip(m["displayName"].as_str().unwrap_or(id), 100),
                default: m["isDefault"] == true,
                efforts: m["supportedReasoningEfforts"]
                    .as_array()
                    .map(|items| {
                        items
                            .iter()
                            .filter_map(|item| {
                                item["reasoningEffort"].as_str().or_else(|| item.as_str())
                            })
                            .filter(|value| {
                                value.len() <= 32
                                    && value.bytes().all(|c| {
                                        c.is_ascii_alphanumeric() || c == b'-' || c == b'_'
                                    })
                            })
                            .map(str::to_string)
                            .take(10)
                            .collect()
                    })
                    .unwrap_or_default(),
            })
        })
        .take(100)
        .collect())
}
pub fn read_history(
    root: &Path,
    dir: &Path,
    id: &str,
    cancel: &AtomicBool,
) -> Result<Vec<HistoryMessage>, String> {
    let session = sessions::load(dir, root, id)?;
    let wire = Wire::start(root)?;
    wire.handshake(cancel)?;
    wire.send(proto::thread_read(&session.thread_id))?;
    let res = wire.await_response(2, Duration::from_millis(proto::REQUEST_MS), cancel)?;
    if res["thread"]["id"] != session.thread_id {
        return Err("Provider returned a different thread".into());
    }
    Ok(proto::history(&res)
        .into_iter()
        .map(|(kind, text)| HistoryMessage { kind, text })
        .collect())
}
pub fn run(
    app: AppHandle,
    root: &Path,
    dir: &Path,
    options: RunOptions,
    cancel: Arc<AtomicBool>,
    control: Receiver<Control>,
) {
    let result = run_inner(&app, root, dir, &options, &cancel, &control);
    if let Err(e) = result {
        if cancel.load(Ordering::Acquire) {
            say(
                &app,
                &options.id,
                "status",
                "Session cancelled. No retry sent.",
            )
        } else {
            say(&app, &options.id, "error", &e)
        }
    }
}
pub fn end(app: &AppHandle, id: &str) {
    say(app, id, "end", "")
}
fn run_inner(
    app: &AppHandle,
    root: &Path,
    dir: &Path,
    o: &RunOptions,
    cancel: &AtomicBool,
    control: &Receiver<Control>,
) -> Result<(), String> {
    let existing = match o.session_id.as_ref() {
        Some(id) => Some(sessions::load(dir, root, id)?),
        None => None,
    };
    let root_str = root.to_str().ok_or("Workspace path is not UTF-8")?;
    say(app, &o.id, "status", "Starting local Codex app-server…");
    let wire = Wire::start(root)?;
    wire.handshake(cancel)?;
    wire.send(proto::thread_request(
        root_str,
        existing.as_ref().map(|s| s.thread_id.as_str()),
        o.model.as_deref(),
        o.writable,
    ))?;
    let res = wire.await_response(2, Duration::from_millis(proto::REQUEST_MS), cancel)?;
    let thread_id = res["thread"]["id"]
        .as_str()
        .ok_or("Provider response missing thread ID")?
        .to_owned();
    if let Some(s) = &existing {
        if thread_id != s.thread_id {
            return Err("Provider resumed unexpected thread".into());
        }
    }
    // Fail closed if provider ignores the requested policy.
    let expected = if o.writable {
        "workspaceWrite"
    } else {
        "readOnly"
    };
    if res["sandbox"]["type"] != expected
        || res["approvalPolicy"] != "on-request"
        || res["approvalsReviewer"] != "user"
    {
        return Err("Provider did not confirm requested sandbox / approval policy".into());
    }
    let returned_root = res["cwd"]
        .as_str()
        .ok_or("Provider did not confirm workspace")?;
    if Path::new(returned_root)
        .canonicalize()
        .map_err(|_| "Provider workspace could not be verified")?
        != root
    {
        return Err("Provider returned a different workspace".into());
    }
    let session = if let Some(s) = existing {
        s
    } else {
        sessions::add(dir, root, &o.id, &thread_id, &o.prompt)?
    };
    let mut ev = AgentEvent::new(&o.id, "session", "");
    ev.session_id = Some(session.id.clone());
    emit(app, ev);
    let mut ev = AgentEvent::new(&o.id, "history", "");
    ev.history = Some(
        proto::history(&res)
            .into_iter()
            .map(|(kind, text)| HistoryMessage { kind, text })
            .collect(),
    );
    emit(app, ev);
    if cancel.load(Ordering::Acquire) {
        return Err("Cancelled before starting turn".into());
    }
    wire.send(proto::turn_request(
        root_str,
        &thread_id,
        &o.prompt,
        o.writable,
        o.model.as_deref(),
        o.effort.as_deref(),
    ))?;
    let started = Instant::now();
    let mut turn_id: Option<String> = None;
    let mut cancel_started = None;
    let mut interrupted = false;
    let mut approval = proto::ApprovalBook::default();
    let mut messages = proto::Messages::default();
    loop {
        if started.elapsed() > proto::MAX_TURN {
            return Err(
                "Turn stopped at the 30 minute limit; status may be unknown. No retry sent.".into(),
            );
        }
        if cancel.load(Ordering::Acquire) {
            if cancel_started.is_none() {
                cancel_started = Some(Instant::now());
                say(app, &o.id, "status", "Interrupting turn…");
                for (token, v) in approval.decline_all() {
                    wire.send(v)?;
                    say(app, &o.id, "approval_closed", &token)
                }
            }
            if let Some(turn) = turn_id.as_deref() {
                if !interrupted {
                    wire.send(proto::interrupt(&thread_id, turn))?;
                    interrupted = true
                }
            }
            if cancel_started.unwrap().elapsed() > Duration::from_secs(5) {
                return Err("Interrupt timeout; local process group closed.".into());
            }
        }
        for _ in 0..16 {
            match control.try_recv() {
                Ok(Control::Approval { token, decision }) => {
                    if let Some(response) = approval.decide(&token, &decision) {
                        wire.send(response)?;
                        say(app, &o.id, "approval_closed", &token)
                    } else {
                        say(
                            app,
                            &o.id,
                            "status",
                            "Approval no longer available or not permitted.",
                        )
                    }
                }
                Ok(
                    Control::TerminalInput { .. }
                    | Control::TerminalCredit { .. }
                    | Control::TerminalResize { .. }
                    | Control::TerminalDetach,
                ) => {}
                Err(_) => break,
            }
        }
        for (token, v) in approval.expire(Instant::now()) {
            wire.send(v)?;
            say(app, &o.id, "approval_closed", &token)
        }
        let Some(v) = wire.next()? else {
            if turn_id.is_none() && started.elapsed() > Duration::from_millis(proto::REQUEST_MS) {
                return Err("Turn start acknowledgement unknown; no retry sent.".into());
            }
            continue;
        };
        let method = v["method"].as_str().unwrap_or("");
        if v.get("id").is_some() && method.is_empty() {
            if v["id"] == 3 {
                if v.get("error").is_some() {
                    return Err("Codex could not start the requested turn; no retry sent.".into());
                }
                let ack = v["result"]["turn"]["id"]
                    .as_str()
                    .ok_or("Provider response missing turn ID")?;
                if turn_id.as_deref().is_some_and(|old| old != ack) {
                    return Err("Unexpected turn ID".into());
                }
                turn_id = Some(ack.into());
            } else if v["id"] == 4 && v.get("error").is_some() {
                say(
                    app,
                    &o.id,
                    "status",
                    "Interrupt not acknowledged; closing session shortly.",
                )
            }
            continue;
        }
        let p = &v["params"];
        if v.get("id").is_some() {
            if p["threadId"] != thread_id
                || p["turnId"].as_str() != turn_id.as_deref()
                || turn_id.is_none()
                || cancel_started.is_some()
            {
                wire.send(proto::error_response(&v["id"]))?;
                continue;
            }
            match approval.receive(&v) {
                Ok(a) => {
                    let mut ev = AgentEvent::new(&o.id, "approval", "");
                    ev.approval = Some(a);
                    emit(app, ev)
                }
                Err(response) => {
                    wire.send(response)?;
                    say(
                        app,
                        &o.id,
                        "status",
                        "Unsupported or unsafe provider request declined.",
                    )
                }
            }
            continue;
        }
        if p["threadId"] != thread_id {
            continue;
        }
        if method == "turn/started" {
            let new = p["turn"]["id"].as_str().ok_or("Missing started turn ID")?;
            if turn_id.as_deref().is_some_and(|old| old != new) {
                return Err("Unexpected turn notification".into());
            }
            turn_id = Some(new.into());
            say(app, &o.id, "status", "Agent working…");
            continue;
        }
        if method == "turn/completed"
            && p["turn"]["id"].as_str() == turn_id.as_deref()
            && turn_id.is_some()
        {
            for (token, v) in approval.decline_all() {
                let _ = wire.send(v);
                say(app, &o.id, "approval_closed", &token)
            }
            let status = p["turn"]["status"].as_str().unwrap_or("unknown");
            say(app, &o.id, "status", &format!("Turn {status}"));
            return if status == "completed" || status == "interrupted" {
                Ok(())
            } else {
                Err("Turn ended unsuccessfully; no retry sent.".into())
            };
        }
        if p["turnId"].as_str() != turn_id.as_deref() || turn_id.is_none() {
            continue;
        }
        match method {
            "item/started" => approval.note_item(&p["item"]),
            "item/agentMessage/delta" => {
                if let Some((item, text)) = messages.delta(p) {
                    let mut ev = AgentEvent::new(&o.id, "delta", &text);
                    ev.item_id = Some(item);
                    emit(app, ev)
                }
            }
            "item/completed" => {
                if let Some((item, text)) = messages.completed(&p["item"]) {
                    let mut ev = AgentEvent::new(&o.id, "message", &text);
                    ev.item_id = Some(item);
                    emit(app, ev)
                }
            }
            _ => {}
        }
    }
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn model_catalog_exposes_only_advertised_efforts() {
        let models = parse_models(&serde_json::json!({"data":[{"model":"test-model","displayName":"Test","isDefault":true,"supportedReasoningEfforts":[{"reasoningEffort":"low"},{"reasoningEffort":"high"}]},{"model":"hidden","hidden":true}]})).unwrap();
        assert_eq!(models.len(), 1);
        assert_eq!(models[0].efforts, vec!["low", "high"]);
    }
    #[test]
    #[ignore = "Requires installed official Codex CLI; isolated handshake only"]
    fn passive_cli_handshake() {
        let home = tempfile::tempdir().unwrap();
        let mut command = Command::new(codex_binary().expect("Official Codex CLI not installed"));
        command.env_clear();
        for key in [
            "PATH",
            "SystemRoot",
            "WINDIR",
            "ComSpec",
            "PATHEXT",
            "TEMP",
            "TMP",
        ] {
            if let Some(value) = env::var_os(key) {
                command.env(key, value);
            }
        }
        command.env("CODEX_HOME", home.path());
        let w = Wire::spawn(home.path(), command).unwrap();
        w.handshake(&AtomicBool::new(false)).unwrap();
        drop(w);
        // No account/read, model/list, thread/start, or turn/start operations.
    }
    #[test]
    fn full_mock_wire_lifecycle() {
        let temp = tempfile::tempdir().unwrap();
        let src = temp.path().join("mock.rs");
        std::fs::write(&src, include_str!("../fixtures/mock_codex.rs")).unwrap();
        let bin = temp
            .path()
            .join(if cfg!(windows) { "mock.exe" } else { "mock" });
        let output = Command::new("rustc")
            .arg("--edition=2021")
            .arg(&src)
            .arg("-o")
            .arg(&bin)
            .output()
            .unwrap();
        assert!(output.status.success(), "Synthetic mock compiler failed");
        let cancel = AtomicBool::new(false);
        let wire = Wire::spawn(temp.path(), Command::new(&bin)).unwrap();
        let next = |w: &Wire| {
            let until = Instant::now() + Duration::from_secs(5);
            loop {
                assert!(Instant::now() < until);
                if let Some(v) = w.next().unwrap() {
                    break v;
                }
            }
        };
        wire.handshake(&cancel).unwrap();
        wire.send(proto::thread_request("test-root", None, None, false))
            .unwrap();
        let thread = wire
            .await_response(2, Duration::from_secs(5), &cancel)
            .unwrap();
        assert_eq!(thread["thread"]["id"], "mock-thread");
        wire.send(proto::turn_request(
            "test-root",
            "mock-thread",
            "mock prompt",
            false,
            None,
            None,
        ))
        .unwrap();
        assert_eq!(
            wire.await_response(3, Duration::from_secs(5), &cancel)
                .unwrap()["turn"]["id"],
            "t"
        );
        assert_eq!(next(&wire)["method"], "turn/started");
        let mut messages = proto::Messages::default();
        let delta = next(&wire);
        assert_eq!(messages.delta(&delta["params"]).unwrap().1, "Hello");
        let mut approvals = proto::ApprovalBook::default();
        let req = next(&wire);
        let a = approvals.receive(&req).unwrap();
        assert!(a.allow);
        wire.send(approvals.decide(&a.token, "decline").unwrap())
            .unwrap();
        let completed = next(&wire);
        assert_eq!(
            messages.completed(&completed["params"]["item"]).unwrap().1,
            "Hello after decline"
        );
        assert_eq!(next(&wire)["params"]["turn"]["status"], "completed");
        drop(wire);
        // A new child process resumes the selected provider ID; previous approval token cannot leak.
        let second = Wire::spawn(temp.path(), Command::new(&bin)).unwrap();
        second.handshake(&cancel).unwrap();
        second
            .send(proto::thread_request(
                "test-root",
                Some("mock-thread"),
                None,
                false,
            ))
            .unwrap();
        let res = second
            .await_response(2, Duration::from_secs(5), &cancel)
            .unwrap();
        assert_eq!(
            proto::history(&res),
            vec![("message".into(), "Prior message".into())]
        );
        second.send(proto::thread_read("mock-thread")).unwrap();
        let read = second
            .await_response(2, Duration::from_secs(5), &cancel)
            .unwrap();
        assert_eq!(
            proto::history(&read),
            vec![("message".into(), "Prior message".into())]
        );
        second
            .send(proto::turn_request(
                "test-root",
                "mock-thread",
                "next",
                false,
                None,
                None,
            ))
            .unwrap();
        second
            .await_response(3, Duration::from_secs(5), &cancel)
            .unwrap();
        assert_eq!(next(&second)["method"], "turn/started");
        second.send(proto::interrupt("mock-thread", "t")).unwrap();
        assert_eq!(next(&second)["id"], 4);
        assert_eq!(next(&second)["params"]["turn"]["status"], "interrupted");
    }

    #[test]
    fn bounded_transport_frames() {
        let mut r = BufReader::new(&b"{\"id\":1}\n{\"id\":2}\n"[..]);
        assert_eq!(read_frame(&mut r).unwrap().unwrap(), b"{\"id\":1}\n");
        assert!(read_frame(&mut r).unwrap().is_some());
        assert!(read_frame(&mut r).unwrap().is_none());
        let oversized = vec![b'x'; proto::MAX_FRAME + 1];
        assert!(read_frame(&mut BufReader::new(&oversized[..])).is_err());
    }
    #[test]
    fn truncated_frame_rejected() {
        assert!(read_frame(&mut BufReader::new(&b"{\"id\":1"[..])).is_err())
    }
}
