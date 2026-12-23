use rusqlite::Connection;
use std::path::Path;

pub(super) fn upgrade(
    connection: &Connection,
    directory: &Path,
    original: i64,
) -> Result<(), String> {
    if original >= 4 {
        return Ok(());
    }
    if original == 3 {
        // Older binaries reject the new payload fields; preserve a standalone schema-3 database for rollback.
        super::keep_standalone_copy(connection, directory, "before-reading-upgrade")?;
    }
    connection
        .execute_batch("PRAGMA user_version=4;")
        .map_err(|e| e.to_string())
}
