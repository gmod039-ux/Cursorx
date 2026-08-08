//! Google sign-in: a real OAuth 2.0 Authorization Code + PKCE flow.
//!
//! Flow: the app opens the system browser to Google's consent screen, runs a
//! tiny loopback HTTP server that receives the authorization code, exchanges
//! it for tokens using PKCE, and persists the resulting session **only** in
//! the application data directory as a private file — never in webview
//! `localStorage`, never in the repository.
//!
//! CursorX uses a **public** OAuth client. The Client ID is embedded in the
//! app (it is not a secret — it ships in the binary by design), the loopback
//! redirect URI is registered in Google Cloud Console, and PKCE alone
//! protects the authorization code exchange. No Client Secret is ever
//! required, so production builds sign in without any environment variables:
//!
//! Resolution order for the Client ID (first non-empty wins):
//!  1. `CURSORX_GOOGLE_CLIENT_ID` environment variable (runtime override)
//!  2. `CURSORX_GOOGLE_CLIENT_ID` at build time (`option_env!`)
//!  3. the bundled default [`DEFAULT_GOOGLE_CLIENT_ID`]
//!
//! The loopback redirect URI is fixed so it can be registered in the Google
//! Cloud Console: `http://127.0.0.1:8484/oauth2/callback`.

use std::io::{BufRead, BufReader, Write};
use std::net::TcpListener;
use std::path::{Path, PathBuf};
use std::time::{Duration, Instant, SystemTime, UNIX_EPOCH};

use base64::Engine;
use base64::engine::general_purpose::URL_SAFE_NO_PAD;
use rand::RngCore;
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};

use crate::error::{AppError, AppErrorCode, CmdResult};

/// Fixed loopback port so the redirect URI is predictable and registrable.
pub const REDIRECT_PORT: u16 = 8484;
const REDIRECT_PATH: &str = "/oauth2/callback";
const AUTH_ENDPOINT: &str = "https://accounts.google.com/o/oauth2/v2/auth";
const TOKEN_ENDPOINT: &str = "https://oauth2.googleapis.com/token";
const USERINFO_ENDPOINT: &str = "https://openidconnect.googleapis.com/v1/userinfo";
const SCOPE: &str = "openid email profile";

/// Environment variable holding the Google OAuth Client ID (runtime override).
pub const CLIENT_ID_ENV: &str = "CURSORX_GOOGLE_CLIENT_ID";
/// Optional environment variable holding an OAuth Client Secret. Public
/// clients never need it — it is only used when a confidential build is
/// configured.
pub const CLIENT_SECRET_ENV: &str = "CURSORX_GOOGLE_CLIENT_SECRET";

/// Bundled production OAuth Client ID.
///
/// This is a **public** client id: it is not a secret, it is embedded in the
/// app so production Windows/macOS builds work without setting any environment
/// variables. It must be registered in Google Cloud Console as a public
/// (Desktop-app) client with the loopback redirect URI
/// `http://127.0.0.1:8484/oauth2/callback`.
///
/// Replace this value with your own production client id when you publish the
/// app. Builds can also inject one at compile time by setting
/// `CURSORX_GOOGLE_CLIENT_ID` in the build environment, or at runtime via the
/// same environment variable — the bundled value is the final fallback so a
/// plain `tauri build` always has a usable client id.
pub const DEFAULT_GOOGLE_CLIENT_ID: &str =
    "76424584983-kko6h1no7dfrtbgnpd33glo5f2l8dn67.apps.googleusercontent.com";

const REDIRECT_TIMEOUT: Duration = Duration::from_secs(180);

/// The public identity of a signed-in account, safe to send to the UI.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct GoogleProfile {
    /// `"google"` for OAuth accounts, `"guest"` for local beta profiles.
    #[serde(default = "default_profile_kind")]
    pub kind: String,
    /// Google account id (`sub`) for Google profiles; `"guest"` otherwise.
    pub id: String,
    /// effective display name (editable nickname, seeded on first use)
    pub name: String,
    /// Google account email, present for Google profiles only.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub email: Option<String>,
    /// Google avatar URL, the fallback when no custom avatar is set.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub picture: Option<String>,
    /// absolute path to the user's persisted custom avatar, when uploaded
    #[serde(skip_serializing_if = "Option::is_none")]
    pub avatar: Option<String>,
    /// epoch ms when the profile was first created
    pub created_at: i64,
    /// epoch ms of the most recent sign-in / profile activation
    pub last_signed_in_at: i64,
}

