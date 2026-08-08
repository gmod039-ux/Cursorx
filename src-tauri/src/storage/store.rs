//! The [`Store`] facade: all persistence for CursorX.

use std::fs;
use std::path::{Path, PathBuf};
use std::sync::RwLock;

use serde::de::DeserializeOwned;
use serde::Serialize;

use crate::domain::now_ms;
use crate::domain::pack::{CursorPack, PackId};
use crate::domain::preset::CursorPreset;
use crate::domain::progression::Progression;
use crate::domain::settings::{self, AppSettings};
use crate::error::{AppError, AppErrorCode, CmdResult};

/// In-memory cache backed by atomic JSON documents on disk.
///
/// The store is cheap to construct, lives for the whole application lifetime
/// as Tauri managed state, and is safe to share across command invocations
/// (`&self` methods, internal `RwLock`s, no guard held across an await).
///
/// All user data is scoped to the *active user*: every document and payload
/// directory resolves against the current scope directory, which is either
/// the app data root (the guest, signed-out state) or
/// `<root>/accounts/<id>` for a signed-in Google account. Switching accounts
/// reloads the in-memory caches from the new scope so one user's data is never
/// exposed to another.
pub struct Store {
    root: PathBuf,
    scope: RwLock<PathBuf>,
    packs: RwLock<Vec<CursorPack>>,
    presets: RwLock<Vec<CursorPreset>>,
    settings: RwLock<AppSettings>,
    progression: RwLock<Progression>,
}

impl Store {
    /// Opens (creating if necessary) the store rooted at `root`.
    ///
    /// Missing documents are initialized with their defaults; corrupt
    /// documents are quarantined (renamed with a `.corrupt-<ts>` suffix) so
    /// the application always boots. The store starts in the guest scope
    /// (the root directory); call [`Store::set_active_account`] to scope it
    /// to a signed-in account.
    pub fn open(root: PathBuf) -> CmdResult<Self> {
        for dir in [&root, &root.join("packs"), &root.join("backups")] {
            fs::create_dir_all(dir).map_err(AppError::from)?;
        }

        let packs = read_json_or_default::<Vec<CursorPack>>(&root.join("packs.json"))?;
        let presets = read_json_or_default::<Vec<CursorPreset>>(&root.join("presets.json"))?;
        let settings = read_settings(&root.join("settings.json"))?;
        let progression =
            read_json_or_default::<Progression>(&root.join("progression.json"))?;

        Ok(Self {
            scope: RwLock::new(root.clone()),
            root,
            packs: RwLock::new(packs),
            presets: RwLock::new(presets),
            settings: RwLock::new(settings),
            progression: RwLock::new(progression),
        })
    }

    // --- Paths ---------------------------------------------------------

    /// Root of the application data directory.
    pub fn root(&self) -> &Path {
        &self.root
    }

    /// Directory holding every per-account data scope.
    pub fn accounts_dir(&self) -> PathBuf {
        self.root.join("accounts")
    }

    /// Directory all user data currently resolves against (the guest root or
    /// an account scope).
    pub fn scope_dir(&self) -> PathBuf {
        self.scope.read().expect("scope lock poisoned").clone()
    }

    /// The account id this store is currently scoped to, or `None` for the
    /// guest (signed-out) scope.
    pub fn active_account_id(&self) -> Option<String> {
        let scope = self.scope_dir();
        if scope == self.root {
            return None;
        }
        scope.file_name().map(|s| s.to_string_lossy().into_owned())
    }

    /// Directory for automatic scheme snapshots.
    pub fn backups_dir(&self) -> PathBuf {
        self.scope_dir().join("backups")
    }

    /// Directory holding the cursor files of one pack.
    pub fn pack_dir(&self, id: &PackId) -> PathBuf {
        self.scope_dir().join("packs").join(&id.0)
    }

    /// Scopes the store to the given Google account, creating its data
    /// directory on first login and reloading all in-memory caches from it.
    pub fn set_active_account(&self, account_id: &str) -> CmdResult<()> {
        let dir = self.accounts_dir().join(sanitize_account_id(account_id));
        self.set_scope(&dir)
    }

    /// Returns the store to the guest (signed-out) scope and reloads its data.
    pub fn clear_active_account(&self) -> CmdResult<()> {
        self.set_scope(&self.root)
    }

