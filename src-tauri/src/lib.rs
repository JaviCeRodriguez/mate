mod herdr;
mod palette_io;
mod projects;
mod protocol;
mod provider;
mod runtime;
mod sessions;
mod terminal;
mod workspace;
#[cfg(test)]
mod root_switch_tests {
    use super::*;

    #[test]
    fn active_run_blocks_project_switch() {
        let state = MateState::default();
        let (sender, _receiver) = mpsc::sync_channel(1);
        *state.run.lock().unwrap() = Some(provider::RunControl {
            id: "test".into(),
            cancel: Arc::new(AtomicBool::new(false)),
            sender,
            terminal: false,
        });
        assert!(activate_root(&state, PathBuf::from("blocked")).is_err());
        assert!(state.root.lock().unwrap().is_none());
    }

    #[test]
    fn full_control_queue_still_delivers_window_detach() {
        let (sender, receiver) = mpsc::sync_channel(1);
        sender
            .send(provider::Control::TerminalInput { data: vec![1] })
            .unwrap();
        let worker = queue_window_detach(sender);
        assert!(matches!(
            receiver.recv_timeout(Duration::from_secs(1)).unwrap(),
            provider::Control::TerminalInput { .. }
        ));
        assert!(matches!(
            receiver.recv_timeout(Duration::from_secs(1)).unwrap(),
            provider::Control::TerminalDetach
        ));
        worker.join().unwrap();
    }
}
use serde::Serialize;
use std::{
    path::PathBuf,
    sync::{
        atomic::{AtomicBool, Ordering},
        mpsc, Arc, Mutex,
    },
    time::Duration,
};
use tauri::{AppHandle, Manager, State};
use tauri_plugin_dialog::DialogExt;
#[derive(Default)]
struct MateState {
    root: Mutex<Option<PathBuf>>,
    run: Arc<Mutex<Option<provider::RunControl>>>,
}
fn root(state: &MateState) -> Result<PathBuf, String> {
    state
        .root
        .lock()
        .map_err(|e| e.to_string())?
        .clone()
        .ok_or("Open a workspace first".into())
}
fn activate_root(state: &MateState, selected: PathBuf) -> Result<(), String> {
    let active = state.run.lock().map_err(|e| e.to_string())?;
    if active.is_some() {
        return Err("Stop active provider before switching projects".into());
    }
    *state.root.lock().map_err(|e| e.to_string())? = Some(selected);
    Ok(())
}
fn storage(app: &AppHandle) -> Result<PathBuf, String> {
    Ok(app
        .path()
        .app_data_dir()
        .map_err(|e| e.to_string())?
        .join("sessions"))
}
fn project_storage(app: &AppHandle) -> Result<PathBuf, String> {
    Ok(app
        .path()
        .app_data_dir()
        .map_err(|e| e.to_string())?
        .join("projects"))
}
#[derive(Serialize)]
struct WorkspaceInfo {
    name: String,
}
#[tauri::command]
async fn open_workspace(app: AppHandle) -> Result<Option<WorkspaceInfo>, String> {
    let (sender, receiver) = mpsc::channel();
    app.dialog().file().pick_folder(move |picked| {
        let _ = sender.send(picked);
    });
    let picked = tauri::async_runtime::spawn_blocking(move || receiver.recv())
        .await
        .map_err(|e| e.to_string())?
        .map_err(|e| e.to_string())?;
    let Some(path) = picked else { return Ok(None) };
    let folder = path.into_path().map_err(|e| e.to_string())?;
    let selected = workspace::canonical_root(&folder)?;
    let state = app.state::<MateState>();
    let name = selected
        .file_name()
        .map(|n| n.to_string_lossy().into_owned())
        .unwrap_or_else(|| "Workspace".into());
    activate_root(&state, selected.clone())?;
    if let Ok(dir) = project_storage(&app) {
        let _ = projects::remember(&dir, &selected);
    }
    Ok(Some(WorkspaceInfo { name }))
}
#[tauri::command]
async fn create_project(app: AppHandle, name: String) -> Result<Option<WorkspaceInfo>, String> {
    if name.len() > 80 {
        return Err("Project name is too long".into());
    }
    workspace::validate_component(&name)?;
    let (sender, receiver) = mpsc::channel();
    app.dialog().file().pick_folder(move |picked| {
        let _ = sender.send(picked);
    });
    let picked = tauri::async_runtime::spawn_blocking(move || receiver.recv())
        .await
        .map_err(|e| e.to_string())?
        .map_err(|e| e.to_string())?;
    let Some(path) = picked else { return Ok(None) };
    let parent = path.into_path().map_err(|e| e.to_string())?;
    let state = app.state::<MateState>();
    let active = state.run.lock().map_err(|e| e.to_string())?;
    if active.is_some() {
        return Err("Stop active provider before switching projects".into());
    }
    let selected = projects::create_under(&parent, &name)?;
    *state.root.lock().map_err(|e| e.to_string())? = Some(selected.clone());
    drop(active);
    if let Ok(dir) = project_storage(&app) {
        let _ = projects::remember(&dir, &selected);
    }
    Ok(Some(WorkspaceInfo { name }))
}
#[tauri::command]
fn open_empty_workspace(app: AppHandle, state: State<MateState>) -> Result<WorkspaceInfo, String> {
    let active = state.run.lock().map_err(|e| e.to_string())?;
    if active.is_some() {
        return Err("Stop active provider before switching projects".into());
    }
    let base = app
        .path()
        .app_data_dir()
        .map_err(|e| e.to_string())?
        .join("untitled-workspaces");
    std::fs::create_dir_all(&base).map_err(|e| e.to_string())?;
    let selected = tempfile::Builder::new()
        .prefix("untitled-")
        .tempdir_in(&base)
        .map_err(|e| e.to_string())?
        .keep();
    *state.root.lock().map_err(|e| e.to_string())? = Some(selected);
    Ok(WorkspaceInfo {
        name: "No project".into(),
    })
}
#[tauri::command]
async fn import_palette(app: AppHandle) -> Result<Option<String>, String> {
    let (sender, receiver) = mpsc::channel();
    app.dialog()
        .file()
        .add_filter("JSON", &["json"])
        .pick_file(move |picked| {
            let _ = sender.send(picked);
        });
    let picked = tauri::async_runtime::spawn_blocking(move || receiver.recv())
        .await
        .map_err(|e| e.to_string())?
        .map_err(|e| e.to_string())?;
    let Some(path) = picked else { return Ok(None) };
    Ok(Some(palette_io::read(
        &path.into_path().map_err(|e| e.to_string())?,
    )?))
}
#[tauri::command]
async fn export_palette(app: AppHandle, content: String) -> Result<bool, String> {
    let (sender, receiver) = mpsc::channel();
    app.dialog()
        .file()
        .add_filter("JSON", &["json"])
        .set_file_name("mate-palette.json")
        .save_file(move |picked| {
            let _ = sender.send(picked);
        });
    let picked = tauri::async_runtime::spawn_blocking(move || receiver.recv())
        .await
        .map_err(|e| e.to_string())?
        .map_err(|e| e.to_string())?;
    let Some(path) = picked else { return Ok(false) };
    palette_io::write(&path.into_path().map_err(|e| e.to_string())?, &content)?;
    Ok(true)
}
#[tauri::command]
fn list_recent_projects(app: AppHandle) -> Result<Vec<projects::ProjectInfo>, String> {
    projects::list(&project_storage(&app)?)
}
#[tauri::command]
fn open_recent_project(
    app: AppHandle,
    state: State<MateState>,
    id: String,
) -> Result<WorkspaceInfo, String> {
    let selected = projects::open(&project_storage(&app)?, &id)?;
    let name = selected
        .file_name()
        .map(|n| n.to_string_lossy().into_owned())
        .unwrap_or_else(|| "Project".into());
    activate_root(&state, selected.clone())?;
    if let Ok(dir) = project_storage(&app) {
        let _ = projects::remember(&dir, &selected);
    }
    Ok(WorkspaceInfo { name })
}
#[tauri::command]
fn list_files(state: State<MateState>, relative: String) -> Result<Vec<workspace::Entry>, String> {
    workspace::list(&root(&state)?, &relative)
}
#[tauri::command]
fn search_files(
    state: State<MateState>,
    query: String,
) -> Result<Vec<workspace::SearchHit>, String> {
    workspace::search(&root(&state)?, &query)
}
#[tauri::command]
fn read_file(state: State<MateState>, relative: String) -> Result<String, String> {
    workspace::read(&root(&state)?, &relative)
}
#[tauri::command]
fn create_file(state: State<MateState>, relative: String) -> Result<(), String> {
    workspace::create(&root(&state)?, &relative)
}
#[tauri::command]
fn create_directory(state: State<MateState>, relative: String) -> Result<(), String> {
    workspace::create_dir(&root(&state)?, &relative)
}
#[tauri::command]
fn remove_directory(state: State<MateState>, relative: String) -> Result<(), String> {
    workspace::remove_dir(&root(&state)?, &relative)
}
#[tauri::command]
fn move_entry(state: State<MateState>, from: String, to: String) -> Result<(), String> {
    workspace::move_entry(&root(&state)?, &from, &to)
}
#[tauri::command]
fn save_file(
    state: State<MateState>,
    relative: String,
    original: String,
    content: String,
) -> Result<(), String> {
    workspace::save(&root(&state)?, &relative, &original, &content)
}
#[tauri::command]
fn delete_file(
    state: State<MateState>,
    relative: String,
    confirmation: String,
) -> Result<(), String> {
    workspace::delete(&root(&state)?, &relative, &confirmation)
}
#[tauri::command]
fn get_providers() -> Vec<provider::Provider> {
    provider::providers()
}
#[tauri::command]
fn list_sessions(app: AppHandle) -> Result<Vec<sessions::SessionInfo>, String> {
    Ok(sessions::list_all(&storage(&app)?))
}
#[tauri::command]
fn open_saved_session(
    app: AppHandle,
    state: State<MateState>,
    id: String,
) -> Result<WorkspaceInfo, String> {
    let selected = sessions::root_for_session(&storage(&app)?, &id)?;
    let scratch = app
        .path()
        .app_data_dir()
        .map_err(|e| e.to_string())?
        .join("untitled-workspaces");
    let empty = scratch
        .canonicalize()
        .is_ok_and(|base| selected.starts_with(base));
    let name = if empty {
        "No project".into()
    } else {
        selected
            .file_name()
            .map(|n| n.to_string_lossy().into_owned())
            .unwrap_or_else(|| "Project".into())
    };
    activate_root(&state, selected.clone())?;
    if !empty {
        if let Ok(dir) = project_storage(&app) {
            let _ = projects::remember(&dir, &selected);
        }
    }
    Ok(WorkspaceInfo { name })
}
#[tauri::command]
fn update_session(
    app: AppHandle,
    id: String,
    title: Option<String>,
    status: Option<sessions::SessionStatus>,
    archived: Option<bool>,
) -> Result<sessions::SessionInfo, String> {
    sessions::update(&storage(&app)?, &id, title.as_deref(), status, archived)
}
#[tauri::command]
async fn discover_models(app: AppHandle) -> Result<Vec<provider::Model>, String> {
    let state = app.state::<MateState>();
    let cancel = Arc::new(AtomicBool::new(false));
    let (tx, _rx) = mpsc::sync_channel(1);
    let stored = state.run.clone();
    let folder;
    {
        let mut active = stored.lock().map_err(|e| e.to_string())?;
        if active.is_some() {
            return Err("Stop active provider first".into());
        }
        folder = root(&state)?;
        *active = Some(provider::RunControl {
            id: "model-discovery".into(),
            cancel: cancel.clone(),
            sender: tx,
            terminal: false,
        });
    }
    let result = tauri::async_runtime::spawn_blocking(move || provider::models(&folder, &cancel))
        .await
        .map_err(|e| e.to_string());
    if let Ok(mut active) = stored.lock() {
        *active = None;
    }
    result?
}
#[tauri::command]
async fn read_session_history(
    app: AppHandle,
    id: String,
) -> Result<Vec<provider::HistoryMessage>, String> {
    let state = app.state::<MateState>();
    let dir = storage(&app)?;
    let cancel = Arc::new(AtomicBool::new(false));
    let (tx, _rx) = mpsc::sync_channel(1);
    let stored = state.run.clone();
    let folder;
    {
        let mut active = stored.lock().map_err(|e| e.to_string())?;
        if active.is_some() {
            return Err("Stop active provider first".into());
        }
        folder = root(&state)?;
        *active = Some(provider::RunControl {
            id: "history-read".into(),
            cancel: cancel.clone(),
            sender: tx,
            terminal: false,
        });
    }
    let result = tauri::async_runtime::spawn_blocking(move || {
        provider::read_history(&folder, &dir, &id, &cancel)
    })
    .await
    .map_err(|e| e.to_string());
    if let Ok(mut active) = stored.lock() {
        *active = None;
    }
    result?
}
#[tauri::command]
#[allow(clippy::too_many_arguments)] // Tauri's typed command mirrors the existing IPC contract.
fn start_agent(
    app: AppHandle,
    state: State<MateState>,
    prompt: String,
    run_id: String,
    session_id: Option<String>,
    model: Option<String>,
    effort: Option<String>,
    writable: bool,
) -> Result<(), String> {
    if prompt.trim().is_empty()
        || prompt.len() > 32000
        || !sessions::valid_id(&run_id)
        || session_id
            .as_ref()
            .is_some_and(|id| !sessions::valid_id(id))
        || model
            .as_ref()
            .is_some_and(|m| m.is_empty() || m.len() > 128)
        || effort.as_ref().is_some_and(|e| {
            e.is_empty()
                || e.len() > 32
                || !e
                    .bytes()
                    .all(|c| c.is_ascii_alphanumeric() || c == b'-' || c == b'_')
        })
    {
        return Err("Invalid prompt, model or session ID".into());
    }
    let mut active = state.run.lock().map_err(|e| e.to_string())?;
    if active.is_some() {
        return Err("A provider is already running".into());
    }
    let folder = root(&state)?;
    let dir = storage(&app)?;
    let cancel = Arc::new(AtomicBool::new(false));
    let (tx, rx) = mpsc::sync_channel(16);
    *active = Some(provider::RunControl {
        id: run_id.clone(),
        cancel: cancel.clone(),
        sender: tx,
        terminal: false,
    });
    drop(active);
    let stored = state.run.clone();
    let id = run_id.clone();
    std::thread::spawn(move || {
        provider::run(
            app.clone(),
            &folder,
            &dir,
            provider::RunOptions {
                id: run_id,
                session_id,
                prompt,
                model,
                effort,
                writable,
            },
            cancel,
            rx,
        );
        if let Ok(mut active) = stored.lock() {
            *active = None;
        }
        provider::end(&app, &id);
    });
    Ok(())
}
#[tauri::command]
fn approve_agent(
    state: State<MateState>,
    run_id: String,
    token: String,
    decision: String,
) -> Result<(), String> {
    if token.len() > 60 || !matches!(decision.as_str(), "accept" | "decline" | "cancel") {
        return Err("Invalid approval response".into());
    }
    let active = state.run.lock().map_err(|e| e.to_string())?;
    let run = active
        .as_ref()
        .filter(|r| r.id == run_id && !r.terminal)
        .ok_or("Approval session is no longer active")?;
    run.sender
        .try_send(provider::Control::Approval { token, decision })
        .map_err(|_| "Approval queue unavailable".into())
}
#[tauri::command]
fn cancel_agent(state: State<MateState>) -> Result<(), String> {
    if let Some(run) = state.run.lock().map_err(|e| e.to_string())?.as_ref() {
        run.cancel.store(true, Ordering::Release)
    }
    Ok(())
}