fn default_profile_kind() -> String {
    "google".to_string()
}

/// A persisted OAuth session. Never serialized to the frontend in full.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct Session {
    profile: GoogleProfile,
    access_token: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    refresh_token: Option<String>,
    /// Epoch milliseconds at which `access_token` expires.
    expires_at: i64,
}

/// Wire shape of Google's `userinfo` endpoint.
#[derive(Debug, Deserialize)]
struct UserInfo {
    sub: String,
    #[serde(default)]
    name: Option<String>,
    #[serde(default)]
    email: Option<String>,
    #[serde(default)]
    picture: Option<String>,
}

/// Wire shape of the token endpoint response.
#[derive(Debug, Deserialize)]
struct TokenResponse {
    access_token: Option<String>,
    refresh_token: Option<String>,
    expires_in: Option<u64>,
    #[serde(default)]
    error: Option<String>,
    #[serde(default)]
    error_description: Option<String>,
}

/// A usable token pair extracted from a token endpoint response.
#[derive(Debug, Clone)]
struct Token {
    access_token: String,
    refresh_token: Option<String>,
    expires_in: Option<u64>,
}

impl TokenResponse {
    /// Validates the wire response, surfacing Google's error payload clearly.
    fn into_token(self) -> CmdResult<Token> {
        if let Some(err) = self.error {
            return Err(AppError::new(
                AppErrorCode::PermissionDenied,
                "Google rejected the sign-in request.",
            )
            .with_detail(self.error_description.unwrap_or(err)));
        }
        let access_token = self.access_token.ok_or_else(|| {
            AppError::new(AppErrorCode::PermissionDenied, "Google returned no access token.")
        })?;
        Ok(Token {
            access_token,
            refresh_token: self.refresh_token,
            expires_in: self.expires_in,
        })
    }
}

/// Handles reading/writing the session document under the app data dir.
#[derive(Debug, Clone)]
pub struct AuthStore {
    session_path: PathBuf,
}

impl AuthStore {
    pub fn new(data_dir: &Path) -> Self {
        Self {
            session_path: data_dir.join("auth").join("session.json"),
        }
    }

    /// Loads the persisted session, transparently refreshing the access token
    /// when it expired. A missing, corrupt, or non-refreshable session maps to
    /// `Ok(None)` (the user is simply signed out) rather than an error.
    pub fn load(&self) -> CmdResult<Option<GoogleProfile>> {
        if !self.session_path.exists() {
            return Ok(None);
        }
        let raw = std::fs::read_to_string(&self.session_path).map_err(|e| {
            AppError::new(
                AppErrorCode::Database,
                "failed to read the sign-in session",
            )
            .with_detail(e.to_string())
        })?;
        let session: Session = match serde_json::from_str(&raw) {
            Ok(s) => s,
            Err(_) => {
                // A corrupt session should never block the app from booting;
                // treat it as signed out.
                let _ = self.clear();
                return Ok(None);
            }
        };
        let session = self.maybe_refresh(session)?;
        Ok(session.map(|s| s.profile))
    }

    /// Persists a freshly signed-in session. The file is written with
    /// user-only permissions where the OS supports it.
    pub fn save(&self, session: &Session) -> CmdResult<()> {
        let dir = self
            .session_path
            .parent()
            .expect("session path always has a parent");
        std::fs::create_dir_all(dir).map_err(AppError::from)?;
        let json = serde_json::to_string_pretty(session).map_err(AppError::from)?;
        write_private(&self.session_path, json.as_bytes())
    }

    /// Removes the persisted session (sign out).
    pub fn clear(&self) -> CmdResult<()> {
        match std::fs::remove_file(&self.session_path) {
            Ok(()) => Ok(()),
            Err(e) if e.kind() == std::io::ErrorKind::NotFound => Ok(()),
            Err(e) => Err(AppError::new(
                AppErrorCode::Io,
                "failed to clear the sign-in session",
            )
            .with_detail(e.to_string())),
        }
    }

