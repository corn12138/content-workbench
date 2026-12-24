pub mod archive;
pub mod assets;
mod backup;
#[cfg(test)]
mod backup_tests;
mod backup_validation;
mod drafts;
pub mod feed_models;
mod feeds;
mod full_backup;
mod library_schema;
pub mod media;
pub mod models;
mod prepared_images;
mod publishing_schema;
mod reading_schema;
mod records;
mod removal;
#[cfg(test)]
mod removal_tests;
#[cfg(test)]
mod tests;
mod validation;
mod workflow;
pub mod workflow_models;
mod workflow_schema;
mod workflow_backup;
#[cfg(test)]
mod workflow_tests;
#[cfg(test)]
mod preview_seed;

pub use full_backup::{BackupSummary, ExportInput};
pub use validation::{assert_id, now};
use models::{Draft, Publication, Reading, Snapshot};
use rusqlite::{Connection, OptionalExtension, Params};
use serde::de::DeserializeOwned;
use std::{
    fs,
    path::{Path, PathBuf},
};

pub struct WorkbenchStore {
    connection: Connection,
    directory: PathBuf,
}

/// Older binaries refuse the upgraded database, so rollback needs a private, durable copy made before it changes.
fn keep_standalone_copy(
    connection: &Connection,
    directory: &Path,
    prefix: &str,
) -> Result<(), String> {
    let recovery = directory.join(format!("{prefix}-{}.sqlite", uuid::Uuid::new_v4()));
    connection
        .backup(rusqlite::MAIN_DB, &recovery, None)
        .map_err(|e| e.to_string())?;
    #[cfg(unix)]
    {
        use std::os::unix::fs::PermissionsExt;
        fs::set_permissions(&recovery, fs::Permissions::from_mode(0o600))
            .map_err(|e| e.to_string())?;
    }
    fs::File::open(recovery)
        .and_then(|f| f.sync_all())
        .map_err(|e| e.to_string())
}

