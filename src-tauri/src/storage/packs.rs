//! Pack ingestion and installation.
//!
//! Imports a cursor pack from an unpacked folder or a ZIP archive, validates
//! its contents, maps cursor files to system slots (using a `*.theme` /
//! `install.inf` manifest when present, otherwise filename heuristics), and
//! persists the pack through the [`Store`].

use std::collections::{HashMap, HashSet};
use std::fs;
use std::io::Read;
use std::path::{Component, Path, PathBuf};

use uuid::Uuid;
use zip::ZipArchive;

use crate::domain::cursor::{CursorScheme, CursorSchemeEntry, CursorSlotId};
use crate::domain::now_ms;
use crate::domain::original::{OriginalMeta, PackOrigin};
use crate::domain::pack::{CursorPack, ImportOutcome, PackId, PackSource};
use crate::error::{AppError, AppErrorCode, CmdResult};
use crate::storage::Store;

/// Recognised cursor file extensions (Windows cursor formats).
const CURSOR_EXTS: &[&str] = &["cur", "ani", "ico"];

/// Extensions that may contain a `[Control Panel\Cursors]` scheme manifest.
const MANIFEST_EXTS: &[&str] = &["theme", "inf", "ini", "cfg", "txt"];

/// Canonical system cursor slots, mirroring `platform::windows::SLOTS`.
const SLOTS: &[&str] = &[
    "AppStarting",
    "Arrow",
    "Crosshair",
    "Hand",
    "Help",
    "IBeam",
    "No",
    "SizeAll",
    "SizeNESW",
    "SizeNS",
    "SizeNWSE",
    "SizeWE",
    "UpArrow",
    "Wait",
];

/// A single candidate file discovered during an import.
struct ImportEntry {
    /// Path relative to the pack root (sanitized for archives).
    rel_path: PathBuf,
    bytes: Vec<u8>,
}

/// Imports a cursor pack from an unpacked folder on disk.
pub fn import_from_folder(store: &Store, folder: &Path) -> CmdResult<ImportOutcome> {
    if !folder.is_dir() {
        return Err(AppError::new(
            AppErrorCode::InvalidArgument,
            "selected path is not a folder",
        ));
    }
    let entries = collect_folder_entries(folder)?;
    if entries.is_empty() {
        return Err(AppError::new(
            AppErrorCode::ImportFailed,
            "folder contains no files",
        ));
    }
    let name = folder
        .file_name()
        .map(|s| s.to_string_lossy().into_owned())
        .unwrap_or_else(|| "Cursor Pack".to_string());
    commit_pack(
        store,
        PackSource::Folder(folder.to_path_buf()),
        entries,
        &name,
    )
}

/// Imports a cursor pack from a ZIP archive on disk.
pub fn import_from_zip(store: &Store, zip: &Path) -> CmdResult<ImportOutcome> {
    if !zip.is_file() {
        return Err(AppError::new(
            AppErrorCode::InvalidArgument,
            "selected path is not a file",
        ));
    }
    let mut entries = collect_zip_entries(zip)?;
    if entries.is_empty() {
        return Err(AppError::new(
            AppErrorCode::ImportFailed,
            "ZIP archive contains no files",
        ));
    }
    strip_single_top_dir(&mut entries);
    let name = zip
        .file_stem()
        .map(|s| s.to_string_lossy().into_owned())
        .unwrap_or_else(|| "Cursor Pack".to_string());
    commit_pack(
        store,
        PackSource::Archive(zip.to_path_buf()),
        entries,
        &name,
    )
}

/// Resolves a pack's relative scheme paths to absolute paths, dropping any
/// entries whose file no longer exists (those slots fall back to the system
/// default).
pub fn resolve_scheme(store: &Store, pack: &CursorPack) -> CursorScheme {
    let mut entries = Vec::with_capacity(pack.scheme.entries.len());
    for entry in &pack.scheme.entries {
        let file = entry
            .file
            .as_ref()
            .map(|f| store.resolve_pack_file(pack, f))
            .filter(|p| p.exists());
        entries.push(CursorSchemeEntry {
            slot: entry.slot.clone(),
            file,
        });
    }
    CursorScheme { entries }
}