    /// Refreshes an expired access token when a refresh token is available.
    fn maybe_refresh(&self, session: Session) -> CmdResult<Option<Session>> {
        if session.expires_at > now_ms() {
            return Ok(Some(session));
        }
        let Some(client_id) = client_id() else {
            return Ok(None);
        };
        let client_secret = client_secret();
        match refresh_access_token(&session, &client_id, client_secret.as_deref()) {
            Ok(updated) => {
                let _ = self.save(&updated);
                Ok(Some(updated))
            }
            Err(_) => {
                // Token unusable — drop the session so the next sign-in starts
                // cleanly instead of surfacing a confusing network error.
                let _ = self.clear();
                Ok(None)
            }
        }
    }
}

/// Runs the full Google sign-in flow and returns a fresh, unpersisted session.
///
/// `open_browser` is called with the consent URL; the caller decides how to
/// open it (e.g. via the system browser). The function blocks until the user
/// completes the consent screen or the redirect times out.
pub fn sign_in(open_browser: impl FnOnce(&str) -> Result<(), String>) -> CmdResult<Session> {
    let client_id = required_client_id()?;
    let client_secret = client_secret();

    // The listener must be bound before the consent URL is opened so the
    // redirect can never race the browser.
    let redirect_uri = format!("http://127.0.0.1:{REDIRECT_PORT}{REDIRECT_PATH}");
    let listener = TcpListener::bind(("127.0.0.1", REDIRECT_PORT)).map_err(|e| {
        AppError::new(
            AppErrorCode::Io,
            format!("could not start the Google sign-in callback server on port {REDIRECT_PORT}"),
        )
        .with_detail(e.to_string())
        .with_hint("Close any other app using this port, then try again.")
    })?;

    let (verifier, challenge) = pkce_pair();
    let auth_url = build_auth_url(&client_id, &redirect_uri, &challenge);

    open_browser(&auth_url).map_err(|e| {
        AppError::new(AppErrorCode::Io, "failed to open the browser for Google sign-in")
            .with_detail(e)
    })?;

    let code = wait_for_code(&listener)?;
    let token = exchange_code(&code, &verifier, &redirect_uri, &client_id, client_secret.as_deref())?;
    let user = fetch_profile(&token.access_token)?;

    let name = display_name(&user);
    let email = user.email;
    let picture = user.picture;

    Ok(Session {
        profile: GoogleProfile {
            kind: "google".to_string(),
            id: user.sub,
            name,
            email,
            picture,
            avatar: None,
            created_at: now_ms(),
            last_signed_in_at: now_ms(),
        },
        access_token: token.access_token,
        refresh_token: token.refresh_token,
        expires_at: now_ms() + (token.expires_in.unwrap_or(3600) as i64) * 1000,
    })
}

/// Consumes the session, returning the public profile.
impl Session {
    pub fn into_profile(self) -> GoogleProfile {
        self.profile
    }
}

/// Resolves the Google OAuth Client ID: a runtime environment variable, then a
/// build-time environment variable, then the bundled production default. A
/// public client id is never a secret, so it ships inside the binary — no
/// environment setup is required for production builds.
fn client_id() -> Option<String> {
    std::env::var(CLIENT_ID_ENV)
        .ok()
        .filter(|s| !s.trim().is_empty())
        .or_else(|| {
            option_env!("CURSORX_GOOGLE_CLIENT_ID")
                .filter(|s| !s.trim().is_empty())
                .map(str::to_string)
        })
        .or_else(|| Some(DEFAULT_GOOGLE_CLIENT_ID.to_string()))
}

/// Reads an optional OAuth Client Secret from the environment. Public clients
/// (PKCE) never require one; this is only consumed when a confidential client
/// is configured via `CURSORX_GOOGLE_CLIENT_SECRET`.
fn client_secret() -> Option<String> {
    std::env::var(CLIENT_SECRET_ENV)
        .ok()
        .filter(|s| !s.trim().is_empty())
}