impl WorkbenchStore {
    pub fn open(directory: PathBuf) -> Result<Self, String> {
        if !directory.exists() {
            fs::create_dir_all(&directory).map_err(|e| e.to_string())?;
            #[cfg(unix)]
            {
                use std::os::unix::fs::PermissionsExt;
                fs::set_permissions(&directory, fs::Permissions::from_mode(0o700))
                    .map_err(|e| e.to_string())?;
            }
        }
        let connection =
            Connection::open(directory.join("workbench.sqlite")).map_err(|e| e.to_string())?;
        let version: i64 = connection
            .query_row("PRAGMA user_version", [], |r| r.get(0))
            .map_err(|e| e.to_string())?;
        if !matches!(version, 0 | 1 | 2 | 3 | 4 | 5 | 6) {
            return Err("资料来自更新版本的应用，请升级后打开。".into());
        }
        if version == 0 {
            let existing: i64 = connection.query_row("SELECT count(*) FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'", [], |r| r.get(0)).map_err(|e| e.to_string())?;
            if existing > 0 {
                return Err("资料格式无法识别，未修改原数据库。".into());
            }
            connection.execute_batch("BEGIN IMMEDIATE;
                CREATE TABLE drafts (id TEXT PRIMARY KEY, body_hash TEXT NOT NULL, payload TEXT NOT NULL);
                CREATE INDEX drafts_body_hash ON drafts(body_hash);
                CREATE TABLE revisions (draft_id TEXT NOT NULL REFERENCES drafts(id), revision INTEGER NOT NULL, payload TEXT NOT NULL, PRIMARY KEY(draft_id, revision));
                CREATE TABLE publications (id TEXT PRIMARY KEY, identity TEXT NOT NULL UNIQUE, draft_id TEXT NOT NULL, revision INTEGER NOT NULL, payload TEXT NOT NULL, FOREIGN KEY(draft_id, revision) REFERENCES revisions(draft_id, revision));
                CREATE TABLE readings (id TEXT PRIMARY KEY, url TEXT NOT NULL UNIQUE, payload TEXT NOT NULL);
                PRAGMA user_version=1; COMMIT;").map_err(|e| e.to_string())?;
        }
        // Validate the old core before upgrading; unknown or incomplete databases must stay untouched.
        for sql in [
            "SELECT id,body_hash,payload FROM drafts LIMIT 0",
            "SELECT draft_id,revision,payload FROM revisions LIMIT 0",
            "SELECT id,identity,draft_id,revision,payload FROM publications LIMIT 0",
            "SELECT id,url,payload FROM readings LIMIT 0",
        ] {
            connection
                .prepare(sql)
                .map_err(|_| "本地资料结构不完整，未迁移。".to_string())?;
        }
        library_schema::upgrade(&connection, &directory, version)?;
        for sql in [
            "SELECT name,mime,bytes FROM assets LIMIT 0",
            "SELECT id,url,payload FROM feeds LIMIT 0",
            "SELECT feed_id,item_key,reading_id,payload FROM feed_items LIMIT 0",
        ] {
            connection
                .prepare(sql)
                .map_err(|_| "本地图片或订阅资料结构不完整。".to_string())?;
        }
        publishing_schema::upgrade(&connection, &directory, version)?;
        reading_schema::upgrade(&connection, &directory, version)?;
        workflow_schema::upgrade(&connection, &directory, version)?;
        removal::upgrade(&connection, &directory, version)?;
        connection
            .execute_batch(
                "PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000; PRAGMA journal_mode=WAL;",
            )
            .map_err(|e| e.to_string())?;
        let mut store = Self {
            connection,
            directory,
        };
        // Deleted drafts with no publication record are erased once their undo window (this session) has ended.
        store.purge_removed_drafts()?;
        Ok(store)
    }

    pub fn snapshot(&self) -> Result<Snapshot, String> {
        let mut drafts: Vec<Draft> =
            self.all(&format!("SELECT payload FROM drafts WHERE {}", removal::LIVE_DRAFT), [])?;
        let mut publications: Vec<Publication> =
            self.all("SELECT payload FROM publications", [])?;
        let mut readings: Vec<Reading> = self.all("SELECT payload FROM readings", [])?;
        drafts.sort_by(|a, b| b.updated_at.cmp(&a.updated_at));
        publications.sort_by(|a, b| b.confirmed_at.cmp(&a.confirmed_at));
        readings.sort_by(|a, b| b.updated_at.cmp(&a.updated_at));
        Ok(Snapshot {
            drafts,
            publications,
            readings,
        })
    }

    fn one<T: DeserializeOwned>(
        &self,
        sql: &str,
        params: impl Params,
    ) -> Result<Option<T>, String> {
        let value: Option<String> = self
            .connection
            .query_row(sql, params, |r| r.get(0))
            .optional()
            .map_err(|e| e.to_string())?;
        value
            .map(|s| serde_json::from_str(&s).map_err(|e| format!("本地资料格式无效：{e}")))
            .transpose()
    }

    fn all<T: DeserializeOwned>(&self, sql: &str, params: impl Params) -> Result<Vec<T>, String> {
        let mut statement = self.connection.prepare(sql).map_err(|e| e.to_string())?;
        let rows = statement
            .query_map(params, |r| r.get::<_, String>(0))
            .map_err(|e| e.to_string())?;
        rows.map(|r| {
            let value = r.map_err(|e| e.to_string())?;
            serde_json::from_str(&value).map_err(|e| format!("本地资料格式无效：{e}"))
        })
        .collect()
    }

    fn transaction<T>(
        &mut self,
        operation: impl FnOnce(&mut Self) -> Result<T, String>,
    ) -> Result<T, String> {
        // Resource import composes existing draft writes; savepoints keep the entire article atomic.
        let nested = !self.connection.is_autocommit();
        let name = format!("change_{}", uuid::Uuid::new_v4().simple());
        let begin = if nested {
            format!("SAVEPOINT {name}")
        } else {
            "BEGIN IMMEDIATE".into()
        };
        let commit = if nested {
            format!("RELEASE {name}")
        } else {
            "COMMIT".into()
        };
        let rollback = if nested {
            format!("ROLLBACK TO {name}; RELEASE {name}")
        } else {
            "ROLLBACK".into()
        };
        self.connection
            .execute_batch(&begin)
            .map_err(|e| e.to_string())?;
        match operation(self) {
            Ok(value) => match self.connection.execute_batch(&commit) {
                Ok(()) => Ok(value),
                Err(error) => {
                    let _ = self.connection.execute_batch(&rollback);
                    Err(error.to_string())
                }
            },
            Err(error) => {
                let _ = self.connection.execute_batch(&rollback);
                Err(error)
            }
        }
    }
}

#[cfg(test)]
mod library_tests;

#[cfg(test)]
mod feed_tests;
