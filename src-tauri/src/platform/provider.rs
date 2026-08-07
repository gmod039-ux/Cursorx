use crate::domain::cursor::{CursorScheme, PlatformCapabilities};
use crate::error::CmdResult;
use std::path::Path;

/// The set of operations a cursor platform must implement.
///
/// Every platform (Windows, macOS, and future Linux) provides a concrete
/// implementation behind this single interface. Command handlers depend
/// exclusively on this trait and are therefore platform-agnostic. Any
/// operation that is not applicable on a platform should be traversed by
/// returning the `UnsupportedPlatform` [`AppError`]; it must not be left
/// unimplemented (i.e. panicking) or faked.
///
/// Implementations must be cheap to construct cheaply (the concrete
/// instances are kept behind a `static` `&dyn`). If future providers need
/// state, prefer internal `RefCell`-free interior statics keyed by handles
/// rather than storing mutable state on the provider itself.
pub trait CursorProvider: Send + Sync {
    /// Static capabilities for the current platform.
    fn capabilities(&self) -> PlatformCapabilities;

    /// Reads the currently active system cursor scheme as an exhaustive
    /// list of slot→file entries. On platforms that do not expose a
    /// readable global scheme, returns the typed `UnsupportedPlatform` error
    /// (the in-app scheme remains the single source of truth instead).
    fn read_current_scheme(&self) -> CmdResult<CursorScheme>;

    /// Applies a cursor scheme to the system, replacing the active cursors.
    ///
    /// Implementations are responsible for the platform-specific write path
    /// and any system notification that makes the change take effect.
    fn apply_scheme(&self, scheme: &CursorScheme) -> CmdResult<()>;

    /// Applies a single cursor slot.
    ///
    /// This is the low-level primitive used by live preview prior to a full
    /// `apply_scheme` commit. On platforms without a global cursor this must
    /// be unsupported. Not currently wired to a command; kept as the
    /// documented primitive for the upcoming single-slot live-preview flow.
    #[allow(dead_code)]
    fn apply_slot(&self, slot: &str, file: &Path) -> CmdResult<()>;

    /// Restores the platform's built-in default cursors, discarding any
    /// customised scheme.
    fn restore_defaults(&self) -> CmdResult<()>;
}