/// Returns the OAuth Client ID, failing with a clear configuration error only
/// when no client id is available at all. In practice the bundled default
/// always resolves, so production builds never hit this path.
fn required_client_id() -> CmdResult<String> {
    client_id().ok_or_else(|| {
        AppError::new(
            AppErrorCode::InvalidArgument,
            "Google sign-in is not configured.",
        )
        .with_detail(format!(
            "Set the {CLIENT_ID_ENV} environment variable to your Google OAuth Client ID."
        ))
        .with_hint("Create an OAuth Client ID in Google Cloud Console and register the redirect URI http://127.0.0.1:8484/oauth2/callback.")
    })
}

/// Generates a PKCE code-verifier / S256 code-challenge pair.
fn pkce_pair() -> (String, String) {
    let mut bytes = [0u8; 48];
    rand::rng().fill_bytes(&mut bytes);
    let verifier = URL_SAFE_NO_PAD.encode(bytes);
    let digest = Sha256::digest(verifier.as_bytes());
    let challenge = URL_SAFE_NO_PAD.encode(digest);
    (verifier, challenge)
}

/// Builds the Google consent URL with PKCE parameters.
fn build_auth_url(client_id: &str, redirect_uri: &str, challenge: &str) -> String {
    let params = [
        ("client_id", client_id),
        ("redirect_uri", redirect_uri),
        ("response_type", "code"),
        ("scope", SCOPE),
        ("access_type", "offline"),
        ("prompt", "select_account"),
        ("code_challenge", challenge),
        ("code_challenge_method", "S256"),
    ];
    format!("{AUTH_ENDPOINT}?{}", encode_query(&params))
}

/// Waits for the OAuth redirect on the loopback listener and returns the
/// authorization code (or a typed error for `error=` / timeouts).
fn wait_for_code(listener: &TcpListener) -> CmdResult<String> {
    listener
        .set_nonblocking(true)
        .map_err(|e| AppError::new(AppErrorCode::Io, "failed to configure the callback server").with_detail(e.to_string()))?;
    let deadline = Instant::now() + REDIRECT_TIMEOUT;
    loop {
        match listener.accept() {
            Ok((stream, _addr)) => {
                if let Ok(code) = handle_redirect(stream) {
                    return Ok(code);
                }
                // A connection without a code (e.g. a stray favicon request)
                // is answered and ignored; keep waiting for the real redirect.
            }
            Err(e) if e.kind() == std::io::ErrorKind::WouldBlock => {
                if Instant::now() > deadline {
                    return Err(AppError::new(
                        AppErrorCode::Io,
                        "Google sign-in timed out.",
                    )
                    .with_hint("Keep the browser window open and complete the consent screen within 3 minutes."));
                }
                std::thread::sleep(Duration::from_millis(40));
            }
            Err(e) => {
                return Err(AppError::new(
                    AppErrorCode::Io,
                    "the Google sign-in callback server failed",
                )
                .with_detail(e.to_string()))
            }
        }
    }
}

/// Reads one HTTP request, extracts the authorization code, and answers with a
/// small "close this window" page. Returns `Err` for requests without a code.
fn handle_redirect(stream: std::net::TcpStream) -> CmdResult<String> {
    let mut reader = BufReader::new(stream.try_clone().map_err(AppError::from)?);
    let mut request_line = String::new();
    // Only the request line + headers matter; the body is irrelevant here.
    let _ = reader.read_line(&mut request_line);
    for _ in 0..32 {
        let mut line = String::new();
        if reader.read_line(&mut line).unwrap_or(0) == 0 || line == "\r\n" {
            break;
        }
    }

    let respond = |status: &str, body: &str| -> () {
        let mut sink = stream.try_clone().ok();
        if let Some(sink) = sink.as_mut() {
            let _ = write!(sink, "HTTP/1.1 {status}\r\nContent-Type: text/html; charset=utf-8\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{body}", body.len());
            let _ = sink.flush();
        }
    };

    let path = request_line.split_whitespace().nth(1).unwrap_or("/");
    let query = path.split_once('?').map(|(_, q)| q).unwrap_or("");
    let params = parse_query(query);

    if let Some(err) = params.get("error") {
        let desc = params
            .get("error_description")
            .cloned()
            .unwrap_or_else(|| "the user cancelled the sign-in".to_string());
        respond("400 Bad Request", &cancelled_page());
        return Err(AppError::new(
            AppErrorCode::PermissionDenied,
            format!("Google sign-in was not completed: {err}"),
        )
        .with_detail(desc));
    }

    match params.get("code") {
        Some(code) if !code.is_empty() => {
            respond("200 OK", &success_page());
            Ok(code.clone())
        }
        _ => {
            respond("400 Bad Request", &cancelled_page());
            Err(AppError::new(
                AppErrorCode::Io,
                "Google sign-in returned no authorization code.",
            ))
        }
    }
}

