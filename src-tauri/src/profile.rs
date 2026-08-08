//! Per-account profile persistence.
//!
//! Each signed-in Google account owns an editable profile document
//! (`profile.json`) living in its account-scoped data directory:
//!
//! ```text
//! <app_data>/accounts/<google-id>/profile.json
//! ```
//!
//! The guest (signed-out, beta) profile lives in the guest scope at the app
//! data root:
//!
//! ```text
//! <app_data>/profile.json
//! ```
//!
//! The document holds the user-editable identity (nickname and custom avatar)
//! while the raw Google identity (id/email/picture) always comes from the
//! signed-in OAuth session. On first login the profile is seeded from the
//! Google account (Google name as nickname, Google avatar as fallback), then
//! the user's own edits persist across sign-ins and restarts. Guests get the
//! same editable profile experience without any Google account.

use std::fs;
use std::path::{Path, PathBuf};

use serde::{Deserialize, Serialize};

use crate::auth::GoogleProfile;
use crate::domain::now_ms;
use crate::error::{AppError, AppErrorCode, CmdResult};
use crate::storage::Store;

/// Maximum size accepted for a custom avatar image.
const AVATAR_MAX_BYTES: u64 = 8 * 1024 * 1024;
/// Accepted avatar image extensions.
const AVATAR_EXTS: &[&str] = &["png", "jpg", "jpeg", "gif", "webp"];

/// Stable id of the local guest (signed-out) profile.
pub const GUEST_ID: &str = "guest";

/// The user-editable half of an account profile.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct ProfileDoc {
    /// Editable nickname; seeded from the Google name on first login.
    name: String,
    /// Avatar file name relative to the account scope, when a custom avatar
    /// has been uploaded.
    #[serde(skip_serializing_if = "Option::is_none")]
    avatar: Option<String>,
    created_at: i64,
    last_signed_in_at: i64,
}

/// Switches the store to the account's scope and loads (or, on first login,
/// creates) its editable profile using the Google identity as defaults.
/// Returns the effective profile for the UI.
pub fn activate_account(store: &Store, google: &GoogleProfile) -> CmdResult<GoogleProfile> {
    store.set_active_account(&google.id)?;
    let scope = store.scope_dir();
    let doc = match read_profile_doc(&scope) {
        Some(mut doc) => {
            doc.last_signed_in_at = now_ms();
            doc
        }
        None => ProfileDoc {
            name: google.name.clone(),
            avatar: None,
            created_at: now_ms(),
            last_signed_in_at: now_ms(),
        },
    };
    write_profile_doc(&scope, &doc)?;
    Ok(effective_from_doc(google, &doc, &scope))
}

/// Builds the effective profile for the currently active account, seeding the
/// editable document from the Google identity when it does not exist yet (e.g.
/// a session created before per-account profiles were introduced).
pub fn effective_profile(store: &Store, google: &GoogleProfile) -> CmdResult<GoogleProfile> {
    let scope = store.scope_dir();
    let doc = match read_profile_doc(&scope) {
        Some(doc) => doc,
        None => {
            let doc = ProfileDoc {
                name: google.name.clone(),
                avatar: None,
                created_at: now_ms(),
                last_signed_in_at: now_ms(),
            };
            write_profile_doc(&scope, &doc)?;
            doc
        }
    };
    Ok(effective_from_doc(google, &doc, &scope))
}

/// Activates the guest scope (signs out any Google account) and returns the
/// guest profile, creating its editable document on first use. The guest
/// identity is a local, beta/testing profile that never requires Google.
pub fn activate_guest(store: &Store) -> CmdResult<GoogleProfile> {
    store.clear_active_account()?;
    let guest = GoogleProfile {
        kind: "guest".to_string(),
        id: GUEST_ID.to_string(),
        name: "Guest".to_string(),
        email: None,
        picture: None,
        avatar: None,
        created_at: now_ms(),
        last_signed_in_at: now_ms(),
    };
    effective_profile(store, &guest)
}

/// Updates and persists the editable nickname for the active account.
pub fn update_name(store: &Store, google: &GoogleProfile, name: &str) -> CmdResult<GoogleProfile> {
    let name = name.trim().to_string();
    if name.is_empty() {
        return Err(AppError::new(
            AppErrorCode::InvalidArgument,
            "nickname cannot be empty",
        ));
    }
    if name.chars().count() > 40 {
        return Err(AppError::new(
            AppErrorCode::InvalidArgument,
            "nickname is too long",
        )
        .with_hint("Keep your nickname under 40 characters."));
    }
    let scope = store.scope_dir();
    let mut doc = read_profile_doc(&scope).unwrap_or_else(|| ProfileDoc {
        name: google.name.clone(),
        avatar: None,
        created_at: now_ms(),
        last_signed_in_at: now_ms(),
    });
    doc.name = name;
    write_profile_doc(&scope, &doc)?;
    Ok(effective_from_doc(google, &doc, &scope))
}

