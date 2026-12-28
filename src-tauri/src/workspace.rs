use serde::Serialize;
use std::{
    fs,
    io::{Read, Write},
    path::{Component, Path, PathBuf},
};

const MAX_FILE: u64 = 2 * 1024 * 1024;
const MAX_ENTRIES: usize = 4000;

#[derive(Debug, Serialize)]
pub struct Entry {
    pub name: String,
    pub path: String,
    pub directory: bool,
}
#[derive(Debug, Serialize)]
pub struct SearchHit {
    pub path: String,
    pub line: usize,
    pub preview: String,
}
pub fn search(root: &Path, query: &str) -> Result<Vec<SearchHit>, String> {
    if query.trim().is_empty() || query.len() > 128 {
        return Err("Enter a search term up to 128 bytes".into());
    }
    let needle = query.to_lowercase();
    let mut dirs = vec![String::new()];
    let mut scanned = 0;
    let mut bytes = 0;
    let mut hits = Vec::new();
    while let Some(dir) = dirs.pop() {
        for entry in list(root, &dir)? {
            if entry.directory {
                if entry.path.split('/').count() < 40 {
                    dirs.push(entry.path);
                }
                continue;
            }
            scanned += 1;
            if scanned > 1000 {
                return Ok(hits);
            }
            let Ok(path) = resolve(root, &entry.path, false) else {
                continue;
            };
            let Ok(meta) = fs::symlink_metadata(&path) else {
                continue;
            };
            if is_link(&meta) || !meta.is_file() {
                continue;
            }
            let size = meta.len();
            if size > 256 * 1024 || bytes + size > 8 * 1024 * 1024 {
                continue;
            }
            bytes += size;
            let mut data = Vec::new();
            fs::File::open(&path)
                .map_err(err)?
                .take(256 * 1024 + 1)
                .read_to_end(&mut data)
                .map_err(err)?;
            if data.len() > 256 * 1024 {
                continue;
            }
            let Ok(content) = String::from_utf8(data) else {
                continue;
            };
            for (index, line) in content.lines().enumerate() {
                if line.to_lowercase().contains(&needle) {
                    hits.push(SearchHit {
                        path: entry.path.clone(),
                        line: index + 1,
                        preview: line.chars().take(180).collect(),
                    });
                    if hits.len() >= 100 {
                        return Ok(hits);
                    }
                }
            }
        }
    }
    Ok(hits)
}

pub fn canonical_root(path: &Path) -> Result<PathBuf, String> {
    let root = path.canonicalize().map_err(err)?;
    if !root.is_dir() {
        return Err("Choose a folder".into());
    }
    Ok(root)
}

pub(crate) fn validate_component(name: &str) -> Result<(), String> {
    let upper = name.split('.').next().unwrap_or("").to_ascii_uppercase();
    if name.is_empty()
        || name.starts_with('.')
        || name.ends_with(['.', ' '])
        || name.contains([':', '\\', '/', '<', '>', '|', '?', '*', '"'])
        || name.chars().any(|c| c.is_control())
        || matches!(
            name.to_ascii_lowercase().as_str(),
            "node_modules" | "target" | "dist"
        )
        || matches!(
            upper.as_str(),
            "CON"
                | "PRN"
                | "AUX"
                | "NUL"
                | "COM1"
                | "COM2"
                | "COM3"
                | "COM4"
                | "COM5"
                | "COM6"
                | "COM7"
                | "COM8"
                | "COM9"
                | "LPT1"
                | "LPT2"
                | "LPT3"
                | "LPT4"
                | "LPT5"
                | "LPT6"
                | "LPT7"
                | "LPT8"
                | "LPT9"
        )
    {
        return Err("Invalid or protected path component".into());
    }
    Ok(())
}

