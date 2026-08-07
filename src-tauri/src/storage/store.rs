//! The [`Store`] facade: all persistence for CursorX.

use std::fs;
use std::path::{Path, PathBuf};
use std::sync::RwLock;

use serde::de::DeserializeOwned;
use serde::Serialize;

use crate::domain::now_ms;
use crate::domain::pack::{CursorPack, PackId};
use crate::domain::preset::CursorPreset;
use crate::domain::settings::{self, AppSettings};
use crate::error::{AppError, AppErrorCode, CmdResult};

/// In-memory cache backed by atomic JSON documents on disk.
///
/// The store is cheap to construct, lives for the whole application lifetime
/// as Tauri managed state, and is safe to share across command invocations
/// (`&self` methods, internal `RwLock`s, no guard held across an await).
pub struct Store {
    root: PathBuf,
    packs_dir: PathBuf,
    backups_dir: PathBuf,
    packs_index: PathBuf,
    presets_file: PathBuf,
    settings_file: PathBuf,
    packs: RwLock<Vec<CursorPack>>,
    presets: RwLock<Vec<CursorPreset>>,
    settings: RwLock<AppSettings>,
}

impl Store {
    /// Opens (creating if necessary) the store rooted at `root`.
    ///
    /// Missing documents are initialized with their defaults; corrupt
    /// documents are quarantined (renamed with a `.corrupt-<ts>` suffix) so
    /// the application always boots.
    pub fn open(root: PathBuf) -> CmdResult<Self> {
        let packs_dir = root.join("packs");
        let backups_dir = root.join("backups");
        for dir in [&root, &packs_dir, &backups_dir] {
            fs::create_dir_all(dir).map_err(AppError::from)?;
        }

        let packs_index = root.join("packs.json");
        let presets_file = root.join("presets.json");
        let settings_file = root.join("settings.json");

        let packs = read_json_or_default::<Vec<CursorPack>>(&packs_index)?;
        let presets = read_json_or_default::<Vec<CursorPreset>>(&presets_file)?;
        let settings = read_settings(&settings_file)?;

        Ok(Self {
            root,
            packs_dir,
            backups_dir,
            packs_index,
            presets_file,
            settings_file,
            packs: RwLock::new(packs),
            presets: RwLock::new(presets),
            settings: RwLock::new(settings),
        })
    }

    // --- Paths ---------------------------------------------------------

    /// Root of the application data directory.
    pub fn root(&self) -> &Path {
        &self.root
    }

    /// Directory for automatic scheme snapshots.
    pub fn backups_dir(&self) -> &Path {
        &self.backups_dir
    }

    /// Directory holding the cursor files of one pack.
    pub fn pack_dir(&self, id: &PackId) -> PathBuf {
        self.packs_dir.join(&id.0)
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
        write_json_atomic(&self.packs_index, &*packs)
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
        write_json_atomic(&self.presets_file, &*presets)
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
        write_json_atomic(&self.presets_file, &*presets)?;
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
        write_json_atomic(&self.settings_file, settings)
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
