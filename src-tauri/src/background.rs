//! Custom background image management.
//!
//! Users can import a local image (downloaded from Google or anywhere else)
//! and use it as the application background. The image is copied into the
//! active profile's data scope so it is persisted per account/profile — the
//! guest and each Google account keep fully independent backgrounds. The
//! reference is stored in the scoped settings document as an absolute path
//! that the frontend serves through the asset protocol.

use std::fs;
use std::path::PathBuf;

use crate::error::{AppError, AppErrorCode, CmdResult};
use crate::storage::Store;

/// Maximum size accepted for a background image.
const BG_MAX_BYTES: u64 = 25 * 1024 * 1024;
/// Accepted background image extensions.
const BG_EXTS: &[&str] = &["png", "jpg", "jpeg", "gif", "webp", "bmp", "svg"];

/// Directory (inside the scope) holding imported background images.
const BG_DIR: &str = "backgrounds";

/// Validates a user-chosen image and copies it into the active scope as the
/// profile's background. Returns the absolute path of the stored image. Any
/// previously imported background for the same scope is removed.
pub fn import_image(store: &Store, source: &str) -> CmdResult<String> {
    let source = PathBuf::from(source);
    if !source.is_file() {
        return Err(AppError::new(
            AppErrorCode::InvalidArgument,
            "the selected image does not exist",
        ));
    }
    let ext = source
        .extension()
        .and_then(|e| e.to_str())
        .map(|e| e.to_ascii_lowercase())
        .filter(|e| BG_EXTS.contains(&e.as_str()))
        .ok_or_else(|| {
            AppError::new(
                AppErrorCode::InvalidArgument,
                "unsupported image type",
            )
            .with_hint("Choose a PNG, JPG, GIF, WebP, BMP, or SVG image.")
        })?;
    let size = fs::metadata(&source).map_err(AppError::from)?.len();
    if size > BG_MAX_BYTES {
        return Err(AppError::new(
            AppErrorCode::InvalidArgument,
            "image is too large",
        )
        .with_hint("Choose an image smaller than 25 MB."));
    }
    let bytes = fs::read(&source).map_err(AppError::from)?;
    if bytes.is_empty() {
        return Err(AppError::new(
            AppErrorCode::InvalidArgument,
            "the selected image is empty",
        ));
    }

    let scope = store.scope_dir();
    let dir = scope.join(BG_DIR);
    fs::create_dir_all(&dir).map_err(AppError::from)?;
    let rel_name = format!("background.{ext}");
    let target = dir.join(&rel_name);

    // Drop any previously imported background image from this scope.
    if let Ok(entries) = fs::read_dir(&dir) {
        for entry in entries.flatten() {
            let path = entry.path();
            if path.is_file() && path != target {
                let _ = fs::remove_file(&path);
            }
        }
    }

    let tmp = target.with_extension(format!("{ext}.tmp"));
    fs::write(&tmp, &bytes).map_err(AppError::from)?;
    fs::rename(&tmp, &target).map_err(AppError::from)?;

    Ok(target.to_string_lossy().into_owned())
}

/// Removes the imported background image for the active scope, if any.
pub fn clear_image(store: &Store) -> CmdResult<()> {
    let dir = store.scope_dir().join(BG_DIR);
    if !dir.exists() {
        return Ok(());
    }
    for entry in fs::read_dir(&dir).map_err(AppError::from)?.flatten() {
        let path = entry.path();
        if path.is_file() {
            let _ = fs::remove_file(&path);
        }
    }
    Ok(())
}