#[tauri::command]
fn start_terminal(app: AppHandle, state: State<MateState>, run_id: String) -> Result<(), String> {
    if !sessions::valid_id(&run_id) {
        return Err("Invalid terminal ID".into());
    }
    let mut active = state.run.lock().map_err(|e| e.to_string())?;
    if active.is_some() {
        return Err("Stop active provider first".into());
    }
    let folder = root(&state)?;
    let cancel = Arc::new(AtomicBool::new(false));
    let (tx, rx) = mpsc::sync_channel(32);
    *active = Some(provider::RunControl {
        id: run_id.clone(),
        cancel: cancel.clone(),
        sender: tx,
        terminal: true,
    });
    drop(active);
    let stored = state.run.clone();
    std::thread::spawn(move || {
        terminal::run(&app, &folder, &run_id, &cancel, rx);
        if let Ok(mut active) = stored.lock() {
            *active = None;
        }
        terminal::end(&app, &run_id);
    });
    Ok(())
}
#[tauri::command]
fn terminal_input(state: State<MateState>, run_id: String, data: String) -> Result<(), String> {
    if data.len() > 65536 {
        return Err("Terminal input too large".into());
    }
    let active = state.run.lock().map_err(|e| e.to_string())?;
    let run = active
        .as_ref()
        .filter(|r| r.id == run_id && r.terminal)
        .ok_or("Terminal no longer active")?;
    run.sender
        .try_send(provider::Control::TerminalInput {
            data: data.into_bytes(),
        })
        .map_err(|_| "Terminal queue full or closed".into())
}

