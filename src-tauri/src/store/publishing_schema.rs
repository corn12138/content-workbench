use rusqlite::Connection;
use std::path::Path;

pub(super) fn upgrade(
    connection: &Connection,
    directory: &Path,
    original: i64,
) -> Result<(), String> {
    if original >= 3 {
        return Ok(());
    }
    if original == 2 {
        // Version 0.2 rejects API-confirmed publications in backups. Keep its database intact and prevent it opening the new store.
        super::keep_standalone_copy(connection, directory, "before-publishing-upgrade")?;
    }
    connection
        .execute_batch("PRAGMA user_version=3;")
        .map_err(|e| e.to_string())
}
