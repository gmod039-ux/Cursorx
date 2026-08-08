use serde::Serialize;

/// Unified application error surfaced to the frontend as `BridgeError`.
///
/// Every backend command returns `Result<T, AppError>`. The serialized
/// shape is mirrored by `BridgeError` in `src/lib/types.ts`.
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AppError {
    pub code: AppErrorCode,
    pub message: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub detail: Option<String>,
    /// Plain-language fix a normal user can act on, surfaced as a hint.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub hint: Option<String>,
}

impl AppError {
    pub fn new(code: AppErrorCode, message: impl Into<String>) -> Self {
        Self {
            code,
            message: message.into(),
            detail: None,
            hint: None,
        }
    }

    pub fn with_detail(mut self, detail: impl Into<String>) -> Self {
        self.detail = Some(detail.into());
        self
    }

    /// Attaches a detail only when one is present (e.g. a non-zero Win32 error
    /// code), so callers never surface a misleading "error 0".
    #[allow(dead_code)] // used only by the Windows platform provider
    pub fn with_opt_detail(mut self, detail: Option<String>) -> Self {
        self.detail = detail;
        self
    }

    pub fn with_hint(mut self, hint: impl Into<String>) -> Self {
        self.hint = Some(hint.into());
        self
    }
}

/// Machine-readable error codes used by the UI to branch behaviour.
///
/// This is part of the stable wire contract shared with the frontend. Some
/// variants (`InvalidCursorFile`, `ApplyFailed`, `PermissionDenied`) are only
/// ever constructed by specific platform providers, so the analyzer is told
/// not to flag them when compiling on another platform.
#[derive(Debug, Clone, serde::Serialize)]
#[serde(rename_all = "snake_case")]
#[allow(dead_code)]
pub enum AppErrorCode {
    UnsupportedPlatform,
    InvalidCursorFile,
    Io,
    ImportFailed,
    ApplyFailed,
    BackupFailed,
    Database,
    NotFound,
    InvalidArgument,
    PermissionDenied,
}

impl std::fmt::Display for AppErrorCode {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        write!(f, "{:?}", self)
    }
}

pub type CmdResult<T> = Result<T, AppError>;

impl From<std::io::Error> for AppError {
    fn from(err: std::io::Error) -> Self {
        Self::new(AppErrorCode::Io, err.to_string()).with_detail(err.kind().to_string())
    }
}

impl From<serde_json::Error> for AppError {
    fn from(err: serde_json::Error) -> Self {
        Self::new(
            AppErrorCode::Database,
            "failed to (de)serialize stored data",
        )
        .with_detail(err.to_string())
    }
}

impl From<zip::result::ZipError> for AppError {
    fn from(err: zip::result::ZipError) -> Self {
        Self::new(AppErrorCode::ImportFailed, "failed to read the ZIP archive")
            .with_detail(err.to_string())
    }
}

/// Builds a `NotFound` error for a missing stored entity.
pub fn not_found_err(message: impl Into<String>) -> AppError {
    AppError::new(AppErrorCode::NotFound, message)
}