#[tauri::command]
fn terminal_credit(state: State<MateState>, run_id: String, bytes: u32) -> Result<(), String> {
    if bytes == 0 || bytes > 512 * 1024 {
        return Err("Invalid terminal credit".into());
    }
    let active = state.run.lock().map_err(|e| e.to_string())?;
    let run = active
        .as_ref()
        .filter(|r| r.id == run_id && r.terminal)
        .ok_or("Terminal no longer active")?;
    run.sender
        .try_send(provider::Control::TerminalCredit { bytes })
        .map_err(|_| "Terminal queue full or closed".into())
}
#[tauri::command]
fn terminal_resize(
    state: State<MateState>,
    run_id: String,
    rows: u16,
    cols: u16,
) -> Result<(), String> {
    let active = state.run.lock().map_err(|e| e.to_string())?;
    let run = active
        .as_ref()
        .filter(|r| r.id == run_id && r.terminal)
        .ok_or("Terminal no longer active")?;
    run.sender
        .try_send(provider::Control::TerminalResize { rows, cols })
        .map_err(|_| "Terminal queue full or closed".into())
}

#[tauri::command]
fn terminal_stop(state: State<MateState>, run_id: String) -> Result<(), String> {
    let active = state.run.lock().map_err(|e| e.to_string())?;
    if let Some(run) = active.as_ref().filter(|r| r.id == run_id && r.terminal) {
        run.cancel.store(true, Ordering::Release);
    }
    Ok(())
}

