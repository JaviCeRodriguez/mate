use serde::{Deserialize, Serialize};
use std::{
    fs,
    path::{Path, PathBuf},
    sync::atomic::{AtomicU64, Ordering},
    time::{SystemTime, UNIX_EPOCH},
};

static NEXT_ID: AtomicU64 = AtomicU64::new(0);
const MAX_PROJECTS: usize = 100;
const MAX_BYTES: u64 = 65536;

#[derive(Clone, Serialize, Deserialize)]
struct Project {
    id: String,
    root: PathBuf,
}

#[derive(Clone, Serialize)]
pub struct ProjectInfo {
    pub id: String,
    pub name: String,
}

fn registry_path(dir: &Path) -> PathBuf {
    dir.join("projects.json")
}

fn valid_id(id: &str) -> bool {
    id.starts_with("p-")
        && id.len() > 2
        && id.len() <= 80
        && id[2..].bytes().all(|b| b.is_ascii_hexdigit() || b == b'-')
}

fn read(dir: &Path) -> Result<Vec<Project>, String> {
    let path = registry_path(dir);
    let meta = match fs::symlink_metadata(&path) {
        Ok(meta) => meta,
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => return Ok(Vec::new()),
        Err(e) => return Err(e.to_string()),
    };
    if crate::workspace::is_link(&meta) || !meta.is_file() || meta.len() > MAX_BYTES {
        return Err("Invalid project registry".into());
    }
    let entries: Vec<Project> =
        serde_json::from_slice(&fs::read(&path).map_err(|e| e.to_string())?)
            .map_err(|_| "Invalid project registry")?;
    if entries.len() > MAX_PROJECTS
        || entries
            .iter()
            .any(|entry| !valid_id(&entry.id) || !entry.root.is_absolute())
    {
        return Err("Invalid project registry".into());
    }
    Ok(entries)
}

fn write(dir: &Path, entries: &[Project]) -> Result<(), String> {
    fs::create_dir_all(dir).map_err(|e| e.to_string())?;
    let path = registry_path(dir);
    if let Ok(meta) = fs::symlink_metadata(&path) {
        if crate::workspace::is_link(&meta) || !meta.is_file() {
            return Err("Invalid project registry".into());
        }
    }
    let mut temp = tempfile::Builder::new()
        .prefix(".mate-projects-")
        .tempfile_in(dir)
        .map_err(|e| e.to_string())?;
    serde_json::to_writer(temp.as_file_mut(), entries).map_err(|e| e.to_string())?;
    temp.as_file().sync_all().map_err(|e| e.to_string())?;
    let temp_path = temp.into_temp_path();
    crate::workspace::replace(&temp_path, &path)
}

fn info(project: &Project) -> ProjectInfo {
    ProjectInfo {
        id: project.id.clone(),
        name: project
            .root
            .file_name()
            .map(|value| value.to_string_lossy().into_owned())
            .unwrap_or_else(|| "Project".into()),
    }
}

pub fn list(dir: &Path) -> Result<Vec<ProjectInfo>, String> {
    Ok(read(dir)?.iter().map(info).collect())
}

pub fn remember(dir: &Path, root: &Path) -> Result<ProjectInfo, String> {
    let canonical = crate::workspace::canonical_root(root)?;
    if canonical != root {
        return Err("Project root changed".into());
    }
    let mut entries = read(dir)?;
    let project = if let Some(index) = entries.iter().position(|entry| entry.root == root) {
        entries.remove(index)
    } else {
        let nanos = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .unwrap_or_default()
            .as_nanos();
        Project {
            id: format!(
                "p-{nanos:x}-{:x}-{:x}",
                std::process::id(),
                NEXT_ID.fetch_add(1, Ordering::Relaxed)
            ),
            root: canonical,
        }
    };
    let result = info(&project);
    entries.insert(0, project);
    entries.truncate(MAX_PROJECTS);
    write(dir, &entries)?;
    Ok(result)
}