    /// Switches the active scope and reloads packs/presets/settings from it.
    fn set_scope(&self, dir: &Path) -> CmdResult<()> {
        fs::create_dir_all(dir).map_err(AppError::from)?;
        fs::create_dir_all(dir.join("packs")).map_err(AppError::from)?;
        fs::create_dir_all(dir.join("backups")).map_err(AppError::from)?;
        let packs = read_json_or_default::<Vec<CursorPack>>(&dir.join("packs.json"))?;
        let presets = read_json_or_default::<Vec<CursorPreset>>(&dir.join("presets.json"))?;
        let settings = read_settings(&dir.join("settings.json"))?;
        let progression = read_json_or_default::<Progression>(&dir.join("progression.json"))?;
        *self.scope.write().expect("scope lock poisoned") = dir.to_path_buf();
        *self.packs.write().expect("packs lock poisoned") = packs;
        *self.presets.write().expect("presets lock poisoned") = presets;
        *self.settings.write().expect("settings lock poisoned") = settings;
        *self.progression.write().expect("progression lock poisoned") = progression;
        Ok(())
    }

    /// Resolves a (possibly relative) pack file path against the pack's
    /// install directory.
    pub fn resolve_pack_file(&self, pack: &CursorPack, file: &Path) -> PathBuf {
        if file.is_absolute() {
            file.to_path_buf()
        } else {
            self.pack_dir(&pack.id).join(file)
        }
    }

    // --- Packs ---------------------------------------------------------

    pub fn list_packs(&self) -> Vec<CursorPack> {
        self.packs.read().expect("packs lock poisoned").clone()
    }

    pub fn get_pack(&self, id: &PackId) -> Option<CursorPack> {
        self.packs
            .read()
            .expect("packs lock poisoned")
            .iter()
            .find(|p| &p.id == id)
            .cloned()
    }

    /// Inserts or replaces a pack and persists the index.
    pub fn upsert_pack(&self, pack: &CursorPack) -> CmdResult<()> {
        {
            let mut packs = self.packs.write().expect("packs lock poisoned");
            match packs.iter_mut().find(|p| p.id == pack.id) {
                Some(existing) => *existing = pack.clone(),
                None => packs.push(pack.clone()),
            }
        }
        self.flush_packs()
    }

    /// Removes a pack (index entry and payload directory) and returns it.
    pub fn remove_pack(&self, id: &PackId) -> CmdResult<Option<CursorPack>> {
        let removed = {
            let mut packs = self.packs.write().expect("packs lock poisoned");
            let index = packs
                .iter()
                .position(|p| &p.id == id)
                .map(|i| packs.remove(i));
            index
        };
        self.flush_packs()?;
        if removed.is_some() {
            let dir = self.pack_dir(id);
            if dir.exists() {
                fs::remove_dir_all(&dir).map_err(AppError::from)?;
            }
        }
        Ok(removed)
    }

    fn flush_packs(&self) -> CmdResult<()> {
        let packs = self.packs.read().expect("packs lock poisoned");
        write_json_atomic(&self.scope_dir().join("packs.json"), &*packs)
    }

    // --- Presets -------------------------------------------------------

    pub fn list_presets(&self) -> Vec<CursorPreset> {
        self.presets.read().expect("presets lock poisoned").clone()
    }

    pub fn get_preset(&self, id: &str) -> Option<CursorPreset> {
        self.presets
            .read()
            .expect("presets lock poisoned")
            .iter()
            .find(|p| p.id == id)
            .cloned()
    }

    /// Inserts or replaces a preset and persists the list.
    pub fn upsert_preset(&self, preset: &CursorPreset) -> CmdResult<()> {
        {
            let mut presets = self.presets.write().expect("presets lock poisoned");
            match presets.iter_mut().find(|p| p.id == preset.id) {
                Some(existing) => *existing = preset.clone(),
                None => presets.push(preset.clone()),
            }
        }
        let presets = self.presets.read().expect("presets lock poisoned");
        write_json_atomic(&self.scope_dir().join("presets.json"), &*presets)
    }

    pub fn remove_preset(&self, id: &str) -> CmdResult<Option<CursorPreset>> {
        let removed = {
            let mut presets = self.presets.write().expect("presets lock poisoned");
            presets
                .iter()
                .position(|p| p.id == id)
                .map(|i| presets.remove(i))
        };
        let presets = self.presets.read().expect("presets lock poisoned");
        write_json_atomic(&self.scope_dir().join("presets.json"), &*presets)?;
        Ok(removed)
    }

    // --- Settings ------------------------------------------------------

    pub fn settings(&self) -> AppSettings {
        self.settings
            .read()
            .expect("settings lock poisoned")
            .clone()
    }