// ---------------------------------------------------------------------
// Originals (built-in collection)
// ---------------------------------------------------------------------

/// Installs a generated "CursorX Originals" pack.
///
/// The frontend rasterizes each design to a `.cur` payload and sends the
/// `slot → bytes` map alongside its metadata. This validates the payloads,
/// writes them into a fresh pack directory, and persists the pack exactly
/// like an imported one so apply/preview/favorites all work unchanged.
pub fn install_original(
    store: &Store,
    meta: &OriginalMeta,
    files: &HashMap<String, Vec<u8>>,
) -> CmdResult<ImportOutcome> {
    if files.is_empty() {
        return Err(AppError::new(
            AppErrorCode::InvalidArgument,
            "original pack contains no cursor files",
        ));
    }
    // Idempotent install: re-installing an original returns the existing pack.
    if let Some(existing) = store
        .list_packs()
        .into_iter()
        .find(|p| p.origin.as_ref().map(|o| o.slug.as_str()) == Some(meta.slug.as_str()))
    {
        return Ok(ImportOutcome {
            pack: existing.clone(),
            files_found: files.len(),
            mapped_slots: existing.scheme.entries.len(),
            duplicate_of: Some(existing.id.0.clone()),
            warnings: vec!["already installed".to_string()],
        });
    }
    // Only accept known slots with valid cursor payloads. This is the
    // security boundary for a future marketplace: unknown slots and malformed
    // files are rejected before anything is written to disk.
    for (slot, bytes) in files {
        if canonical_slot(slot).is_none() {
            return Err(AppError::new(
                AppErrorCode::InvalidArgument,
                format!("unknown cursor slot '{slot}'"),
            ));
        }
        if !valid_cursor_bytes(bytes) {
            return Err(AppError::new(
                AppErrorCode::InvalidCursorFile,
                format!("cursor data for slot '{slot}' is not a valid .cur file"),
            ));
        }
    }

    let id = PackId(Uuid::new_v4().to_string());
    let pack_dir = store.pack_dir(&id);
    let cursors_dir = pack_dir.join("cursors");

    let result = (|| -> CmdResult<ImportOutcome> {
        fs::create_dir_all(&cursors_dir).map_err(AppError::from)?;

        // Normalize the incoming slot keys to their canonical casing. The
        // frontend sends lowercase keys ("arrow", "wait", "hand") but SLOTS is
        // PascalCase; without this the lookup below silently skips every slot
        // and produces an empty pack.
        let files: HashMap<&'static str, &Vec<u8>> = files
            .iter()
            .filter_map(|(slot, bytes)| canonical_slot(slot).map(|s| (s, bytes)))
            .collect();

        let mut scheme_entries = Vec::new();
        for slot in SLOTS {
            let Some(bytes) = files.get(*slot) else {
                continue;
            };
            let name = format!("{}.cur", slot.to_ascii_lowercase());
            fs::write(cursors_dir.join(&name), bytes).map_err(AppError::from)?;
            scheme_entries.push(CursorSchemeEntry {
                slot: CursorSlotId((*slot).to_string()),
                file: Some(PathBuf::from("cursors").join(&name)),
            });
        }

        let mapped_slots = scheme_entries.len();
        let now = now_ms();
        let pack = CursorPack {
            id: id.clone(),
            name: clean_pack_name(&meta.name),
            version: meta.version.clone(),
            author: Some("CursorX Originals".to_string()),
            description: Some(meta.description.clone()),
            installed_at: now,
            updated_at: now,
            source: PackSource::Original(pack_dir.clone()),
            scheme: CursorScheme {
                entries: scheme_entries,
            },
            favorite: false,
            last_used_at: None,
            origin: Some(PackOrigin {
                slug: meta.slug.clone(),
                collection: "CursorX Originals".to_string(),
                category: meta.category.clone(),
                rarity: meta.rarity,
                art: meta.art.clone(),
            }),
        };

        let duplicate_of = detect_duplicate(store, &pack);
        let outcome = ImportOutcome {
            pack: pack.clone(),
            files_found: files.len(),
            mapped_slots,
            duplicate_of,
            warnings: Vec::new(),
        };
        store.upsert_pack(&pack)?;
        Ok(outcome)
    })();

    if let Err(err) = &result {
        let _ = fs::remove_dir_all(&pack_dir);
        eprintln!("[cursorx] original: discarding partial pack: {err:?}");
    }
    result
}

