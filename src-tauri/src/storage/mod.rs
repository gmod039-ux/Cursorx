//! Storage layer.
//!
//! CursorX persists all user data as small, human-readable JSON documents
//! under the application data directory:
//!
//! ```text
//! <app_data>/
//!   packs.json          installed packs index
//!   packs/<id>/         per-pack cursor files
//!   presets.json        saved cursor presets
//!   settings.json       application settings
//!   backups/            scheme snapshots taken before every apply
//! ```
//!
//! Every document is written atomically (temp file + rename) so a crash can
//! never leave a half-written file behind.

pub mod backups;
pub mod packs;
pub mod store;

pub use store::Store;
