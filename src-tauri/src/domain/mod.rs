pub mod backup;
pub mod cursor;
pub mod original;
pub mod pack;
pub mod preset;
pub mod progression;
pub mod settings;

/// Current Unix time in milliseconds.
pub fn now_ms() -> i64 {
    std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_millis() as i64)
        .unwrap_or(0)
}