/// Signature check for Windows cursor payloads.
///
/// - `.cur` / `.ico` start with an `ICONDIR` header (reserved `00 00`, type
///   `01` = icon or `02` = cursor).
/// - `.ani` is a `RIFF` container whose form type is `ACON`.
fn valid_cursor_bytes(bytes: &[u8]) -> bool {
    if bytes.len() < 12 {
        return false;
    }
    if bytes[0] == 0 && bytes[1] == 0 && (bytes[2] == 1 || bytes[2] == 2) {
        return true;
    }
    bytes.starts_with(b"RIFF") && &bytes[8..12] == b"ACON"
}

// ---------------------------------------------------------------------
// Ingestion internals
// ---------------------------------------------------------------------

/// Validates, copies, indexes, and persists an imported pack, reporting
/// validation stats and any likely duplicate.
fn commit_pack(
    store: &Store,
    source: PackSource,
    entries: Vec<ImportEntry>,
    default_name: &str,
) -> CmdResult<ImportOutcome> {
    let cursor_entries: Vec<&ImportEntry> = entries
        .iter()
        .filter(|e| has_cursor_extension(&e.rel_path))
        .collect();

    if cursor_entries.is_empty() {
        return Err(AppError::new(
            AppErrorCode::ImportFailed,
            "no cursor files (.cur, .ani or .ico) found in the selected source",
        ));
    }

    let mut warnings = Vec::new();
    if cursor_entries.len() < entries.len() {
        warnings.push(format!(
            "{} non-cursor file(s) were ignored",
            entries.len() - cursor_entries.len()
        ));
    }

    // Slot → original relative path, from the manifest first, then heuristics.
    let mut scheme_by_slot: HashMap<String, PathBuf> = HashMap::new();
    for (slot, fname) in parse_manifest_entries(&entries) {
        if let Some(canon) = canonical_slot(&slot) {
            if let Some(e) = entries.iter().find(|e| file_name_eq(&e.rel_path, &fname)) {
                scheme_by_slot
                    .entry(canon.to_string())
                    .or_insert_with(|| e.rel_path.clone());
            }
        }
    }
    for e in &cursor_entries {
        let stem = e
            .rel_path
            .file_stem()
            .map(|s| s.to_string_lossy().into_owned())
            .unwrap_or_default();
        if let Some(slot) = match_slot(&stem) {
            scheme_by_slot
                .entry(slot.to_string())
                .or_insert_with(|| e.rel_path.clone());
        }
    }
    if scheme_by_slot.is_empty() {
        warnings.push(
            "no system slots could be inferred from the file names; the pack was imported without a scheme"
                .to_string(),
        );
    }

    let id = PackId(Uuid::new_v4().to_string());
    let pack_dir = store.pack_dir(&id);
    let cursors_dir = pack_dir.join("cursors");

    // Copy files first so a failure can clean the partial directory up.
    let result = (|| -> CmdResult<ImportOutcome> {
        fs::create_dir_all(&cursors_dir).map_err(AppError::from)?;
        let mut used: HashSet<String> = HashSet::new();
        let mut stored: HashMap<String, String> = HashMap::new();
        for e in &cursor_entries {
            let base = e
                .rel_path
                .file_name()
                .map(|s| sanitize_filename(&s.to_string_lossy()))
                .unwrap_or_else(|| "cursor.cur".to_string());
            let name = unique_name(&mut used, &base);
            fs::write(cursors_dir.join(&name), &e.bytes).map_err(AppError::from)?;
            stored.insert(e.rel_path.to_string_lossy().into_owned(), name);
        }

        let now = now_ms();
        let mut scheme_entries = Vec::new();
        for slot in SLOTS {
            if let Some(rel) = scheme_by_slot.get(*slot) {
                let key = rel.to_string_lossy().into_owned();
                if let Some(stored_name) = stored.get(&key) {
                    scheme_entries.push(CursorSchemeEntry {
                        slot: CursorSlotId(slot.to_string()),
                        file: Some(PathBuf::from("cursors").join(stored_name)),
                    });
                }
            }
        }

        let mapped_slots = scheme_entries.len();

        if mapped_slots == 0 && matches!(source, PackSource::Archive(_)) {
            return Err(AppError::new(
                AppErrorCode::ImportFailed,
                "No supported cursor slots were found in this cursor pack.",
            ));
        }

        let pack = CursorPack {
            id: id.clone(),
            name: clean_pack_name(default_name),
            version: "1.0.0".to_string(),
            author: None,
            description: None,
            installed_at: now,
            updated_at: now,
            source,
            scheme: CursorScheme {
                entries: scheme_entries,
            },
            favorite: false,
            last_used_at: None,
            origin: None,
        };

        let duplicate_of = detect_duplicate(store, &pack);

        let outcome = ImportOutcome {
            pack: pack.clone(),
            files_found: cursor_entries.len(),
            mapped_slots,
            duplicate_of,
            warnings,
        };
        store.upsert_pack(&pack)?;
        Ok(outcome)
    })();

    if let Err(err) = &result {
        let _ = fs::remove_dir_all(&pack_dir);
        eprintln!("[cursorx] import: discarding partial pack: {err:?}");
    }
    result
}

