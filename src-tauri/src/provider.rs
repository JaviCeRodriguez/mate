use serde::Serialize;
use std::{
    env,
    io::{BufRead, BufReader, Write},
    path::{Path, PathBuf},
    process::{Command, Stdio},
    sync::{
        atomic::{AtomicBool, Ordering},
        Arc,
    },
    thread,
    time::Duration,
};
use tauri::{AppHandle, Emitter};

#[derive(Clone, Serialize)]
pub struct Provider {
    pub id: String,
    pub installed: bool,
    pub runnable: bool,
}
fn find_executable(name: &str) -> Option<PathBuf> {
    env::var_os("PATH")
        .into_iter()
        .flat_map(|p| env::split_paths(&p).collect::<Vec<_>>())
        .find_map(|dir| {
            #[cfg(windows)]
            let candidates = [dir.join(format!("{name}.exe"))];
            #[cfg(not(windows))]
            let candidates = [dir.join(name)];
            candidates.into_iter().find(|p| p.is_file())
        })
}
fn codex_binary() -> Option<PathBuf> {
    if let Some(path) = find_executable("codex") {
        return Some(path);
    }
    #[cfg(windows)]
    {
        // Official npm Windows package includes a native binary. Do not execute .cmd through a shell.
        let arch = match std::env::consts::ARCH {
            "x86_64" => ("x64", "x86_64"),
            "aarch64" => ("arm64", "aarch64"),
            _ => return None,
        };
        let dirs = env::var_os("PATH")
            .into_iter()
            .flat_map(|p| env::split_paths(&p).collect::<Vec<_>>());
        for base in dirs {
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
            runnable: false,
        },
    ]
}
#[derive(Clone, Serialize)]
struct AgentEvent {
    run_id: String,
    kind: String,
    text: String,
}
fn emit(app: &AppHandle, id: &str, kind: &str, text: &str) {
    let _ = app.emit(
        "mate-agent",
        AgentEvent {
            run_id: id.to_owned(),
            kind: kind.to_owned(),
            text: text.to_owned(),
        },
    );
}
pub fn codex_args() -> [&'static str; 7] {
    [
        "exec",
        "--sandbox",
        "read-only",
        "--skip-git-repo-check",
        "--json",
        "--ephemeral",
        "-",
    ]
}
pub fn run(app: AppHandle, root: &Path, prompt: String, id: String, cancel: Arc<AtomicBool>) {
    let result = run_inner(&app, root, prompt, &id, &cancel);
    if let Err(e) = result {
        emit(&app, &id, "error", &e);
    }
    emit(&app, &id, "end", "");
}
fn run_inner(
    app: &AppHandle,
    root: &Path,
    prompt: String,
    id: &str,
    cancel: &Arc<AtomicBool>,
) -> Result<(), String> {
    let binary = codex_binary().ok_or("Install Codex and sign in with its official CLI first")?;
    // Input over stdin, never a shell or command-line interpolation.
    let mut child = Command::new(binary)
        .args(codex_args())
        .current_dir(root)
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .spawn()
        .map_err(|e| e.to_string())?;
    if let Some(mut stdin) = child.stdin.take() {
        if let Err(e) = stdin.write_all(prompt.as_bytes()) {
            let _ = child.kill();
            let _ = child.wait();
            return Err(e.to_string());
        }
    }
    let stdout = child.stdout.take().ok_or("stdout unavailable")?;
    let stderr = child.stderr.take().ok_or("stderr unavailable")?;
    let a = app.clone();
    let i = id.to_owned();
    let output = thread::spawn(move || {
        for text in BufReader::new(stdout).lines().map_while(Result::ok) {
            let value = serde_json::from_str::<serde_json::Value>(&text);
            if let Ok(v) = value {
                if v["type"] == "item.completed" && v["item"]["type"] == "agent_message" {
                    if let Some(message) = v["item"]["text"].as_str() {
                        emit(
                            &a,
                            &i,
                            "message",
                            &message.chars().take(30000).collect::<String>(),
                        );
                    }
                } else if v["type"] == "error" || v["type"] == "turn.failed" {
                    emit(
                        &a,
                        &i,
                        "error",
                        "Provider reported an error. Check CLI login and usage limits.",
                    );
                } else if v["type"] == "item.started" {
                    emit(&a, &i, "status", "Agent working…");
                }
            }
        }
    });
    // Consume stderr but never surface or persist potential credentials/debug internals.
    let errors = thread::spawn(
        move || {
            for _ in BufReader::new(stderr).lines().map_while(Result::ok) {}
        },
    );
    loop {
        if cancel.load(Ordering::Acquire) {
            let _ = child.kill();
            let _ = child.wait();
            emit(app, id, "status", "Cancelled");
            break;
        }
        match child.try_wait().map_err(|e| e.to_string())? {
            Some(status) => {
                if !status.success() {
                    emit(
                        app,
                        id,
                        "error",
                        "Codex exited unsuccessfully. Verify its official login and configuration.",
                    );
                }
                break;
            }
            None => thread::sleep(Duration::from_millis(80)),
        }
    }
    let _ = output.join();
    let _ = errors.join();
    Ok(())
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn fixed_read_only_args() {
        let args = codex_args();
        assert!(args.contains(&"read-only"));
        assert_eq!(args.last(), Some(&"-"));
        assert!(!args.iter().any(|s| s.contains("danger")));
    }
}
