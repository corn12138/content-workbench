use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use std::{
    collections::BTreeMap,
    io::{Cursor, Read, Write},
};
use zip::{write::SimpleFileOptions, CompressionMethod, ZipArchive, ZipWriter};

pub const MAX_ARCHIVE: usize = 256 * 1024 * 1024;
pub const MAX_FILES: usize = 515;
pub const MAX_LIBRARY_BYTES: usize = 96 * 1024 * 1024;
pub type Files = BTreeMap<String, Vec<u8>>;
/// The backup format this build writes; it reads 2 through this version.
pub const FORMAT_VERSION: u32 = 4;
/// Shown for a backup written by a newer app; the renderer recognises it to offer an update check.
pub const NEWER_BACKUP: &str = "这个备份来自更新的版本，请先升级应用。当前资料未修改。";

/// Only what is needed to recognise a newer backup, whatever else its manifest contains.
#[derive(Deserialize)]
struct ManifestHeader {
    format: String,
    version: u32,
}

#[derive(Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
struct Entry {
    bytes: usize,
    sha256: String,
}
#[derive(Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
struct Manifest {
    format: String,
    version: u32,
    entries: BTreeMap<String, Entry>,
}

fn entry_limit(name: &str) -> Result<usize, String> {
    Ok(match name {
        "manifest.json" => 1024 * 1024,
        "core.json" => super::validation::MAX_BACKUP_BYTES,
        "library.json" => MAX_LIBRARY_BYTES,
        "workflow.json" => super::workflow_backup::MAX_WORKFLOW_BYTES,
        _ if name
            .strip_prefix("assets/")
            .is_some_and(super::assets::valid_name) =>
        {
            super::assets::MAX_IMAGE_BYTES
        }
        _ => return Err("备份含有未知或不安全的路径。".into()),
    })
}

pub fn write_zip(files: &Files) -> Result<Vec<u8>, String> {
    let mut zip = ZipWriter::new(Cursor::new(Vec::new()));
    let options = SimpleFileOptions::default()
        .compression_method(CompressionMethod::Deflated)
        .unix_permissions(0o600);
    for (name, bytes) in files {
        zip.start_file(name, options).map_err(|e| e.to_string())?;
        zip.write_all(bytes).map_err(|e| e.to_string())?;
    }
    Ok(zip.finish().map_err(|e| e.to_string())?.into_inner())
}

pub fn pack(mut files: Files) -> Result<Vec<u8>, String> {
    if files.len() >= MAX_FILES || files.values().map(Vec::len).sum::<usize>() > MAX_ARCHIVE {
        return Err("备份超过当前 256 MB 上限。".into());
    }
    for (name, bytes) in &files {
        if name == "manifest.json" || bytes.len() > entry_limit(name)? {
            return Err("备份内容超过单项上限。".into());
        }
    }
    let entries = files
        .iter()
        .map(|(name, bytes)| {
            (
                name.clone(),
                Entry {
                    bytes: bytes.len(),
                    sha256: format!("{:x}", Sha256::digest(bytes)),
                },
            )
        })
        .collect();
    let manifest = Manifest {
        format: "content-workbench".into(),
        version: FORMAT_VERSION,
        entries,
    };
    files.insert(
        "manifest.json".into(),
        serde_json::to_vec(&manifest).map_err(|e| e.to_string())?,
    );
    write_zip(&files)
}

pub fn unpack(bytes: &[u8]) -> Result<Files, String> {
    if bytes.len() > MAX_ARCHIVE {
        return Err("备份文件过大。".into());
    }
    let mut archive = ZipArchive::new(Cursor::new(bytes)).map_err(|_| "备份包无法读取。")?;
    if archive.len() > MAX_FILES {
        return Err("备份包文件数量过多。".into());
    }
    // A newer app may add files this build does not know; recognise it before checking any entry.
    if let Ok(file) = archive.by_name("manifest.json") {
        let mut head = Vec::new();
        if file.take(1024 * 1024 + 1).read_to_end(&mut head).is_ok() {
            if let Ok(header) = serde_json::from_slice::<ManifestHeader>(&head) {
                if header.format == "content-workbench" && header.version > FORMAT_VERSION {
                    return Err(NEWER_BACKUP.into());
                }
            }
        }
    }
    let mut files = Files::new();
    let mut total = 0;
    for index in 0..archive.len() {
        let mut file = archive
            .by_index(index)
            .map_err(|_| "备份包文件无法读取。")?;
        let name = file.name().map_err(|_| "备份文件名称无效。")?.into_owned();
        let limit = entry_limit(&name)?;
        // Whitelisted entries are read into memory, never extracted to paths supplied by the archive.
        if file.is_dir()
            || file
                .unix_mode()
                .is_some_and(|mode| mode & 0o170000 == 0o120000)
            || file.size() > limit as u64
            || files.contains_key(&name)
        {
            return Err("备份文件重复、过大或类型不安全。".into());
        }
        let mut content = Vec::new();
        (&mut file)
            .take((limit + 1) as u64)
            .read_to_end(&mut content)
            .map_err(|_| "备份内容损坏。")?;
        total += content.len();
        if content.len() > limit || total > MAX_ARCHIVE {
            return Err("备份展开后过大。".into());
        }
        files.insert(name, content);
    }
    let manifest: Manifest =
        serde_json::from_slice(&files.remove("manifest.json").ok_or("备份缺少校验清单。")?)
            .map_err(|_| "备份清单无效。")?;
    if manifest.format != "content-workbench"
        || !(2..=FORMAT_VERSION).contains(&manifest.version)
        || manifest.entries.len() != files.len()
    {
        return Err("备份版本或文件清单不匹配。".into());
    }
    for (name, content) in &files {
        let entry = manifest.entries.get(name).ok_or("备份含有未声明文件。")?;
        if entry.bytes != content.len() || entry.sha256 != format!("{:x}", Sha256::digest(content))
        {
            return Err("备份校验失败，当前资料未修改。".into());
        }
    }
    Ok(files)
}