/// Builds a deterministic fingerprint of a pack's scheme (sorted slot:file
/// pairs) so identical re-imports can be recognised regardless of name.
fn scheme_fingerprint(pack: &CursorPack) -> String {
    let mut parts: Vec<String> = pack
        .scheme
        .entries
        .iter()
        .filter_map(|e| {
            e.file.as_ref().map(|f| {
                format!(
                    "{}:{}",
                    e.slot.0.to_ascii_lowercase(),
                    f.to_string_lossy().to_ascii_lowercase()
                )
            })
        })
        .collect();
    parts.sort();
    parts.join("|")
}

/// Returns the id of an existing pack this import duplicates, if any.
///
/// A pack is considered a duplicate when its normalized name matches an
/// installed pack, or when its scheme fingerprint is identical.
fn detect_duplicate(store: &Store, pack: &CursorPack) -> Option<String> {
    let fingerprint = scheme_fingerprint(pack);
    let name = pack.name.to_ascii_lowercase();
    store.list_packs().into_iter().find_map(|existing| {
        if existing.name.eq_ignore_ascii_case(&name) || scheme_fingerprint(&existing) == fingerprint
        {
            Some(existing.id.0)
        } else {
            None
        }
    })
}

/// Recursively collects all files under `root`, as relative-path entries.
fn collect_folder_entries(root: &Path) -> CmdResult<Vec<ImportEntry>> {
    let mut out = Vec::new();
    collect_folder_entries_rec(root, root, &mut out)?;
    Ok(out)
}

fn collect_folder_entries_rec(
    root: &Path,
    dir: &Path,
    out: &mut Vec<ImportEntry>,
) -> CmdResult<()> {
    for entry in fs::read_dir(dir).map_err(AppError::from)? {
        let entry = entry.map_err(AppError::from)?;
        let path = entry.path();
        let file_name = entry.file_name().to_string_lossy().into_owned();
        if file_name.starts_with('.') || file_name.ends_with('~') {
            continue;
        }
        let ty = entry.file_type().map_err(AppError::from)?;
        if ty.is_dir() {
            collect_folder_entries_rec(root, &path, out)?;
        } else if ty.is_file() {
            let rel = path.strip_prefix(root).unwrap_or(&path).to_path_buf();
            let bytes = fs::read(&path).map_err(AppError::from)?;
            out.push(ImportEntry {
                rel_path: rel,
                bytes,
            });
        }
    }
    Ok(())
}

