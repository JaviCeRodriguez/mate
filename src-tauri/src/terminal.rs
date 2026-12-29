use crate::{
    herdr,
    provider::{find_executable, Control},
};
use portable_pty::{native_pty_system, CommandBuilder, PtySize};
use serde::Serialize;
use std::{
    io::{Read, Write},
    path::Path,
    sync::{
        atomic::{AtomicBool, Ordering},
        mpsc::{self, Receiver},
    },
    thread,
    time::{Duration, Instant},
};
use tauri::{AppHandle, Emitter, Manager};
#[derive(Clone, Serialize)]
struct TerminalEvent {
    run_id: String,
    kind: String,
    data: Vec<u8>,
    text: String,
}
fn emit(app: &AppHandle, id: &str, kind: &str, data: Vec<u8>, text: &str) {
    let _ = app.emit(
        "mate-terminal",
        TerminalEvent {
            run_id: id.into(),
            kind: kind.into(),
            data,
            text: text.into(),
        },
    );
}
fn size(rows: u16, cols: u16) -> PtySize {
    PtySize {
        rows: rows.clamp(5, 200),
        cols: cols.clamp(20, 400),
        pixel_width: 0,
        pixel_height: 0,
    }
}
pub fn run(
    app: &AppHandle,
    root: &Path,
    id: &str,
    cancel: &AtomicBool,
    control: Receiver<Control>,
) {
    let Some(program) = find_executable("claude") else {
        emit(
            app,
            id,
            "error",
            vec![],
            "Install the official Claude Code CLI first",
        );
        return;
    };
    let result = match herdr::selected_binary() {
        Ok(Some(binary)) => {
            let candidate = app
                .path()
                .app_data_dir()
                .map_err(|e| e.to_string())
                .and_then(|data| {
                    let config = herdr::Config {
                        binary,
                        state_home: data.join("herdr-state"),
                        config_home: data.join("herdr-config"),
                        session: "mate".into(),
                    };
                    herdr::preflight(&config, cancel)?;
                    Ok(config)
                });
            match candidate {
                Ok(config) => {
                    emit(app, id, "backend", vec![], "herdr-core");
                    herdr::run_program(
                        &config,
                        root,
                        &program,
                        &[],
                        cancel,
                        control,
                        |kind, bytes, text| {
                            emit(app, id, kind, bytes, text);
                        },
                    )
                }
                Err(reason) => {
                    if cancel.load(Ordering::Acquire) {
                        return emit(app, id, "status", vec![], "Terminal launch cancelled");
                    }
                    emit(
                        app,
                        id,
                        "status",
                        vec![],
                        &format!("herdr-core preflight failed: {reason}; using native PTY"),
                    );
                    emit(app, id, "backend", vec![], "Native PTY");
                    run_inner(app, root, id, cancel, control)
                }
            }
        }
        Ok(None) => {
            emit(app, id, "backend", vec![], "Native PTY");
            run_inner(app, root, id, cancel, control)
        }
        Err(reason) => {
            if cancel.load(Ordering::Acquire) {
                return emit(app, id, "status", vec![], "Terminal launch cancelled");
            }
            emit(
                app,
                id,
                "status",
                vec![],
                &format!("herdr-core unavailable: {reason}; using native PTY"),
            );
            emit(app, id, "backend", vec![], "Native PTY");
            run_inner(app, root, id, cancel, control)
        }
    };
    if let Err(e) = result {
        emit(app, id, "error", vec![], &e)
    }
}
pub fn end(app: &AppHandle, id: &str) {
    emit(app, id, "end", vec![], "")
}
fn run_inner(
    app: &AppHandle,
    root: &Path,
    id: &str,
    cancel: &AtomicBool,
    control: Receiver<Control>,
) -> Result<(), String> {
    // Official binary only. No bundled CLI, shell interpolation, login interception, or token storage.
    let binary = find_executable("claude").ok_or("Install the official Claude Code CLI first")?;
    let pair = native_pty_system()
        .openpty(size(25, 100))
        .map_err(|_| "Could not open a native PTY")?;
    let mut cmd = CommandBuilder::new(binary);
    cmd.cwd(root);
    let mut reader = pair
        .master
        .try_clone_reader()
        .map_err(|_| "Could not read terminal")?;
    let mut writer = pair
        .master
        .take_writer()
        .map_err(|_| "Could not write terminal")?;
    let mut child = pair
        .slave
        .spawn_command(cmd)
        .map_err(|_| "Could not launch official Claude Code")?;
    drop(pair.slave);
    let (output, rx) = mpsc::sync_channel::<Vec<u8>>(16);
    let (input, writer_rx) = mpsc::sync_channel::<Vec<u8>>(16);
    thread::spawn(move || {
        let mut buf = [0u8; 4096];
        loop {
            match reader.read(&mut buf) {
                Ok(n) if n > 0 => {
                    if output.send(buf[..n].to_vec()).is_err() {
                        break;
                    }
                }
                _ => break,
            }
        }
    });
    thread::spawn(move || {
        for bytes in writer_rx {
            if writer
                .write_all(&bytes)
                .and_then(|_| writer.flush())
                .is_err()
            {
                break;
            }
        }
    });
    emit(
        app,
        id,
        "ready",
        vec![],
        "Official Claude Code terminal started",
    );
    let started = Instant::now();
    let mut result = Ok(());
    loop {
        if cancel.load(Ordering::Acquire) || started.elapsed() > Duration::from_secs(60 * 60 * 8) {
            let _ = child.kill();
            emit(app, id, "status", vec![], "Terminal closed");
            break;
        }
        for _ in 0..16 {
            match control.try_recv() {
                Ok(Control::TerminalInput { data }) => {
                    if input.try_send(data).is_err() {
                        result = Err("Terminal input queue full or closed".into());
                        break;
                    }
                }
                Ok(Control::TerminalCredit { .. }) => {}
                Ok(Control::TerminalResize { rows, cols }) => {
                    let _ = pair.master.resize(size(rows, cols));
                }
                Ok(Control::TerminalDetach) => {
                    cancel.store(true, Ordering::Release);
                    break;
                }
                Ok(Control::Approval { .. }) => {}
                Err(_) => break,
            }
        }
        if result.is_err() {
            let _ = child.kill();
            break;
        }
        match rx.recv_timeout(Duration::from_millis(20)) {
            Ok(bytes) => emit(app, id, "data", bytes, ""),
            Err(mpsc::RecvTimeoutError::Timeout) => {}
            Err(_) => break,
        }
        match child.try_wait() {
            Ok(Some(status)) => {
                for bytes in rx.try_iter().take(32) {
                    emit(app, id, "data", bytes, "")
                }
                emit(
                    app,
                    id,
                    "status",
                    vec![],
                    &format!("Claude Code exited ({})", status.exit_code()),
                );
                break;
            }
            Ok(None) => {}
            Err(_) => {
                result = Err("Terminal process status unknown".into());
                let _ = child.kill();
                break;
            }
        }
    }
    drop(input);
    let _ = child.kill();
    drop(pair.master);
    let _ = child.wait();
    result
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn pty_mock_native_output() {
        let pair = native_pty_system().openpty(size(25, 80)).unwrap();
        #[cfg(windows)]
        let mut cmd =
            CommandBuilder::new(std::env::var_os("ComSpec").unwrap_or_else(|| "cmd.exe".into()));
        #[cfg(windows)]
        {
            cmd.args(["/D", "/Q", "/K", "echo MATE_PTY_SMOKE"]);
        }
        #[cfg(not(windows))]
        let mut cmd = CommandBuilder::new("/bin/sh");
        #[cfg(not(windows))]
        {
            cmd.args(["-c", "printf MATE_PTY_SMOKE"]);
        }
        let mut child = pair.slave.spawn_command(cmd).unwrap();
        drop(pair.slave);
        let mut reader = pair.master.try_clone_reader().unwrap();
        let writer = std::sync::Arc::new(std::sync::Mutex::new(pair.master.take_writer().unwrap()));
        let reply = writer.clone();
        let (tx, rx) = mpsc::channel();
        thread::spawn(move || {
            let mut buf = [0u8; 4096];
            let mut seen = Vec::new();
            let mut responded = false;
            while let Ok(n) = reader.read(&mut buf) {
                if n == 0 {
                    break;
                }
                seen.extend_from_slice(&buf[..n]);
                // Windows ConPTY asks for cursor position before emitting shell output.
                // Emulate xterm's standard Device Status Report response.
                if !responded && seen.windows(4).any(|w| w == b"\x1b[6n") {
                    responded = true;
                    let _ = reply.lock().unwrap().write_all(b"\x1b[1;1R");
                }
                if String::from_utf8_lossy(&seen).contains("MATE_PTY_SMOKE") {
                    let _ = tx.send(true);
                    return;
                }
                if seen.len() > 65536 {
                    break;
                }
            }
            let _ = tx.send(false);
        });
        let result = rx.recv_timeout(Duration::from_secs(10));
        let _ = child.kill();
        drop(writer);
        drop(pair.master);
        let _ = child.wait();
        assert!(result.unwrap());
    }
    #[test]
    fn pty_size_limits() {
        let s = size(0, 1000);
        assert_eq!(s.rows, 5);
        assert_eq!(s.cols, 400);
    }
}