#[tauri::command]
fn terminal_detach(state: State<MateState>, run_id: String) -> Result<(), String> {
    let active = state.run.lock().map_err(|e| e.to_string())?;
    if let Some(run) = active.as_ref().filter(|r| r.id == run_id && r.terminal) {
        run.sender
            .try_send(provider::Control::TerminalDetach)
            .map_err(|_| "Terminal control queue unavailable")?;
    }
    Ok(())
}

fn queue_window_detach(sender: mpsc::SyncSender<provider::Control>) -> std::thread::JoinHandle<()> {
    std::thread::spawn(move || {
        let _ = sender.send(provider::Control::TerminalDetach);
    })
}

pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .manage(MateState::default())
        .invoke_handler(tauri::generate_handler![
            open_workspace,
            create_project,
            open_empty_workspace,
            import_palette,
            export_palette,
            list_recent_projects,
            open_recent_project,
            list_files,
            search_files,
            read_file,
            create_file,
            create_directory,
            remove_directory,
            move_entry,
            save_file,
            delete_file,
            get_providers,
            list_sessions,
            open_saved_session,
            update_session,
            discover_models,
            read_session_history,
            start_agent,
            approve_agent,
            start_terminal,
            terminal_input,
            terminal_credit,
            terminal_resize,
            terminal_stop,
            terminal_detach,
            cancel_agent
        ])
        .on_window_event(|window, event| {
            if let tauri::WindowEvent::CloseRequested { api, .. } = event {
                let state = window.state::<MateState>();
                let stored = state.run.clone();
                let is_active = stored.lock().map(|r| r.is_some()).unwrap_or(false);
                if is_active {
                    api.prevent_close();
                    if let Ok(active) = stored.lock() {
                        if let Some(run) = active.as_ref() {
                            if run.terminal {
                                queue_window_detach(run.sender.clone());
                            } else {
                                run.cancel.store(true, Ordering::Release);
                            }
                        }
                    }
                    let window = window.clone();
                    std::thread::spawn(move || {
                        for _ in 0..80 {
                            if stored.lock().map(|r| r.is_none()).unwrap_or(true) {
                                let _ = window.close();
                                return;
                            }
                            std::thread::sleep(Duration::from_millis(100));
                        }
                        let _ = window.destroy();
                    });
                }
            }
        })
        .run(tauri::generate_context!())
        .expect("error running Mate");
}