/// Reads every file inside a ZIP archive, guarding against path traversal.
fn collect_zip_entries(zip_path: &Path) -> CmdResult<Vec<ImportEntry>> {
    let file = fs::File::open(zip_path).map_err(AppError::from)?;
    let mut archive = ZipArchive::new(file).map_err(AppError::from)?;
    let mut out = Vec::new();
    for i in 0..archive.len() {
        let mut entry = archive.by_index(i).map_err(AppError::from)?;
        if entry.is_dir() {
            continue;
        }
        let Some(rel) = sanitize_zip_name(entry.name()) else {
            eprintln!(
                "[cursorx] import: skipping unsafe archive path '{}'",
                entry.name()
            );
            continue;
        };
        let mut bytes = Vec::new();
        entry.read_to_end(&mut bytes).map_err(AppError::from)?;
        out.push(ImportEntry {
            rel_path: rel,
            bytes,
        });
    }
    Ok(out)
}

/// Converts a raw archive path to a safe relative path, rejecting traversal.
fn sanitize_zip_name(name: &str) -> Option<PathBuf> {
    let cleaned = name.replace('\\', "/");
    let cleaned = cleaned.trim_start_matches('/');
    if cleaned.is_empty() {
        return None;
    }
    let mut out = PathBuf::new();
    for comp in Path::new(cleaned).components() {
        match comp {
            Component::Normal(part) => out.push(part),
            Component::CurDir => {}
            Component::ParentDir | Component::RootDir | Component::Prefix(_) => return None,
        }
    }
    if out.as_os_str().is_empty() {
        None
    } else {
        Some(out)
    }
}

/// Strips a single wrapping top-level directory, when every entry shares it.
fn strip_single_top_dir(entries: &mut [ImportEntry]) {
    let firsts: HashSet<String> = entries
        .iter()
        .filter_map(|e| {
            e.rel_path
                .components()
                .next()
                .map(|c| c.as_os_str().to_string_lossy().into_owned())
        })
        .collect();
    if firsts.len() == 1 && entries.iter().all(|e| e.rel_path.components().count() > 1) {
        for e in entries.iter_mut() {
            let mut it = e.rel_path.components();
            it.next();
            e.rel_path = it.as_path().to_path_buf();
        }
    }
}

/// Looks for a `[Control Panel\Cursors]` section in any manifest-like file
/// and returns slot → cursor file name pairs.
fn parse_manifest_entries(entries: &[ImportEntry]) -> HashMap<String, String> {
    let mut out: HashMap<String, String> = HashMap::new();
    for e in entries {
        let ext = e
            .rel_path
            .extension()
            .and_then(|x| x.to_str())
            .map(|x| x.to_ascii_lowercase())
            .unwrap_or_default();
        if !MANIFEST_EXTS.contains(&ext.as_str()) {
            continue;
        }
        let Ok(text) = std::str::from_utf8(&e.bytes) else {
            continue;
        };
        let Some(map) = parse_ini_section(text, "[Control Panel\\Cursors]") else {
            continue;
        };
        for (key, value) in map {
            let fname = Path::new(value.trim())
                .file_name()
                .map(|s| s.to_string_lossy().into_owned())
                .unwrap_or_default();
            if !fname.is_empty() {
                out.entry(key).or_insert(fname);
            }
        }
    }
    out
}

/// Parses the `key = value` lines of one INI section.
fn parse_ini_section(text: &str, section: &str) -> Option<HashMap<String, String>> {
    let mut in_section = false;
    let mut map = HashMap::new();
    for raw in text.lines() {
        let line = raw.trim();
        if line.starts_with('[') {
            in_section = line.eq_ignore_ascii_case(section);
            continue;
        }
        if !in_section {
            continue;
        }
        let content = line.split(';').next().unwrap_or("").trim();
        if content.is_empty() {
            continue;
        }
        if let Some((k, v)) = content.split_once('=') {
            map.insert(k.trim().to_string(), v.trim().to_string());
        }
    }
    if map.is_empty() {
        None
    } else {
        Some(map)
    }
}

/// Whether `path` names a supported cursor file.
fn has_cursor_extension(path: &Path) -> bool {
    path.extension()
        .and_then(|e| e.to_str())
        .map(|e| CURSOR_EXTS.contains(&e.to_ascii_lowercase().as_str()))
        .unwrap_or(false)
}

fn file_name_eq(path: &Path, name: &str) -> bool {
    path.file_name()
        .map(|s| s.to_string_lossy() == name)
        .unwrap_or(false)
}

