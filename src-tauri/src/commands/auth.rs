//! Google sign-in commands and account-scoped profile editing.

use std::sync::Arc;

use tauri::State;

use crate::auth::{self, AuthStore, GoogleProfile};
use crate::error::{AppError, AppErrorCode, CmdResult};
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
/// longer loaded, so nothing from the previous account leaks into the UI.
#[tauri::command]
pub fn sign_out(store: State<'_, Arc<Store>>) -> CmdResult<()> {
    let auth_store = AuthStore::new(store.root());
    auth_store.clear()?;
    store.clear_active_account()
}

/// Restores the persisted session after an app restart, refreshing the access
/// token when it expired, and loads that account's editable profile. Returns
/// `None` when no (usable) session exists.
#[tauri::command]
pub fn get_session(store: State<'_, Arc<Store>>) -> CmdResult<Option<GoogleProfile>> {
    let auth_store = AuthStore::new(store.root());
    let Some(profile) = auth_store.load()? else {
        return Ok(None);
    };
    // Self-heal: make sure the store is scoped to this account even if the
    // process was started before the scope was switched.
    if store.active_account_id().as_deref() != Some(profile.id.as_str()) {
        store.set_active_account(&profile.id)?;
    }
    profile::effective_profile(&store, &profile).map(Some)
}

/// Persists a new nickname for the active account and returns the updated
/// profile.
#[tauri::command]
pub fn update_profile_name(
    store: State<'_, Arc<Store>>,
    name: String,
) -> CmdResult<GoogleProfile> {
    let profile = require_active_account(&store)?;
    profile::update_name(&store, &profile, &name)
}

/// Persists a locally chosen image as the active account's avatar and returns
/// the updated profile.
#[tauri::command]
pub fn update_profile_avatar(
    store: State<'_, Arc<Store>>,
    path: String,
) -> CmdResult<GoogleProfile> {
    let profile = require_active_account(&store)?;
    profile::update_avatar(&store, &profile, &path)
}

/// Loads the persisted session and ensures the store is scoped to that
/// account, failing with a clear "not signed in" error when there is none.
fn require_active_account(store: &Store) -> CmdResult<GoogleProfile> {
    let auth_store = AuthStore::new(store.root());
    let profile = auth_store.load()?.ok_or_else(|| {
        AppError::new(
            AppErrorCode::PermissionDenied,
            "You are not signed in.",
        )
        .with_hint("Sign in with your Google account to edit your profile.")
    })?;
    if store.active_account_id().as_deref() != Some(profile.id.as_str()) {
        store.set_active_account(&profile.id)?;
    }
    Ok(profile)
}
