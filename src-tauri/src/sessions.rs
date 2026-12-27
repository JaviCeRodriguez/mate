use serde::{Deserialize, Serialize};
use std::{
    fs::{self, OpenOptions},
    io::Write,
    path::{Path, PathBuf},
    time::{SystemTime, UNIX_EPOCH},
};

#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct Session {
    pub id: String,
    pub thread_id: String,
    root: PathBuf,
    pub title: String,
    pub created: u64,
}
#[derive(Clone, Debug, Serialize)]
pub struct SessionInfo {
    pub id: String,
    pub title: String,
    pub created: u64,
}
impl Session {
    pub fn info(&self) -> SessionInfo {
        SessionInfo {
            id: self.id.clone(),
            title: self.title.clone(),
            created: self.created,
        }
    }
}
pub fn valid_id(id: &str) -> bool {
    !id.is_empty()
        && id.len() <= 100
        && id
            .bytes()
            .all(|b| b.is_ascii_alphanumeric() || b == b'-' || b == b'_')
}
fn path(dir: &Path, id: &str) -> Result<PathBuf, String> {
    if !valid_id(id) {
        return Err("Invalid session identifier".into());
    }
    Ok(dir.join(format!("{id}.json")))
}
pub fn load(dir: &Path, root: &Path, id: &str) -> Result<Session, String> {
    let file = path(dir, id)?;
    if fs::metadata(&file).map_err(|e| e.to_string())?.len() > 65536 {
        return Err("Invalid session metadata".into());
    }
    let session: Session = serde_json::from_slice(&fs::read(file).map_err(|e| e.to_string())?)
        .map_err(|_| "Invalid session metadata")?;
    if session.root != root || session.id != id || session.thread_id.is_empty() {
        return Err("Session belongs to a different workspace".into());
    }
    Ok(session)
}
pub fn add(
    dir: &Path,
    root: &Path,
    id: &str,
    thread_id: &str,
    prompt: &str,
) -> Result<Session, String> {
    if !valid_id(id) || thread_id.is_empty() || thread_id.len() > 256 {
        return Err("Invalid session ID".into());
    }
    fs::create_dir_all(dir).map_err(|e| e.to_string())?;
    let session = Session {
        id: id.to_string(),
        thread_id: thread_id.to_string(),
        root: root.to_path_buf(),
        // Store a neutral title, not a fragment of a potentially sensitive prompt.
        title: format!("Codex thread {}", id.chars().take(8).collect::<String>()),
        created: SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .unwrap_or_default()
            .as_secs(),
    };
    let _ = prompt;
    let mut f = OpenOptions::new()
        .write(true)
        .create_new(true)
        .open(path(dir, id)?)
        .map_err(|e| e.to_string())?;
    let contents = serde_json::to_vec(&session).map_err(|e| e.to_string())?;
    f.write_all(&contents).map_err(|e| e.to_string())?;
    f.sync_all().map_err(|e| e.to_string())?;
    Ok(session)
}
pub fn list(dir: &Path, root: &Path) -> Vec<SessionInfo> {
    let Ok(entries) = fs::read_dir(dir) else {
        return vec![];
    };
    let mut result = vec![];
    for e in entries.flatten().take(2000) {
        let p = e.path();
        if p.extension().and_then(|v| v.to_str()) != Some("json") {
            continue;
        }
        if let Some(id) = p.file_stem().and_then(|v| v.to_str()) {
            if let Ok(session) = load(dir, root, id) {
                result.push(session.info())
            }
        }
    }
    result.sort_by(|a, b| b.created.cmp(&a.created).then_with(|| a.id.cmp(&b.id)));
    result
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn session_scope_and_persistence() {
        let temp = tempfile::tempdir().unwrap();
        let dir = temp.path().join("sessions");
        let a = temp.path().join("a");
        let b = temp.path().join("b");
        add(&dir, &a, "first", "opaque-id", "private prompt").unwrap();
        add(&dir, &a, "second", "another-id", "secret").unwrap();
        assert_eq!(list(&dir, &a).len(), 2);
        assert_eq!(list(&dir, &b).len(), 0);
        assert!(load(&dir, &b, "first").is_err());
        assert!(load(&dir, &a, "../first").is_err());
        assert_eq!(load(&dir, &a, "first").unwrap().thread_id, "opaque-id");
        assert!(!fs::read_to_string(dir.join("first.json"))
            .unwrap()
            .contains("private prompt"));
    }
}