/// Resolves a case-insensitive slot name to its canonical form.
fn canonical_slot(key: &str) -> Option<&'static str> {
    SLOTS.iter().find(|s| s.eq_ignore_ascii_case(key)).copied()
}

/// Maps a file stem to the most likely canonical slot it represents.
fn match_slot(stem: &str) -> Option<&'static str> {
    let lower = stem.to_ascii_lowercase();
    if let Some(canon) = canonical_slot(&lower) {
        return Some(canon);
    }
    let tokens: Vec<&str> = lower
        .split(|c: char| !c.is_ascii_alphanumeric())
        .filter(|t| !t.is_empty())
        .collect();
    for token in &tokens {
        if let Some(slot) = keyword_to_slot(token) {
            return Some(slot);
        }
    }
    None
}

/// Filename token → canonical slot heuristics.
fn keyword_to_slot(kw: &str) -> Option<&'static str> {
    match kw {
        "normal" | "select" | "default" | "pointer" | "cursor" => Some("Arrow"),
        "text" | "ibeam" | "caret" => Some("IBeam"),
        "busy" | "hourglass" | "waiting" => Some("Wait"),
        "appstarting" | "working" | "progress" => Some("AppStarting"),
        "hand" | "hand2" | "link" | "click" => Some("Hand"),
        "help" | "question" | "whatsthis" => Some("Help"),
        "no" | "unavailable" | "notallowed" | "forbidden" | "none" => Some("No"),
        "move" | "all" | "sizemove" => Some("SizeAll"),
        "nesw" | "diag1" | "sizenesw" => Some("SizeNESW"),
        "ns" | "vertical" | "sizens" | "vresize" => Some("SizeNS"),
        "nwse" | "diag2" | "sizenwse" => Some("SizeNWSE"),
        "we" | "horizontal" | "sizewe" | "hresize" => Some("SizeWE"),
        "up" | "uparrow" | "alternate" => Some("UpArrow"),
        "cross" | "crosshair" | "precision" | "target" => Some("Crosshair"),
        _ => None,
    }
}

/// Keeps only characters that are safe in a file name.
fn sanitize_filename(name: &str) -> String {
    let cleaned: String = name
        .chars()
        .map(|ch| {
            if ch.is_alphanumeric() || matches!(ch, '.' | '-' | '_' | ' ') {
                ch
            } else {
                '_'
            }
        })
        .collect();
    if cleaned.is_empty() {
        "cursor.cur".to_string()
    } else {
        cleaned
    }
}

/// Returns `base`, or `stem-2.ext`, `stem-3.ext`, … when taken.
fn unique_name(used: &mut HashSet<String>, base: &str) -> String {
    if used.insert(base.to_string()) {
        return base.to_string();
    }
    let path = Path::new(base);
    let stem = path
        .file_stem()
        .map(|s| s.to_string_lossy().into_owned())
        .unwrap_or_default();
    let ext = path
        .extension()
        .map(|s| s.to_string_lossy().into_owned())
        .unwrap_or_default();
    let mut i = 2;
    loop {
        let candidate = if ext.is_empty() {
            format!("{stem}-{i}")
        } else {
            format!("{stem}-{i}.{ext}")
        };
        if used.insert(candidate.clone()) {
            return candidate;
        }
        i += 1;
    }
}

/// Human-friendly display name from a folder/archive stem.
fn clean_pack_name(raw: &str) -> String {
    let mut out = String::with_capacity(raw.len());
    let mut prev_ws = false;
    for ch in raw.trim().chars() {
        if ch == '_' || ch == '-' || ch.is_whitespace() {
            if !prev_ws && !out.is_empty() {
                out.push(' ');
            }
            prev_ws = true;
        } else {
            out.push(ch);
            prev_ws = false;
        }
    }
    let mut out = out.trim().to_string();
    if out.is_empty() {
        out = "Cursor Pack".to_string();
    }
    if out.len() > 80 {
        out.truncate(80);
    }
    out
}

#[cfg(test)]
mod tests {
    use std::io::Write;

    use zip::write::SimpleFileOptions;
    use zip::{CompressionMethod, ZipWriter};

    use super::*;

