use rusqlite::Connection;
use std::path::Path;

pub(super) fn upgrade(
    connection: &Connection,
    directory: &Path,
    original_version: i64,
) -> Result<(), String> {
    if original_version >= 2 {
        return Ok(());
    }
    if original_version == 1 {
        // The old application cannot understand media; retain an independent v1 database before upgrading.
        super::keep_standalone_copy(connection, directory, "before-library-upgrade")?;
    }
    connection.execute_batch("BEGIN IMMEDIATE;
        CREATE TABLE assets (name TEXT PRIMARY KEY, mime TEXT NOT NULL, bytes BLOB NOT NULL);
        CREATE TABLE feeds (id TEXT PRIMARY KEY, url TEXT NOT NULL UNIQUE, payload TEXT NOT NULL);
        CREATE TABLE feed_items (feed_id TEXT NOT NULL REFERENCES feeds(id) ON DELETE CASCADE, item_key TEXT NOT NULL, reading_id TEXT, payload TEXT NOT NULL, PRIMARY KEY(feed_id, item_key));
        PRAGMA user_version=2; COMMIT;").map_err(|e| { let _ = connection.execute_batch("ROLLBACK"); e.to_string() })
}