/// Copies a locally chosen image into the active account's scope as its
/// avatar, validates it, and persists the reference in the profile document.
pub fn update_avatar(
    store: &Store,
    google: &GoogleProfile,
    source: &str,
) -> CmdResult<GoogleProfile> {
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
        .filter(|e| AVATAR_EXTS.contains(&e.as_str()))
        .ok_or_else(|| {
            AppError::new(
                AppErrorCode::InvalidArgument,
                "unsupported image type",
            )
            .with_hint("Choose a PNG, JPG, GIF, or WebP image.")
        })?;
    let size = fs::metadata(&source).map_err(AppError::from)?.len();
    if size > AVATAR_MAX_BYTES {
        return Err(AppError::new(
            AppErrorCode::InvalidArgument,
            "image is too large",
        )
        .with_hint("Choose an image smaller than 8 MB."));
    }
    let bytes = fs::read(&source).map_err(AppError::from)?;
    if bytes.is_empty() {
        return Err(AppError::new(
            AppErrorCode::InvalidArgument,
            "the selected image is empty",
        ));
    }

    let scope = store.scope_dir();
    let rel_name = format!("avatar.{ext}");

    // Drop the previous avatar file when its name changed so an account never
    // accumulates stale images.
    if let Some(old_rel) = read_profile_doc(&scope)
        .and_then(|d| d.avatar)
        .filter(|old| *old != rel_name)
    {
        let _ = fs::remove_file(scope.join(old_rel));
    }

    write_private(&scope.join(&rel_name), &bytes)?;

    let mut doc = read_profile_doc(&scope).unwrap_or_else(|| ProfileDoc {
        name: google.name.clone(),
        avatar: None,
        created_at: now_ms(),
        last_signed_in_at: now_ms(),
    });
    doc.avatar = Some(rel_name);
    write_profile_doc(&scope, &doc)?;

    Ok(effective_from_doc(google, &doc, &scope))
}

/// Merges the raw identity (Google or guest) with the persisted editable
/// profile, exposing the avatar as an absolute path the UI can render directly.
fn effective_from_doc(google: &GoogleProfile, doc: &ProfileDoc, scope: &Path) -> GoogleProfile {
    GoogleProfile {
        kind: google.kind.clone(),
        id: google.id.clone(),
        name: doc.name.clone(),
        email: google.email.clone(),
        picture: google.picture.clone(),
        avatar: doc
            .avatar
            .as_ref()
            .map(|rel| scope.join(rel).to_string_lossy().into_owned()),
        created_at: doc.created_at,
        last_signed_in_at: doc.last_signed_in_at,
    }
}

fn profile_path(scope: &Path) -> PathBuf {
    scope.join("profile.json")
}

fn read_profile_doc(scope: &Path) -> Option<ProfileDoc> {
    let path = profile_path(scope);
    if !path.exists() {
        return None;
    }
    fs::read_to_string(&path)
        .ok()
        .and_then(|raw| serde_json::from_str::<ProfileDoc>(&raw).ok())
}

fn write_profile_doc(scope: &Path, doc: &ProfileDoc) -> CmdResult<()> {
    let json = serde_json::to_string_pretty(doc).map_err(AppError::from)?;
    write_private(&profile_path(scope), json.as_bytes())
}