pub fn resolve(root: &Path, relative: &str, allow_absent_leaf: bool) -> Result<PathBuf, String> {
    if relative.len() > 1024 || relative.contains('\\') || relative.contains(':') {
        return Err("Use a relative slash-separated path".into());
    }
    if relative.is_empty() {
        return Ok(root.to_path_buf());
    }
    // Reject "." and empty path segments before Path normalization.
    let parts: Vec<&str> = relative.split('/').collect();
    if parts.len() > 40 {
        return Err("Path is too deep".into());
    }
    for name in &parts {
        validate_component(name)?;
    }
    let path = Path::new(relative);
    if path
        .components()
        .any(|p| !matches!(p, Component::Normal(_)))
    {
        return Err("Path traversal is not allowed".into());
    }
    let mut current = root.to_path_buf();
    for (i, name) in parts.iter().enumerate() {
        current.push(name);
        match fs::symlink_metadata(&current) {
            Ok(meta) => {
                if is_link(&meta) {
                    return Err("Symbolic links/reparse points are not allowed".into());
                }
                let resolved = current.canonicalize().map_err(err)?;
                if !resolved.starts_with(root) {
                    return Err("Path escapes workspace".into());
                }
                if i + 1 < parts.len() && !meta.is_dir() {
                    return Err("Parent is not a directory".into());
                }
            }
            Err(e)
                if e.kind() == std::io::ErrorKind::NotFound
                    && allow_absent_leaf
                    && i + 1 == parts.len() =>
            {
                return Ok(current);
            }
            Err(e) => return Err(err(e)),
        }
    }
    Ok(current)
}
pub(crate) fn is_link(meta: &fs::Metadata) -> bool {
    #[cfg(windows)]
    {
        use std::os::windows::fs::MetadataExt;
        if meta.file_attributes() & 0x400 != 0 {
            return true;
        }
    }
    meta.file_type().is_symlink()
}
pub fn list(root: &Path, relative: &str) -> Result<Vec<Entry>, String> {
    let dir = resolve(root, relative, false)?;
    let mut result = Vec::new();
    for item in fs::read_dir(dir).map_err(err)? {
        let item = item.map_err(err)?;
        let name = item.file_name().to_string_lossy().into_owned();
        if validate_component(&name).is_err() {
            continue;
        }
        let meta = fs::symlink_metadata(item.path()).map_err(err)?;
        if is_link(&meta) || !(meta.is_file() || meta.is_dir()) {
            continue;
        }
        let path = if relative.is_empty() {
            name.clone()
        } else {
            format!("{relative}/{name}")
        };
        result.push(Entry {
            name,
            path,
            directory: meta.is_dir(),
        });
        if result.len() >= MAX_ENTRIES {
            break;
        }
    }
    result.sort_by_key(|e| (!e.directory, e.name.to_lowercase()));
    Ok(result)
}
fn regular_file(root: &Path, relative: &str) -> Result<PathBuf, String> {
    if relative.is_empty() {
        return Err("Select a file".into());
    }
    let path = resolve(root, relative, false)?;
    let meta = fs::symlink_metadata(&path).map_err(err)?;
    if is_link(&meta) || !meta.is_file() || meta.len() > MAX_FILE {
        return Err("Only regular text files up to 2 MiB are supported".into());
    }
    Ok(path)
}
pub fn read(root: &Path, relative: &str) -> Result<String, String> {
    let path = regular_file(root, relative)?;
    fs::read_to_string(path).map_err(err)
}
pub fn create(root: &Path, relative: &str) -> Result<(), String> {
    if relative.is_empty() {
        return Err("Enter a file path".into());
    }
    let path = resolve(root, relative, true)?;
    fs::OpenOptions::new()
        .write(true)
        .create_new(true)
        .open(path)
        .map_err(err)?;
    Ok(())
}
pub fn create_dir(root: &Path, relative: &str) -> Result<(), String> {
    if relative.is_empty() {
        return Err("Enter a folder path".into());
    }
    let path = resolve(root, relative, true)?;
    fs::create_dir(path).map_err(err)
}
pub fn remove_dir(root: &Path, relative: &str) -> Result<(), String> {
    if relative.is_empty() {
        return Err("Cannot remove workspace root".into());
    }
    let path = resolve(root, relative, false)?;
    if !fs::symlink_metadata(&path).map_err(err)?.is_dir() {
        return Err("Select a folder".into());
    }
    // Only empty folders; never recursive.
    fs::remove_dir(path).map_err(err)
}
pub fn move_entry(root: &Path, from: &str, to: &str) -> Result<(), String> {
    if from.is_empty() || to.is_empty() || from == to {
        return Err("Choose distinct paths".into());
    }
    let source = resolve(root, from, false)?;
    let target = resolve(root, to, true)?;
    let meta = fs::symlink_metadata(&source).map_err(err)?;
    if is_link(&meta) || !(meta.is_file() || meta.is_dir()) {
        return Err("Only regular files and folders can move".into());
    }
    if meta.is_dir() && target.starts_with(&source) {
        return Err("Cannot move a folder into itself".into());
    }
    if fs::symlink_metadata(&target).is_ok() {
        return Err("Destination already exists".into());
    }
    fs::rename(source, target).map_err(err)
}
pub fn save(root: &Path, relative: &str, original: &str, content: &str) -> Result<(), String> {
    if content.len() as u64 > MAX_FILE {
        return Err("Too large".into());
    }
    let path = regular_file(root, relative)?;
    let existing = fs::read_to_string(&path).map_err(err)?;
    if existing != original {
        return Err("File changed on disk; reopen before saving".into());
    }
    let parent = path.parent().ok_or("Invalid parent")?;
    let mut temp = tempfile::Builder::new()
        .prefix(".mate-save-")
        .tempfile_in(parent)
        .map_err(err)?;
    temp.write_all(content.as_bytes()).map_err(err)?;
    temp.as_file().sync_all().map_err(err)?;
    // Recheck after preparing the replacement. A hostile process racing this
    // check remains outside the current workspace capability boundary.
    if fs::read_to_string(&path).map_err(err)? != original {
        return Err("File changed on disk; reopen before saving".into());
    }
    let temp_path = temp.into_temp_path();
    replace(&temp_path, &path)?;
    #[cfg(unix)]
    fs::File::open(parent)
        .and_then(|dir| dir.sync_all())
        .map_err(err)?;
    Ok(())
}
#[cfg(not(windows))]
pub(crate) fn replace(from: &Path, to: &Path) -> Result<(), String> {
    fs::rename(from, to).map_err(err)
}
#[cfg(windows)]
pub(crate) fn replace(from: &Path, to: &Path) -> Result<(), String> {
    use std::os::windows::ffi::OsStrExt;
    use windows_sys::Win32::Storage::FileSystem::{
        MoveFileExW, MOVEFILE_REPLACE_EXISTING, MOVEFILE_WRITE_THROUGH,
    };
    let wide = |path: &Path| {
        path.as_os_str()
            .encode_wide()
            .chain(Some(0))
            .collect::<Vec<u16>>()
    };
    let (source, target) = (wide(from), wide(to));
    // Same-directory replacement is atomic on supported local Windows filesystems.
    let success = unsafe {
        MoveFileExW(
            source.as_ptr(),
            target.as_ptr(),
            MOVEFILE_REPLACE_EXISTING | MOVEFILE_WRITE_THROUGH,
        )
    };
    if success == 0 {
        Err(err(std::io::Error::last_os_error()))
    } else {
        Ok(())
    }
}
pub fn delete(root: &Path, relative: &str, name: &str) -> Result<(), String> {
    let path = regular_file(root, relative)?;
    if path.file_name().and_then(|p| p.to_str()) != Some(name) {
        return Err("Confirmation name differs".into());
    }
    // Text only; do not delete arbitrary binary assets or recurse.
    fs::read_to_string(&path).map_err(err)?;
    fs::remove_file(path).map_err(err)
}
fn err(e: impl std::fmt::Display) -> String {
    e.to_string()
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    #[ignore = "Synthetic performance baseline; run explicitly on target hardware"]
    fn workspace_baseline() {
        use std::time::Instant;
        let dir = tempfile::tempdir().unwrap();
        let root = canonical_root(dir.path()).unwrap();
        for i in 0..1000 {
            fs::write(root.join(format!("file{i:04}.txt")), "fixture").unwrap();
        }
        fs::write(root.join("large.txt"), "x".repeat(2 * 1024 * 1024)).unwrap();
        let mut listing = Vec::new();
        let mut reads = Vec::new();
        for _ in 0..30 {
            let t = Instant::now();
            assert_eq!(list(&root, "").unwrap().len(), 1001);
            listing.push(t.elapsed().as_secs_f64() * 1000.0);
            let t = Instant::now();
            assert_eq!(read(&root, "large.txt").unwrap().len(), 2 * 1024 * 1024);
            reads.push(t.elapsed().as_secs_f64() * 1000.0);
        }
        listing.sort_by(f64::total_cmp);
        reads.sort_by(f64::total_cmp);
        println!("MATE_BENCH list_1001_ms median={:.2} p95={:.2}; read_2MiB_ms median={:.2} p95={:.2}; n=30 cache-warm core only",(listing[14]+listing[15])/2.0,listing[28],(reads[14]+reads[15])/2.0,reads[28]);
    }
    #[test]
    fn file_lifecycle_and_conflict() {
        let temp = tempfile::tempdir().unwrap();
        let root = canonical_root(temp.path()).unwrap();
        create(&root, "notes.txt").unwrap();
        assert!(create(&root, "notes.txt").is_err());
        save(&root, "notes.txt", "", "hello").unwrap();
        assert_eq!(read(&root, "notes.txt").unwrap(), "hello");
        assert!(save(&root, "notes.txt", "", "bad").is_err());
        assert!(delete(&root, "notes.txt", "other").is_err());
        delete(&root, "notes.txt", "notes.txt").unwrap();
        assert!(read(&root, "notes.txt").is_err());
    }
    #[test]
    fn blocked_paths() {
        let temp = tempfile::tempdir().unwrap();
        let root = canonical_root(temp.path()).unwrap();
        for path in [
            "../escape",
            "foo/../bar",
            "/abs",
            "C:/abs",
            ".git/config",
            "x\\foo",
            "name:stream",
            "a//b",
            "CON.txt",
            "node_modules/a",
            "./foo",
        ] {
            assert!(resolve(&root, path, true).is_err(), "{path}");
        }
    }
    #[test]
    fn no_directory_delete() {
        let temp = tempfile::tempdir().unwrap();
        let root = canonical_root(temp.path()).unwrap();
        fs::create_dir(root.join("dir")).unwrap();
        assert!(delete(&root, "dir", "dir").is_err());
    }
    #[test]
    fn directories_and_moves_stay_scoped() {
        let temp = tempfile::tempdir().unwrap();
        let root = canonical_root(temp.path()).unwrap();
        create_dir(&root, "src").unwrap();
        create_dir(&root, "docs").unwrap();
        create(&root, "src/a.txt").unwrap();
        save(&root, "src/a.txt", "", "hello").unwrap();
        move_entry(&root, "src/a.txt", "docs/b.txt").unwrap();
        assert_eq!(read(&root, "docs/b.txt").unwrap(), "hello");
        assert!(move_entry(&root, "src", "src/child").is_err());
        assert!(move_entry(&root, "docs/b.txt", "../escape").is_err());
        assert!(remove_dir(&root, "docs").is_err());
        fs::remove_file(root.join("docs/b.txt")).unwrap();
        remove_dir(&root, "docs").unwrap();
    }
    #[test]
    fn save_conflict_keeps_external_version() {
        let temp = tempfile::tempdir().unwrap();
        let root = canonical_root(temp.path()).unwrap();
        create(&root, "a.txt").unwrap();
        fs::write(root.join("a.txt"), "external").unwrap();
        assert!(save(&root, "a.txt", "", "mine").is_err());
        assert_eq!(read(&root, "a.txt").unwrap(), "external");
    }
    #[test]
    fn search_skips_hidden_and_limits_results() {
        let temp = tempfile::tempdir().unwrap();
        let root = canonical_root(temp.path()).unwrap();
        fs::write(root.join("visible.txt"), "find this\nagain find").unwrap();
        fs::write(root.join(".private"), "find secret").unwrap();
        let matches = search(&root, "find").unwrap();
        assert_eq!(matches.len(), 2);
        assert!(matches.iter().all(|m| m.path == "visible.txt"));
        assert!(search(&root, "").is_err());
    }
    #[cfg(unix)]
    #[test]
    fn no_symlink_escape() {
        let temp = tempfile::tempdir().unwrap();
        let other = tempfile::tempdir().unwrap();
        let root = canonical_root(temp.path()).unwrap();
        std::os::unix::fs::symlink(other.path(), root.join("link")).unwrap();
        assert!(resolve(&root, "link/out", true).is_err());
    }
}
