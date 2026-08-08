//! Google sign-in commands and account-scoped profile editing.

use std::sync::Arc;

use tauri::State;

use crate::auth::{self, AuthStore, GoogleProfile};
use crate::error::CmdResult;
use crate::profile;
use crate::storage::Store;

/// Starts the real Google OAuth (PKCE) flow in the system browser and returns
/// the signed-in profile once the user completes the consent screen.
///
/// The resulting session (tokens + profile) is persisted by the backend into
/// the app data directory — never into webview `localStorage`. The store is
/// then scoped to the authenticated account and its editable profile is loaded
/// (or created from the Google identity on first login).
#[tauri::command]
pub fn sign_in_with_google(store: State<'_, Arc<Store>>) -> CmdResult<GoogleProfile> {
    let auth_store = AuthStore::new(store.root());
    let session = auth::sign_in(|url| {
        tauri_plugin_opener::open_url(url, None::<&str>).map_err(|e| e.to_string())
    })?;
    auth_store.save(&session)?;
    profile::activate_account(&store, &session.into_profile())
}

/// Signs out by discarding the persisted session and returning the store to
/// the clean guest scope. No account data is removed from disk, but it is no
/// longer loaded, so nothing from the previous account leaks into the UI. The
/// guest profile is activated and returned.
#[tauri::command]
pub fn sign_out(store: State<'_, Arc<Store>>) -> CmdResult<GoogleProfile> {
    let auth_store = AuthStore::new(store.root());
    auth_store.clear()?;
    profile::activate_guest(&store)
}

/// Returns the current profile: the signed-in Google account when a usable
/// session exists, otherwise the local guest (signed-out) profile. The guest
/// profile is always present, so this command never returns `None`.
#[tauri::command]
pub fn get_current_profile(store: State<'_, Arc<Store>>) -> CmdResult<GoogleProfile> {
    current_identity(&store)
}

/// Persists a new nickname for the active profile — Google account or guest —
/// and returns the updated profile.
#[tauri::command]
pub fn update_profile_name(
    store: State<'_, Arc<Store>>,
    name: String,
) -> CmdResult<GoogleProfile> {
    let profile = current_identity(&store)?;
    profile::update_name(&store, &profile, &name)
}

/// Persists a locally chosen image as the active profile's avatar — Google
/// account or guest — and returns the updated profile.
#[tauri::command]
pub fn update_profile_avatar(
    store: State<'_, Arc<Store>>,
    path: String,
) -> CmdResult<GoogleProfile> {
    let profile = current_identity(&store)?;
    profile::update_avatar(&store, &profile, &path)
}

/// Resolves the active identity: the signed-in Google account (ensuring the
/// store is scoped to it) or the guest profile in the guest scope. Signing
/// out simply removes the OAuth session; the guest identity is always there.
fn current_identity(store: &Store) -> CmdResult<GoogleProfile> {
    let auth_store = AuthStore::new(store.root());
    if let Some(profile) = auth_store.load()? {
        if store.active_account_id().as_deref() != Some(profile.id.as_str()) {
            store.set_active_account(&profile.id)?;
        }
        return profile::effective_profile(store, &profile);
    }
    profile::activate_guest(store)
}