/// Reads an exported article bundle (`article.md` plus `assets/<sha256>.<ext>`) into memory.
/// Only whitelisted names are accepted and nothing is extracted to the file system.
pub fn read_article_zip(bytes: &[u8]) -> Result<Files, String> {
    if bytes.len() > MAX_ARCHIVE {
        return Err("文章包过大。".into());
    }
    let mut archive = ZipArchive::new(Cursor::new(bytes)).map_err(|_| "文章包无法读取。")?;
    if archive.len() > MAX_FILES {
        return Err("文章包文件数量过多。".into());
    }
    // A newer app may add files this build does not know; recognise it before checking any entry.
    if let Ok(file) = archive.by_name("manifest.json") {
        let mut head = Vec::new();
        if file.take(1024 * 1024 + 1).read_to_end(&mut head).is_ok() {
            if let Ok(header) = serde_json::from_slice::<ManifestHeader>(&head) {
                if header.format == "content-workbench" && header.version > FORMAT_VERSION {
                    return Err(NEWER_BACKUP.into());
                }
            }
        }
    }
    let mut files = Files::new();
    let mut total = 0;
    for index in 0..archive.len() {
        let mut file = archive.by_index(index).map_err(|_| "文章包内容无法读取。")?;
        let name = file.name().map_err(|_| "文章包文件名无效。")?.into_owned();
        if file.is_dir() {
            continue;
        }
        let limit = match name.as_str() {
            "article.md" => 2_000_000,
            _ if name
                .strip_prefix("assets/")
                .is_some_and(super::assets::valid_name) =>
            {
                super::assets::MAX_IMAGE_BYTES
            }
            _ => return Err("文章包含有未知或不安全的路径，未导入。".into()),
        };
        if file
            .unix_mode()
            .is_some_and(|mode| mode & 0o170000 == 0o120000)
            || file.size() > limit as u64
            || files.contains_key(&name)
        {
            return Err("文章包文件重复、过大或类型不安全。".into());
        }
        let mut content = Vec::new();
        (&mut file)
            .take((limit + 1) as u64)
            .read_to_end(&mut content)
            .map_err(|_| "文章包内容损坏。")?;
        total += content.len();
        if content.len() > limit || total > super::assets::MAX_ASSET_BYTES {
            return Err("文章包展开后过大。".into());
        }
        files.insert(name, content);
    }
    if !files.contains_key("article.md") {
        return Err("文章包缺少 article.md。".into());
    }
    Ok(files)
}

#[cfg(test)]
mod version_tests {
    use super::*;

    fn archive_with(version: u32) -> Vec<u8> {
        let mut files = Files::new();
        // A newer app may add files this build has never heard of.
        files.insert("future.json".into(), b"{}".to_vec());
        files.insert(
            "manifest.json".into(),
            format!(r#"{{"format":"content-workbench","version":{version},"entries":{{}},"newField":true}}"#).into_bytes(),
        );
        write_zip(&files).unwrap()
    }

    #[test]
    fn a_backup_from_a_newer_version_asks_for_an_update() {
        assert_eq!(unpack(&archive_with(FORMAT_VERSION + 1)).err().as_deref(), Some(NEWER_BACKUP));
    }

    #[test]
    fn unknown_files_in_a_current_backup_are_still_rejected_as_unsafe() {
        let error = unpack(&archive_with(FORMAT_VERSION)).unwrap_err();
        assert_ne!(error, NEWER_BACKUP);
        assert!(error.contains("未知或不安全"), "{error}");
    }
}