/// Exchanges the authorization code for tokens using PKCE. `client_secret` is
/// optional: public clients (the production configuration) omit it and rely on
/// PKCE alone; confidential builds may provide it.
fn exchange_code(
    code: &str,
    verifier: &str,
    redirect_uri: &str,
    client_id: &str,
    client_secret: Option<&str>,
) -> CmdResult<Token> {
    let mut form: Vec<(&str, &str)> = vec![
        ("grant_type", "authorization_code"),
        ("code", code),
        ("redirect_uri", redirect_uri),
        ("client_id", client_id),
        ("code_verifier", verifier),
    ];
    if let Some(secret) = client_secret {
        form.push(("client_secret", secret));
    }
    let body = encode_query(&form);
    let (status, text) = post_form(TOKEN_ENDPOINT, &body)?;
    if !(200..300).contains(&status) {
        return Err(google_http_error(
            status,
            &text,
            "Google rejected the authorization code.",
        ));
    }
    let token: TokenResponse = serde_json::from_str(&text).map_err(AppError::from)?;
    token.into_token()
}

/// Refreshes an expired access token via the refresh token grant. `client_secret`
/// is optional for public clients, mirroring [`exchange_code`].
fn refresh_access_token(
    session: &Session,
    client_id: &str,
    client_secret: Option<&str>,
) -> CmdResult<Session> {
    let refresh_token = session.refresh_token.as_ref().ok_or_else(|| {
        AppError::new(
            AppErrorCode::PermissionDenied,
            "the saved session has no refresh token; sign in again",
        )
    })?;
    let mut form: Vec<(&str, &str)> = vec![
        ("grant_type", "refresh_token"),
        ("refresh_token", refresh_token),
        ("client_id", client_id),
    ];
    if let Some(secret) = client_secret {
        form.push(("client_secret", secret));
    }
    let body = encode_query(&form);
    let (status, text) = post_form(TOKEN_ENDPOINT, &body)?;
    if !(200..300).contains(&status) {
        return Err(google_http_error(
            status,
            &text,
            "Google rejected the refresh token.",
        ));
    }
    let token: TokenResponse = serde_json::from_str(&text).map_err(AppError::from)?;
    let token = token.into_token()?;
    Ok(Session {
        profile: session.profile.clone(),
        access_token: token.access_token,
        refresh_token: token.refresh_token.or_else(|| session.refresh_token.clone()),
        expires_at: now_ms() + (token.expires_in.unwrap_or(3600) as i64) * 1000,
    })
}

/// Fetches the signed-in account's profile from Google's userinfo endpoint.
fn fetch_profile(access_token: &str) -> CmdResult<UserInfo> {
    let auth_header = format!("Authorization: Bearer {access_token}");
    let (status, text) = http_get(USERINFO_ENDPOINT, &[&auth_header])?;
    if !(200..300).contains(&status) {
        return Err(google_http_error(
            status,
            &text,
            "Google could not return your profile.",
        ));
    }
    let user: UserInfo = serde_json::from_str(&text).map_err(AppError::from)?;
    if user.sub.is_empty() {
        return Err(AppError::new(
            AppErrorCode::PermissionDenied,
            "Google returned no account identifier.",
        ));
    }
    Ok(user)
}