pub fn open(dir: &Path, id: &str) -> Result<PathBuf, String> {
    if !valid_id(id) {
        return Err("Invalid project identifier".into());
    }
    let project = read(dir)?
        .into_iter()
        .find(|entry| entry.id == id)
        .ok_or("Unknown project")?;
    let canonical = crate::workspace::canonical_root(&project.root)?;
    if canonical != project.root {
        return Err("Project is unavailable or changed".into());
    }
    Ok(canonical)
}

pub fn create_under(parent: &Path, name: &str) -> Result<PathBuf, String> {
    crate::workspace::validate_component(name)?;
    let parent = crate::workspace::canonical_root(parent)?;
    let path = parent.join(name);
    fs::create_dir(&path).map_err(|e| e.to_string())?;
    let canonical = crate::workspace::canonical_root(&path)?;
    if !canonical.starts_with(&parent) {
        return Err("Project escaped selected folder".into());
    }
    Ok(canonical)
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::fs;

    #[test]
    fn new_project_requires_selected_parent_and_safe_empty_name() {
        let temp = tempfile::tempdir().unwrap();
        let parent = temp.path().canonicalize().unwrap();
        assert!(create_under(&parent, "../escape").is_err());
        assert!(create_under(&parent, ".hidden").is_err());
        assert!(create_under(&parent, "CON.txt").is_err());
        let project = create_under(&parent, "my-project").unwrap();
        assert!(project.is_dir());
        assert!(create_under(&parent, "my-project").is_err());
    }

    #[test]
    fn remembers_only_selected_roots_and_reopens_by_opaque_id() {
        let temp = tempfile::tempdir().unwrap();
        let data = temp.path().join("data");
        let a = temp.path().join("a");
        let b = temp.path().join("b");
        fs::create_dir(&a).unwrap();
        fs::create_dir(&b).unwrap();
        let a = a.canonicalize().unwrap();
        let b = b.canonicalize().unwrap();
        let first = remember(&data, &a).unwrap();
        remember(&data, &b).unwrap();
        assert_eq!(remember(&data, &a).unwrap().id, first.id);
        assert_eq!(list(&data).unwrap().len(), 2);
        assert_eq!(open(&data, &first.id).unwrap(), a);
        assert!(open(&data, "../b").is_err());
        assert!(open(&data, "unregistered").is_err());
    }

    #[test]
    fn rejects_changed_or_unavailable_roots() {
        let temp = tempfile::tempdir().unwrap();
        let data = temp.path().join("data");
        let root = temp.path().join("project");
        fs::create_dir(&root).unwrap();
        let selected = root.canonicalize().unwrap();
        let id = remember(&data, &selected).unwrap().id;
        fs::remove_dir(&root).unwrap();
        assert!(open(&data, &id).is_err());
        assert!(remember(&data, &temp.path().join("missing")).is_err());
    }

    #[test]
    fn rejects_forged_registry_entries() {
        let temp = tempfile::tempdir().unwrap();
        let data = temp.path().join("data");
        fs::create_dir(&data).unwrap();
        fs::write(
            data.join("projects.json"),
            r#"[{"id":"../escape","root":"/tmp"}]"#,
        )
        .unwrap();
        assert!(list(&data).is_err());
        assert!(open(&data, "../escape").is_err());
        let root = temp.path().join("project");
        fs::create_dir(&root).unwrap();
        let changed = root.join("..").join("project");
        fs::write(
            data.join("projects.json"),
            serde_json::json!([{ "id": "p-abc", "root": changed }]).to_string(),
        )
        .unwrap();
        assert!(open(&data, "p-abc").is_err());
    }

    #[cfg(unix)]
    #[test]
    fn rejects_linked_registry_file() {
        let temp = tempfile::tempdir().unwrap();
        let data = temp.path().join("data");
        fs::create_dir(&data).unwrap();
        let other = temp.path().join("other.json");
        fs::write(&other, "[]").unwrap();
        std::os::unix::fs::symlink(&other, data.join("projects.json")).unwrap();
        assert!(list(&data).is_err());
    }
}