/// Writes bytes to `path` via a temp file + rename (atomic), with user-only
/// permissions on Unix.
fn write_private(path: &Path, bytes: &[u8]) -> CmdResult<()> {
    let parent = path.parent().ok_or_else(|| {
        AppError::new(
            AppErrorCode::Database,
            "profile document has no parent directory",
        )
    })?;
    fs::create_dir_all(parent).map_err(AppError::from)?;
    let tmp = path.with_extension("tmp");
    fs::write(&tmp, bytes).map_err(AppError::from)?;
    #[cfg(unix)]
    {
        use std::os::unix::fs::PermissionsExt;
        let _ = fs::set_permissions(&tmp, fs::Permissions::from_mode(0o600));
    }
    fs::rename(&tmp, path).map_err(AppError::from)?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::storage::Store;
    use std::fs;

    fn temp_dir(tag: &str) -> PathBuf {
        let dir = std::env::temp_dir().join(format!(
            "cursorx-profile-{tag}-{}",
            uuid::Uuid::new_v4()
        ));
        let _ = fs::remove_dir_all(&dir);
        dir
    }

    fn google(id: &str) -> GoogleProfile {
        GoogleProfile {
            kind: "google".to_string(),
            id: id.to_string(),
            name: format!("Google {id}"),
            email: Some(format!("{id}@gmail.com")),
            picture: Some(format!("https://example.com/{id}.png")),
            avatar: None,
            created_at: 1,
            last_signed_in_at: 1,
        }
    }

    #[test]
    fn activate_account_seeds_and_loads_profile() {
        let store = Store::open(temp_dir("activate")).unwrap();
        let g = google("111");
        let effective = activate_account(&store, &g).unwrap();
        assert_eq!(effective.name, "Google 111");
        assert_eq!(store.active_account_id().as_deref(), Some("111"));

        let renamed = update_name(&store, &g, "Sneaky").unwrap();
        assert_eq!(renamed.name, "Sneaky");
        // Reloading (e.g. after a restart) preserves the editable nickname.
        let reloaded = effective_profile(&store, &g).unwrap();
        assert_eq!(reloaded.name, "Sneaky");
    }

    #[test]
    fn nickname_and_avatar_reject_bad_input() {
        let store = Store::open(temp_dir("bad")).unwrap();
        let g = google("444");
        activate_account(&store, &g).unwrap();
        assert!(update_name(&store, &g, "   ").is_err());
        assert!(update_name(&store, &g, &"x".repeat(100)).is_err());
        assert!(update_avatar(&store, &g, "/nonexistent/me.png").is_err());
    }

    #[test]
    fn avatar_upload_persists_and_keeps_google_fallback() {
        let store = Store::open(temp_dir("avatar")).unwrap();
        let g = google("222");
        activate_account(&store, &g).unwrap();

        let src = store.root().join("me.png");
        fs::write(&src, b"fake-image-bytes").unwrap();
        let updated = update_avatar(&store, &g, src.to_str().unwrap()).unwrap();
        let avatar = updated.avatar.expect("avatar set");
        assert!(avatar.ends_with("avatar.png"));
        assert!(Path::new(&avatar).exists());
        assert_eq!(updated.picture.as_deref(), Some("https://example.com/222.png"));

        // Reloading keeps the custom avatar.
        let reloaded = effective_profile(&store, &g).unwrap();
        assert_eq!(reloaded.avatar.as_deref(), Some(avatar.as_str()));
    }

    #[test]
    fn account_data_is_isolated_between_accounts() {
        let store = Store::open(temp_dir("isolate")).unwrap();
        let a = google("aaa");
        let b = google("bbb");
        activate_account(&store, &a).unwrap();
        update_name(&store, &a, "Alice").unwrap();

        // The second account sees its own fresh profile, never Alice's.
        store.set_active_account(&b.id).unwrap();
        let eb = effective_profile(&store, &b).unwrap();
        assert_eq!(eb.name, "Google bbb");
    }

    #[test]
    fn settings_are_scoped_per_account() {
        let store = Store::open(temp_dir("settings")).unwrap();
        let mut guest = store.settings();
        guest.theme_id = "guest-theme".to_string();
        store.set_settings(&guest).unwrap();

        let g1 = google("g1");
        activate_account(&store, &g1).unwrap();
        let mut s1 = store.settings();
        s1.theme_id = "acct-theme".to_string();
        store.set_settings(&s1).unwrap();

        // A second account gets the defaults, not the previous account's data.
        let g2 = google("g2");
        activate_account(&store, &g2).unwrap();
        assert_eq!(store.settings().theme_id, "midnight");

        // Switching back restores the first account's settings.
        store.set_active_account(&g1.id).unwrap();
        assert_eq!(store.settings().theme_id, "acct-theme");

        // Signing out restores the guest settings.
        store.clear_active_account().unwrap();
        assert_eq!(store.settings().theme_id, "guest-theme");
    }

    #[test]
    fn sign_out_returns_to_guest_scope() {
        let store = Store::open(temp_dir("signout")).unwrap();
        activate_account(&store, &google("333")).unwrap();
        assert!(store.active_account_id().is_some());
        store.clear_active_account().unwrap();
        assert!(store.active_account_id().is_none());
        assert_eq!(store.scope_dir(), store.root());
    }

    #[test]
    fn guest_profile_is_editable_and_isolated_from_google() {
        let store = Store::open(temp_dir("guest")).unwrap();
        let guest = activate_guest(&store).unwrap();
        assert_eq!(guest.id, GUEST_ID);
        assert_eq!(guest.kind, "guest");
        assert_eq!(store.active_account_id().as_deref(), None);

        // Guests can set a nickname that persists across activation.
        let renamed = update_name(&store, &guest, "Solo").unwrap();
        assert_eq!(renamed.name, "Solo");
        assert_eq!(renamed.kind, "guest");

        // A Google account signs in with its own profile, never the guest's.
        let g = google("g9");
        let effective = activate_account(&store, &g).unwrap();
        assert_eq!(effective.name, "Google g9");

        // Signing out returns to the guest scope with the guest's nickname.
        let back = activate_guest(&store).unwrap();
        assert_eq!(back.name, "Solo");
    }
}