    pub fn set_settings(&self, settings: &AppSettings) -> CmdResult<()> {
        *self.settings.write().expect("settings lock poisoned") = settings.clone();
        write_json_atomic(&self.scope_dir().join("settings.json"), settings)
    }

    // --- Progression ---------------------------------------------------

    /// Returns the active profile's progression snapshot.
    pub fn progression(&self) -> Progression {
        self.progression
            .read()
            .expect("progression lock poisoned")
            .clone()
    }

    /// Persists the active profile's progression snapshot.
    pub fn set_progression(&self, progression: &Progression) -> CmdResult<()> {
        *self.progression.write().expect("progression lock poisoned") = progression.clone();
        write_json_atomic(&self.scope_dir().join("progression.json"), progression)
    }

    /// Counts this launch for the active profile (called once at startup).
    pub fn record_launch(&self) -> CmdResult<()> {
        let mut next = self.progression();
        next.launches += 1;
        self.set_progression(&next)
    }

    /// Adds whole seconds of running time to the active profile and persists.
    pub fn add_playtime(&self, seconds: i64) -> CmdResult<()> {
        if seconds <= 0 {
            return Ok(());
        }
        let mut next = self.progression();
        next.playtime_seconds += seconds;
        next.updated_at = now_ms();
        self.set_progression(&next)
    }
}

/// Normalizes a Google account id into a safe directory name.
fn sanitize_account_id(id: &str) -> String {
    let cleaned: String = id
        .chars()
        .map(|c| {
            if c.is_ascii_alphanumeric() || matches!(c, '.' | '-' | '_') {
                c
            } else {
                '_'
            }
        })
        .collect();
    if cleaned.is_empty() || cleaned == "." || cleaned == ".." {
        "account".to_string()
    } else {
        cleaned
    }
}

/// Reads the settings document, migrating older schema versions to the
/// current shape, defaulting when absent and quarantining corrupt documents.
fn read_settings(path: &Path) -> CmdResult<AppSettings> {
    match fs::read_to_string(path) {
        Ok(raw) => match settings::parse_settings(&raw) {
            Ok(value) => Ok(value),
            Err(err) => {
                let stamp = now_ms();
                let quarantine = path.with_extension(format!("corrupt-{stamp}"));
                if fs::rename(path, &quarantine).is_ok() {
                    eprintln!(
                        "[cursorx] storage: corrupt settings document {} quarantined as {}",
                        path.display(),
                        quarantine.display()
                    );
                }
                eprintln!("[cursorx] storage: discarding corrupt settings document: {err}");
                Ok(AppSettings::default())
            }
        },
        Err(err) if err.kind() == std::io::ErrorKind::NotFound => Ok(AppSettings::default()),
        Err(err) => Err(AppError::from(err)),
    }
}

/// Serializes `value` to the file at `path` through a temp file + rename.
pub(crate) fn write_json_atomic(path: &Path, value: &impl Serialize) -> CmdResult<()> {
    let parent = path.parent().ok_or_else(|| {
        AppError::new(
            AppErrorCode::Database,
            "storage document has no parent directory",
        )
    })?;
    fs::create_dir_all(parent).map_err(AppError::from)?;
    let tmp = path.with_extension("tmp");
    let json = serde_json::to_string_pretty(value).map_err(AppError::from)?;
    fs::write(&tmp, format!("{json}\n")).map_err(AppError::from)?;
    fs::rename(&tmp, path).map_err(AppError::from)
}

/// Reads a JSON document, defaulting when absent and quarantining corrupt
/// documents so the application always boots.
fn read_json_or_default<T: Default + DeserializeOwned>(path: &Path) -> CmdResult<T> {
    match fs::read_to_string(path) {
        Ok(raw) => match serde_json::from_str(&raw) {
            Ok(value) => Ok(value),
            Err(err) => {
                let stamp = now_ms();
                let quarantine = path.with_extension(format!("corrupt-{stamp}"));
                if fs::rename(path, &quarantine).is_ok() {
                    eprintln!(
                        "[cursorx] storage: corrupt document {} quarantined as {}",
                        path.display(),
                        quarantine.display()
                    );
                }
                eprintln!("[cursorx] storage: discarding corrupt document: {err}");
                Ok(T::default())
            }
        },
        Err(err) if err.kind() == std::io::ErrorKind::NotFound => Ok(T::default()),
        Err(err) => Err(AppError::from(err)),
    }
}
