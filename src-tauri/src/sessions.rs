use serde::{Deserialize, Serialize};
use std::{
    fs::{self, OpenOptions},
    io::Write,
    path::{Path, PathBuf},
    time::{SystemTime, UNIX_EPOCH},
};
#[derive(Clone, Copy, Debug, Default, Eq, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum SessionStatus {
    InProgress,
    #[default]
    WaitingUser,
    Completed,
}

#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct Session {
    pub id: String,
    pub thread_id: String,
    root: PathBuf,
    pub title: String,
    pub created: u64,
    #[serde(default)]
    pub status: SessionStatus,
    #[serde(default)]
    pub archived: bool,
    #[serde(default)]
    pub untitled_workspace: bool,
}
#[derive(Clone, Debug, Serialize)]
pub struct SessionInfo {
    pub id: String,
    pub title: String,
    pub created: u64,
    pub project: String,
    pub status: SessionStatus,
    pub archived: bool,
}
impl Session {
    pub fn info(&self) -> SessionInfo {
        SessionInfo {
            id: self.id.clone(),
            title: self.title.clone(),
            created: self.created,
            project: if self.untitled_workspace {
                "No project".into()
            } else {
                self.root
                    .file_name()
                    .map(|n| n.to_string_lossy().into_owned())
                    .unwrap_or_else(|| "Project".into())
            },
            status: self.status,
            archived: self.archived,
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
pub fn load_any(dir: &Path, id: &str) -> Result<Session, String> {
    let file = path(dir, id)?;
    let meta = fs::symlink_metadata(&file).map_err(|e| e.to_string())?;
    if crate::workspace::is_link(&meta) || !meta.is_file() || meta.len() > 65536 {
        return Err("Invalid session metadata".into());
    }
    let session: Session = serde_json::from_slice(&fs::read(file).map_err(|e| e.to_string())?)
        .map_err(|_| "Invalid session metadata")?;
    if session.id != id || session.thread_id.is_empty() || !session.root.is_absolute() {
        return Err("Invalid session metadata".into());
    }
    Ok(session)
}
pub fn load(dir: &Path, root: &Path, id: &str) -> Result<Session, String> {
    let session = load_any(dir, id)?;
    if session.root != root {
        return Err("Session belongs to a different workspace".into());
    }
    Ok(session)
}
pub fn root_for_session(dir: &Path, id: &str) -> Result<PathBuf, String> {
    let session = load_any(dir, id)?;
    let canonical = session.root.canonicalize().map_err(|e| e.to_string())?;
    if canonical != session.root || !canonical.is_dir() {
        return Err("Session project is unavailable or changed".into());
    }
    Ok(canonical)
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
        title: title_from_prompt(prompt)
            .unwrap_or_else(|| format!("Codex thread {}", id.chars().take(8).collect::<String>())),
        created: SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .unwrap_or_default()
            .as_secs(),
        status: SessionStatus::WaitingUser,
        archived: false,
        untitled_workspace: root
            .parent()
            .and_then(|p| p.file_name())
            .is_some_and(|name| name == "untitled-workspaces"),
    };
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
fn title_from_prompt(prompt: &str) -> Option<String> {
    let line = prompt
        .lines()
        .find(|line| !line.trim().is_empty())?
        .trim()
        .trim_start_matches(['#', '-', '*', ' ']);
    let words: Vec<&str> = line.split_whitespace().take(9).collect();
    if words.is_empty()
        || words
            .iter()
            .any(|word| word.len() > 24 || word.contains(['@', '=', '\\']) || word.contains("://"))
    {
        return None;
    }
    let mut title = words.into_iter().take(8).collect::<Vec<_>>().join(" ");
    while title.len() > 64 {
        title.pop();
    }
    title = title
        .trim_end_matches(['.', ',', ';', '!', '?', ' '])
        .to_string();
    let mut chars = title.chars();
    Some(format!(
        "{}{}",
        chars.next()?.to_uppercase(),
        chars.as_str()
    ))
}
#[cfg(test)]
pub fn list(dir: &Path, root: &Path) -> Vec<SessionInfo> {
    list_all(dir)
        .into_iter()
        .filter(|s| load(dir, root, &s.id).is_ok())
        .collect()
}
pub fn list_all(dir: &Path) -> Vec<SessionInfo> {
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
            if let Ok(session) = load_any(dir, id) {
                result.push(session.info())
            }
        }
    }
    result.sort_by(|a, b| b.created.cmp(&a.created).then_with(|| a.id.cmp(&b.id)));
    result
}
pub fn update(
    dir: &Path,
    id: &str,
    title: Option<&str>,
    status: Option<SessionStatus>,
    archived: Option<bool>,
) -> Result<SessionInfo, String> {
    let mut session = load_any(dir, id)?;
    if let Some(title) = title {
        let title = title.trim();
        if title.is_empty() || title.chars().count() > 80 || title.chars().any(|c| c.is_control()) {
            return Err("Title must be 1–80 printable characters".into());
        }
        session.title = title.to_string();
    }
    if let Some(status) = status {
        session.status = status;
    }
    if let Some(archived) = archived {
        session.archived = archived;
    }
    let mut temp = tempfile::Builder::new()
        .prefix(".mate-session-")
        .tempfile_in(dir)
        .map_err(|e| e.to_string())?;
    temp.write_all(&serde_json::to_vec(&session).map_err(|e| e.to_string())?)
        .map_err(|e| e.to_string())?;
    temp.as_file().sync_all().map_err(|e| e.to_string())?;
    let path = temp.into_temp_path();
    crate::workspace::replace(&path, &self::path(dir, id)?)?;
    Ok(session.info())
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
        add(
            &dir,
            &a,
            "first",
            "opaque-id",
            "Plan a task\nprivate prompt body",
        )
        .unwrap();
        add(&dir, &a, "second", "another-id", "secret").unwrap();
        assert_eq!(list(&dir, &a).len(), 2);
        assert_eq!(list(&dir, &b).len(), 0);
        assert!(load(&dir, &b, "first").is_err());
        assert!(load(&dir, &a, "../first").is_err());
        assert_eq!(load(&dir, &a, "first").unwrap().thread_id, "opaque-id");
        assert!(!fs::read_to_string(dir.join("first.json"))
            .unwrap()
            .contains("private prompt body"));
    }
    #[test]
    fn separate_threads_in_one_project_get_local_titles() {
        let temp = tempfile::tempdir().unwrap();
        let dir = temp.path().join("sessions");
        let root = temp.path().join("game");
        fs::create_dir(&root).unwrap();
        let a = add(
            &dir,
            &root,
            "one",
            "thread-one",
            "Fix the battle score screen\nwith details",
        )
        .unwrap();
        let b = add(&dir, &root, "two", "thread-two", "Add keyboard controls").unwrap();
        let c = add(&dir, &root, "three", "thread-three", "token=secret-value").unwrap();
        assert_ne!(a.id, b.id);
        assert_eq!(a.title, "Fix the battle score screen");
        assert_eq!(b.title, "Add keyboard controls");
        assert!(c.title.starts_with("Codex thread"));
        assert_eq!(list(&dir, &root).len(), 3);
    }
    #[test]
    fn sessions_across_projects_and_archive_round_trip() {
        let temp = tempfile::tempdir().unwrap();
        let dir = temp.path().join("sessions");
        let a = temp.path().join("project-a");
        let b = temp.path().join("project-b");
        fs::create_dir(&a).unwrap();
        fs::create_dir(&b).unwrap();
        add(
            &dir,
            &a,
            "first",
            "provider-one",
            "Review project\nprivate prompt body",
        )
        .unwrap();
        add(&dir, &b, "second", "provider-two", "another prompt").unwrap();
        let listed = list_all(&dir);
        assert_eq!(listed.len(), 2);
        assert!(listed.iter().any(|s| s.project == "project-a"));
        update(
            &dir,
            "first",
            Some("Review changes"),
            Some(SessionStatus::Completed),
            Some(true),
        )
        .unwrap();
        let session = load_any(&dir, "first").unwrap();
        assert_eq!(session.title, "Review changes");
        assert_eq!(session.status, SessionStatus::Completed);
        assert!(session.archived);
        assert!(!fs::read_to_string(dir.join("first.json"))
            .unwrap()
            .contains("private prompt body"));
        assert!(update(&dir, "first", Some(" "), None, None).is_err());
    }
    #[cfg(unix)]
    #[test]
    fn session_metadata_link_is_rejected() {
        let temp = tempfile::tempdir().unwrap();
        let dir = temp.path().join("sessions");
        let root = temp.path().join("project");
        fs::create_dir(&root).unwrap();
        let other = temp.path().join("other");
        add(&other, &root, "link", "provider", "private prompt").unwrap();
        fs::create_dir(&dir).unwrap();
        std::os::unix::fs::symlink(other.join("link.json"), dir.join("link.json")).unwrap();
        assert!(load_any(&dir, "link").is_err());
    }
}