fn display_name(user: &UserInfo) -> String {
    user.name
        .clone()
        .filter(|n| !n.trim().is_empty())
        .or_else(|| {
            user.email.as_ref().and_then(|e| {
                e.split('@')
                    .next()
                    .map(|s| s.to_string())
                    .filter(|s| !s.is_empty())
            })
        })
        .unwrap_or_else(|| "Google Account".to_string())
}

// ---------------------------------------------------------------------------
// Small URL/HTTP helpers
// ---------------------------------------------------------------------------

/// Percent-encodes a query parameter.
fn urlencode(input: &str) -> String {
    let mut out = String::with_capacity(input.len());
    for b in input.bytes() {
        match b {
            b'A'..=b'Z' | b'a'..=b'z' | b'0'..=b'9' | b'-' | b'_' | b'.' | b'~' => {
                out.push(b as char)
            }
            _ => out.push_str(&format!("%{b:02X}")),
        }
    }
    out
}

/// Encodes a list of key/value pairs as an `application/x-www-form-urlencoded`
/// query string.
fn encode_query(params: &[(&str, &str)]) -> String {
    params
        .iter()
        .map(|(k, v)| format!("{}={}", urlencode(k), urlencode(v)))
        .collect::<Vec<_>>()
        .join("&")
}

/// Parses a query string into decoded key/value pairs.
fn parse_query(query: &str) -> std::collections::HashMap<String, String> {
    let mut out = std::collections::HashMap::new();
    for pair in query.split('&') {
        let Some((k, v)) = pair.split_once('=') else { continue };
        if !k.is_empty() {
            out.insert(percent_decode(k), percent_decode(v));
        }
    }
    out
}

/// Decodes `%XX` sequences in a URL component.
fn percent_decode(input: &str) -> String {
    let bytes = input.as_bytes();
    let mut out = Vec::with_capacity(bytes.len());
    let mut i = 0;
    while i < bytes.len() {
        if bytes[i] == b'%' && i + 2 < bytes.len() {
            if let Ok(byte) = u8::from_str_radix(&input[i + 1..i + 3], 16) {
                out.push(byte);
                i += 3;
                continue;
            }
        }
        out.push(bytes[i]);
        i += 1;
    }
    String::from_utf8_lossy(&out).into_owned()
}

/// Writes bytes to `path` via a temp file + rename (atomic), with user-only
/// permissions on Unix.
fn write_private(path: &Path, bytes: &[u8]) -> CmdResult<()> {
    let tmp = path.with_extension("json.tmp");
    std::fs::write(&tmp, bytes).map_err(AppError::from)?;
    #[cfg(unix)]
    {
        use std::os::unix::fs::PermissionsExt;
        let _ = std::fs::set_permissions(&tmp, std::fs::Permissions::from_mode(0o600));
    }
    std::fs::rename(&tmp, path).map_err(AppError::from)?;
    Ok(())
}

/// Runs a `curl` request and returns `(http_status, body)`.
///
/// `curl` is present on every supported OS (bundled with Windows 10 and
/// macOS), so this keeps the dependency tree small and cross-compiles
/// cleanly. Arguments are passed via `Command::arg` — never through a shell —
/// so user-controlled values cannot be injected.
fn curl_status_body(args: &[&str]) -> CmdResult<(u16, String)> {
    const STATUS_MARKER: &str = "\n__CURSORX_HTTP_STATUS__";
    let output = std::process::Command::new("curl")
        .arg("-sS")
        .args(["--max-time", "30"])
        .args(args)
        .args(["-w", &format!("{STATUS_MARKER}%{{http_code}}")])
        .output()
        .map_err(|e| {
            AppError::new(
                AppErrorCode::Io,
                "could not reach Google (failed to start curl)",
            )
            .with_detail(e.to_string())
            .with_hint("Make sure curl is available on your system, then try again.")
        })?;
    if !output.status.success() {
        let stderr = String::from_utf8_lossy(&output.stderr);
        let stderr = stderr.chars().take(300).collect::<String>();
        return Err(AppError::new(
            AppErrorCode::Io,
            "could not reach Google.",
        )
        .with_detail(stderr)
        .with_hint("Check your internet connection, then try again."));
    }
    let raw = String::from_utf8_lossy(&output.stdout).into_owned();
    match raw.rsplit_once(STATUS_MARKER) {
        Some((body, code)) => {
            let code: u16 = code.trim().parse().unwrap_or(0);
            Ok((code, body.to_string()))
        }
        None => Ok((0, raw)),
    }
}

