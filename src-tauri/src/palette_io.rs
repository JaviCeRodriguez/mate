use std::{
    fs,
    io::{Read, Write},
    path::Path,
};

fn json_path(path: &Path) -> Result<(), String> {
    if path
        .extension()
        .and_then(|e| e.to_str())
        .is_none_or(|e| !e.eq_ignore_ascii_case("json"))
    {
        return Err("Choose a .json file".into());
    }
    Ok(())
}

pub fn read(path: &Path) -> Result<String, String> {
    json_path(path)?;
    let meta = fs::symlink_metadata(path).map_err(|e| e.to_string())?;
    if crate::workspace::is_link(&meta) || !meta.is_file() || meta.len() > 16384 {
        return Err("Choose a regular JSON file up to 16 KiB".into());
    }
    let mut text = String::new();
    fs::File::open(path)
        .map_err(|e| e.to_string())?
        .take(16385)
        .read_to_string(&mut text)
        .map_err(|e| e.to_string())?;
    if text.len() > 16384 {
        return Err("Palette is too large".into());
    }
    Ok(text)
}

pub fn write(path: &Path, text: &str) -> Result<(), String> {
    json_path(path)?;
    if text.len() > 16384
        || !serde_json::from_str::<serde_json::Value>(text).is_ok_and(|v| v.is_object())
    {
        return Err("Invalid palette JSON".into());
    }
    if let Ok(meta) = fs::symlink_metadata(path) {
        if crate::workspace::is_link(&meta) || !meta.is_file() {
            return Err("Choose a regular JSON file".into());
        }
    }
    let parent = path.parent().ok_or("Choose a parent folder")?;
    let mut temp = tempfile::Builder::new()
        .prefix(".mate-palette-")
        .tempfile_in(parent)
        .map_err(|e| e.to_string())?;
    temp.write_all(text.as_bytes()).map_err(|e| e.to_string())?;
    temp.as_file().sync_all().map_err(|e| e.to_string())?;
    crate::workspace::replace(&temp.into_temp_path(), path)
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn palette_io_restricts_type_size_and_extension() {
        let dir = tempfile::tempdir().unwrap();
        let good = dir.path().join("colors.json");
        write(&good, "{\"version\":1}").unwrap();
        assert_eq!(read(&good).unwrap(), "{\"version\":1}");
        assert!(write(&dir.path().join("colors.txt"), "{}").is_err());
        assert!(write(&good, &"x".repeat(16385)).is_err());
        assert!(read(dir.path()).is_err());
    }
}
