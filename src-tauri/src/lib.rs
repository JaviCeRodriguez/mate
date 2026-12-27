mod provider;
mod workspace;
use serde::Serialize;
use std::{
    path::PathBuf,
    sync::{
        atomic::{AtomicBool, Ordering},
        Arc, Mutex,
    },
};
use tauri::{AppHandle, Manager, State};
use tauri_plugin_dialog::DialogExt;

#[derive(Default)]
struct MateState {
    root: Mutex<Option<PathBuf>>,
    run: Arc<Mutex<Option<(String, Arc<AtomicBool>)>>>,
}
fn root(state: &MateState) -> Result<PathBuf, String> {
    state
        .root
        .lock()
        .map_err(|e| e.to_string())?
        .clone()
        .ok_or("Open a workspace first".into())
}
#[derive(Serialize)]
struct WorkspaceInfo {
    name: String,
}
#[tauri::command]
async fn open_workspace(app: AppHandle) -> Result<Option<WorkspaceInfo>, String> {
    let (sender, receiver) = std::sync::mpsc::channel();
    app.dialog().file().pick_folder(move |picked| {
        let _ = sender.send(picked);
    });
    let picked = tauri::async_runtime::spawn_blocking(move || receiver.recv())
        .await
        .map_err(|e| e.to_string())?
        .map_err(|e| e.to_string())?;
    let Some(path) = picked else { return Ok(None) };
    let folder = path.into_path().map_err(|e| e.to_string())?;
    let root = workspace::canonical_root(&folder)?;
    let state = app.state::<MateState>();
    if state.run.lock().map_err(|e| e.to_string())?.is_some() {
        return Err("Cancel the running agent before changing workspace".into());
    }
    let name = folder
        .file_name()
        .map(|n| n.to_string_lossy().into_owned())
        .unwrap_or_else(|| "Workspace".into());
    *state.root.lock().map_err(|e| e.to_string())? = Some(root);
    Ok(Some(WorkspaceInfo { name }))
}
#[tauri::command]
fn list_files(state: State<MateState>, relative: String) -> Result<Vec<workspace::Entry>, String> {
    workspace::list(&root(&state)?, &relative)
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
fn start_agent(
    app: AppHandle,
    state: State<MateState>,
    prompt: String,
    run_id: String,
) -> Result<(), String> {
    if prompt.trim().is_empty() || prompt.len() > 32000 || run_id.len() > 100 {
        return Err("Invalid prompt or run ID".into());
    }
    let folder = root(&state)?;
    let mut active = state.run.lock().map_err(|e| e.to_string())?;
    if active.is_some() {
        return Err("An agent is already running".into());
    }
    let cancel = Arc::new(AtomicBool::new(false));
    *active = Some((run_id.clone(), cancel.clone()));
    drop(active);
    let stored = state.run.clone();
    std::thread::spawn(move || {
        provider::run(app, &folder, prompt, run_id, cancel);
        if let Ok(mut a) = stored.lock() {
            *a = None;
        }
    });
    Ok(())
}
#[tauri::command]
fn cancel_agent(state: State<MateState>) -> Result<(), String> {
    if let Some((_, cancel)) = state.run.lock().map_err(|e| e.to_string())?.as_ref() {
        cancel.store(true, Ordering::Release);
    }
    Ok(())
}
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .manage(MateState::default())
        .invoke_handler(tauri::generate_handler![
            open_workspace,
            list_files,
            read_file,
            create_file,
            save_file,
            delete_file,
            get_providers,
            start_agent,
            cancel_agent
        ])
        .on_window_event(|window, event| {
            if let tauri::WindowEvent::CloseRequested { .. } = event {
                let state = window.state::<MateState>();
                let _ = cancel_agent(state);
            }
        })
        .run(tauri::generate_context!())
        .expect("error running Mate");
}