/// POSTs an `application/x-www-form-urlencoded` body to `url`.
fn post_form(url: &str, body: &str) -> CmdResult<(u16, String)> {
    curl_status_body(&[
        "-X",
        "POST",
        url,
        "-H",
        "Content-Type: application/x-www-form-urlencoded",
        "--data",
        body,
    ])
}

/// GETs `url` with the given extra headers (`"Name: value"` strings).
fn http_get(url: &str, headers: &[&str]) -> CmdResult<(u16, String)> {
    let mut args = Vec::with_capacity(headers.len() * 2 + 1);
    for h in headers {
        args.push("-H");
        args.push(h);
    }
    args.push(url);
    curl_status_body(&args)
}

/// Builds an error from a non-2xx Google response, preferring the JSON
/// `error_description` / `error` fields when present.
fn google_http_error(status: u16, body: &str, fallback: &str) -> AppError {
    let detail = serde_json::from_str::<serde_json::Value>(body)
        .ok()
        .and_then(|v| {
            v.get("error_description")
                .or_else(|| v.get("error"))
                .and_then(serde_json::Value::as_str)
                .map(|s| s.to_string())
        })
        .unwrap_or_else(|| {
            let trimmed = body.trim();
            if trimmed.is_empty() {
                status.to_string()
            } else {
                trimmed.chars().take(300).collect()
            }
        });
    AppError::new(AppErrorCode::PermissionDenied, fallback)
        .with_detail(format!("HTTP {status}: {detail}"))
        .with_hint("Check your internet connection and that the Google OAuth client is configured.")
}

fn now_ms() -> i64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis() as i64)
        .unwrap_or(0)
}

fn success_page() -> String {
    PAGE_TEMPLATE.replace("{{TITLE}}", "Signed in").replace(
        "{{BODY}}",
        "You can close this window and return to CursorX.",
    )
}

fn cancelled_page() -> String {
    PAGE_TEMPLATE.replace("{{TITLE}}", "Sign-in cancelled").replace(
        "{{BODY}}",
        "You can close this window and return to CursorX.",
    )
}

const PAGE_TEMPLATE: &str = r#"<!doctype html>
<html><head><meta charset="utf-8"><title>{{TITLE}}</title>
<style>
  body{font-family:system-ui,-apple-system,sans-serif;display:grid;place-items:center;min-height:100vh;margin:0;background:#0f1117;color:#f4f5f8}
  .card{text-align:center;padding:32px;border:1px solid rgba(255,255,255,.1);border-radius:16px;background:#171923}
  h1{font-size:20px;margin:0 0 8px}p{font-size:14px;color:#a6a9b6;margin:0}
</style></head><body><div class="card"><h1>{{TITLE}}</h1><p>{{BODY}}</p></div></body></html>"#;

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn query_round_trip() {
        let encoded = encode_query(&[("a", "1 2"), ("b", "x&y")]);
        assert_eq!(encoded, "a=1%202&b=x%26y");
        let parsed = parse_query(&encoded);
        assert_eq!(parsed.get("a").map(String::as_str), Some("1 2"));
        assert_eq!(parsed.get("b").map(String::as_str), Some("x&y"));
    }

    #[test]
    fn percent_decode_handles_encoded_bytes() {
        assert_eq!(percent_decode("hello%20world"), "hello world");
        assert_eq!(percent_decode("a%2Bb"), "a+b");
        assert_eq!(percent_decode("plain"), "plain");
    }

    #[test]
    fn pkce_pair_produces_url_safe_values() {
        let (verifier, challenge) = pkce_pair();
        assert!(!verifier.is_empty());
        assert!(!challenge.is_empty());
        assert!(verifier.bytes().all(|b| b.is_ascii_alphanumeric() || b == b'-' || b == b'_'));
    }
}
