//! User profile storage shared by native clients. Only host code supplies a path.
//! Keep unknown fields and existing filenames so older versions can still open a profile.
use serde_json::{json, Value};
use std::fs::{self, OpenOptions};
use std::io::{self, Write};
use std::path::{Path, PathBuf};

pub struct Profile {
    path: PathBuf,
    data: Value,
    original: Option<Vec<u8>>,
}

fn invalid() -> io::Error {
    io::Error::new(io::ErrorKind::InvalidData, "Expected a profile object")
}

fn read(path: &Path) -> io::Result<Option<Vec<u8>>> {
    match fs::read(path) {
        Ok(bytes) => Ok(Some(bytes)),
        Err(e) if e.kind() == io::ErrorKind::NotFound => Ok(None),
        Err(e) => Err(e),
    }
}

// Never follow an existing temp file. A failed write leaves the live file intact.
fn write(path: &Path, bytes: &[u8]) -> io::Result<()> {
    let mut opts = OpenOptions::new();
    opts.create_new(true).write(true);
    #[cfg(unix)]
    {
        use std::os::unix::fs::OpenOptionsExt;
        opts.mode(0o600);
    }
    let mut file = opts.open(path)?;
    let result = file.write_all(bytes).and_then(|_| file.sync_all());
    drop(file);
    if result.is_err() {
        let _ = fs::remove_file(path);
    }
    result
}

/// Persist profiles and engine checkpoints through the same private, same-directory rename.
/// Never truncate a live file if the write, sync or replace fails.
pub fn write_bytes_atomic(path: &Path, bytes: &[u8]) -> io::Result<()> {
    use std::sync::atomic::{AtomicUsize, Ordering};
    static NEXT: AtomicUsize = AtomicUsize::new(0);
    if let Some(parent) = path.parent().filter(|dir| !dir.as_os_str().is_empty()) {
        fs::create_dir_all(parent)?;
    }
    let mut name = path.as_os_str().to_owned();
    name.push(format!(
        ".{}.{}.tmp",
        std::process::id(),
        NEXT.fetch_add(1, Ordering::Relaxed)
    ));
    let tmp = PathBuf::from(name);
    write(&tmp, bytes)?;
    if let Err(e) = fs::rename(&tmp, path) {
        let _ = fs::remove_file(tmp);
        return Err(e);
    }
    Ok(())
}

impl Profile {
    pub fn open(path: PathBuf, defaults: Value, initial: Value, desktop: bool) -> io::Result<Self> {
        let original = read(&path)?;
        let existing = original.is_some();
        let mut raw = match &original {
            Some(bytes) => serde_json::from_slice(bytes)?,
            None => initial,
        };
        if !raw.is_object() {
            return Err(invalid());
        }
        let migrate = existing && desktop && normalize_desktop(&mut raw);
        let mut data = defaults;
        data.as_object_mut()
            .ok_or_else(invalid)?
            .extend(raw.as_object().unwrap().clone());
        let mut profile = Self {
            path,
            data,
            original,
        };
        if migrate {
            // Preserve the exact original, including extensions the current app cannot interpret.
            let backup = profile.path.with_extension("pre-runtime.json");
            if !backup.exists() {
                write(&backup, profile.original.as_deref().unwrap())?;
            }
            profile.commit(&profile.data.clone())?;
        }
        Ok(profile)
    }

    pub fn snapshot(&self) -> &Value {
        &self.data
    }

    pub fn patch(&mut self, patch: Value) -> io::Result<&Value> {
        let Value::Object(changes) = patch else {
            return Err(invalid());
        };
        let mut next = self.data.clone();
        next.as_object_mut().unwrap().extend(changes);
        if next != self.data || self.original.is_none() {
            self.commit(&next)?;
            self.data = next;
        }
        Ok(&self.data)
    }

    fn commit(&mut self, next: &Value) -> io::Result<()> {
        if read(&self.path)? != self.original {
            return Err(io::Error::other(
                "Profile changed outside this session. Reopen before saving.",
            ));
        }
        let bytes = serde_json::to_vec_pretty(next)?;
        write_bytes_atomic(&self.path, &bytes)?;
        self.original = Some(bytes);
        Ok(())
    }
}

fn normalize_desktop(v: &mut Value) -> bool {
    let migrate = v["shell_ui_rig_v2_migrated"] != true;
    let mut hidden = v["hide_chat_bubble"] == true;
    if migrate {
        let scale = v["scale"]
            .as_f64()
            .or_else(|| v["scale"].as_str()?.parse().ok());
        let scale = scale.filter(|s| {
            s.is_finite()
                && [0.46, 0.58, 0.38, 1.0]
                    .iter()
                    .all(|legacy| (s - legacy).abs() >= 0.015)
        });
        v["scale"] = json!(scale.unwrap_or(0.5));
        v["chat_display_mode"] = json!("show chat notification bubble");
        v["bubble_style"] = json!("COMPACT_BADGE");
        v["shell_ui_rig_v2_migrated"] = json!(true);
    } else {
        hidden |= v["chat_display_mode"] == "hide chat bubble" || v["bubble_style"] == "HIDDEN";
    }
    v["hide_chat_bubble"] = json!(hidden);
    v["hover_modal_enabled"] = json!(v["hover_modal_enabled"] != false);
    v["do_not_disturb"] = json!(v["do_not_disturb"] == true);
    migrate
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn migration_preserves_data_and_rejects_stale_writes() {
        let stamp = std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .unwrap()
            .as_nanos();
        let dir = std::env::temp_dir().join(format!("gs-profile-{}-{stamp}", std::process::id()));
        fs::create_dir(&dir).unwrap();
        let file = dir.join("desktop_settings.json");
        let raw = br#"{"active_shell_id":"custom","scale":0.46,"extension":{"v":3}}"#;
        fs::write(&file, raw).unwrap();
        let mut p = Profile::open(
            file.clone(),
            json!({"active_shell_id":"default"}),
            json!({}),
            true,
        )
        .unwrap();
        assert_eq!(
            fs::read(file.with_extension("pre-runtime.json")).unwrap(),
            raw
        );
        assert_eq!(p.snapshot()["scale"], 0.5);
        p.patch(json!({"theme":"dark"})).unwrap();
        let fresh = Profile::open(file.clone(), json!({}), json!({}), true).unwrap();
        assert_eq!(fresh.snapshot()["active_shell_id"], "custom");
        assert_eq!(fresh.snapshot()["extension"]["v"], 3);
        fs::write(&file, b"partial").unwrap();
        assert!(p.patch(json!({"theme":"light"})).is_err());
        assert_eq!(p.snapshot()["theme"], "dark");
        assert!(Profile::open(file.clone(), json!({}), json!({}), true).is_err());
        assert_eq!(fs::read(&file).unwrap(), b"partial");
        fs::remove_dir_all(dir).unwrap();
    }
}