    /// Minimal ICONDIR payload: reserved `00 00`, type `02` = cursor.
    fn cur_bytes() -> Vec<u8> {
        let mut b = vec![0u8; 40];
        b[2] = 2;
        b[3] = 1;
        b
    }

    fn temp_store(tag: &str) -> Store {
        let dir = std::env::temp_dir().join(format!("cursorx-{tag}-{}", Uuid::new_v4()));
        let _ = fs::remove_dir_all(&dir);
        Store::open(dir).unwrap()
    }

    fn write_zip(path: &Path, files: &[(&str, &[u8])]) {
        let mut writer = ZipWriter::new(fs::File::create(path).unwrap());
        for (name, data) in files {
            writer
                .start_file(
                    *name,
                    SimpleFileOptions::default()
                        .compression_method(CompressionMethod::Deflated),
                )
                .unwrap();
            writer.write_all(data).unwrap();
        }
        writer.finish().unwrap();
    }

    #[test]
    fn flat_zip_maps_all_slots() {
        let store = temp_store("flat");
        let zip = store.root().join("flat.zip");
        write_zip(
            &zip,
            &[
                ("Arrow.cur", cur_bytes().as_slice()),
                ("Hand.cur", cur_bytes().as_slice()),
                ("Wait.cur", cur_bytes().as_slice()),
            ],
        );
        let outcome = import_from_zip(&store, &zip).expect("flat ZIP imports");
        assert_eq!(outcome.mapped_slots, 3);
        assert_eq!(outcome.files_found, 3);
        assert_eq!(outcome.pack.scheme.entries.len(), 3);
        assert_eq!(store.list_packs().len(), 1);
    }

    #[test]
    fn nested_zip_maps_all_slots() {
        let store = temp_store("nested");
        let zip = store.root().join("nested.zip");
        write_zip(
            &zip,
            &[
                ("Anime Energy/Arrow.cur", cur_bytes().as_slice()),
                ("Anime Energy/Hand.cur", cur_bytes().as_slice()),
                ("Anime Energy/Wait.cur", cur_bytes().as_slice()),
            ],
        );
        let outcome = import_from_zip(&store, &zip).expect("nested ZIP imports");
        assert_eq!(outcome.mapped_slots, 3);
        assert_eq!(outcome.pack.scheme.entries.len(), 3);
    }

    #[test]
    fn recognizable_names_map_to_slots() {
        let store = temp_store("recognizable");
        let zip = store.root().join("recognizable.zip");
        write_zip(
            &zip,
            &[
                ("pointer.cur", cur_bytes().as_slice()),
                ("text.cur", cur_bytes().as_slice()),
                ("busy.cur", cur_bytes().as_slice()),
            ],
        );
        let outcome = import_from_zip(&store, &zip).expect("keyword-mapped ZIP imports");
        assert_eq!(outcome.mapped_slots, 3);
    }

    #[test]
    fn unmappable_zip_is_rejected_and_cleaned_up() {
        let store = temp_store("rejected");
        let zip = store.root().join("rejected.zip");
        write_zip(
            &zip,
            &[
                ("a.cur", cur_bytes().as_slice()),
                ("b.cur", cur_bytes().as_slice()),
                ("c.cur", cur_bytes().as_slice()),
            ],
        );
        let err = import_from_zip(&store, &zip).expect_err("unmappable ZIP is rejected");
        assert_eq!(
            err.message,
            "No supported cursor slots were found in this cursor pack."
        );
        assert!(store.list_packs().is_empty());
        let packs_dir = store.root().join("packs");
        assert_eq!(fs::read_dir(&packs_dir).unwrap().count(), 0);
    }

    #[test]
    fn lowercase_names_still_map() {
        let store = temp_store("lowercase");
        let zip = store.root().join("lowercase.zip");
        write_zip(
            &zip,
            &[
                ("arrow.cur", cur_bytes().as_slice()),
                ("hand.cur", cur_bytes().as_slice()),
                ("wait.cur", cur_bytes().as_slice()),
            ],
        );
        let outcome = import_from_zip(&store, &zip).expect("lowercase ZIP imports");
        assert_eq!(outcome.mapped_slots, 3);
    }
}

