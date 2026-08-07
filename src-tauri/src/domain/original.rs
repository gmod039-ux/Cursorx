//! "CursorX Originals" — metadata for the built-in premium cursor collection.
//!
//! Original packs are generated client-side (SVG art rasterized to `.cur`
//! files) and installed through the same pipeline as imported packs. The
//! metadata below is persisted on the pack so the UI can render rarity,
//! category, and matching artwork, and it is deliberately small and
//! forward-compatible so a future marketplace can attach the same shape to
//! remote packs.

use serde::{Deserialize, Serialize};

/// Rarity tier shown on cursor cards, game-cosmetic style.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum Rarity {
    Common,
    Rare,
    Epic,
    Legendary,
}

impl Rarity {
    /// Display label used by the frontend.
    #[allow(dead_code)]
    pub const fn label(self) -> &'static str {
        match self {
            Rarity::Common => "Common",
            Rarity::Rare => "Rare",
            Rarity::Epic => "Epic",
            Rarity::Legendary => "Legendary",
        }
    }
}

/// Provenance metadata for a pack that ships with the "CursorX Originals"
/// collection, persisted on the pack so the UI can render rarity, category,
/// and matching artwork.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PackOrigin {
    /// Stable slug identifying the catalog entry, e.g. `originals-cyber-neon`.
    pub slug: String,
    /// Collection name, currently always "CursorX Originals".
    pub collection: String,
    /// Category id, e.g. `sports` or `cyberpunk`.
    pub category: String,
    /// Rarity tier.
    pub rarity: Rarity,
    /// Artwork key used by the frontend to render the pack preview.
    pub art: String,
}

/// Metadata the frontend sends alongside generated cursor files when
/// installing an original pack. Mirrors `OriginalPackMeta` in the catalog.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct OriginalMeta {
    pub slug: String,
    pub name: String,
    pub version: String,
    pub description: String,
    pub category: String,
    pub rarity: Rarity,
    pub art: String,
}
