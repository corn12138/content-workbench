use crate::{
    state::{trusted, AppState},
    store::models::ImportResult,
};
use std::{
    fs::{self, OpenOptions},
    io::{Read, Write},
    path::Path,
};
use tauri::{AppHandle, Manager, WebviewWindow};
use tauri_plugin_dialog::DialogExt;

fn bounded_bytes(path: &Path, limit: u64) -> Result<Vec<u8>, String> {
    let mut bytes = Vec::new();
    fs::File::open(path)
        .map_err(|e| e.to_string())?
        .take(limit + 1)
        .read_to_end(&mut bytes)
        .map_err(|e| e.to_string())?;
    if bytes.len() as u64 > limit {
        return Err("文件过大，未修改当前资料。".into());
    }
    Ok(bytes)
}

pub(crate) fn atomic_write(path: &Path, body: &[u8]) -> Result<(), String> {
    // A sibling temporary file keeps an interrupted export from truncating a previous backup.
    let temporary = path.with_file_name(format!(".workbench-{}.tmp", uuid::Uuid::new_v4()));
    let result = (|| {
        let mut options = OpenOptions::new();
        options.write(true).create_new(true);
        #[cfg(unix)]
        {
            use std::os::unix::fs::OpenOptionsExt;
            options.mode(0o600);
        }
        let mut file = options.open(&temporary).map_err(|e| e.to_string())?;
        file.write_all(body).map_err(|e| e.to_string())?;
        file.sync_all().map_err(|e| e.to_string())?;
        fs::rename(&temporary, path).map_err(|e| e.to_string())
    })();
    if result.is_err() {
        let _ = fs::remove_file(temporary);
    }
    result
}

pub(crate) fn safe_filename(title: &str, fallback: &str) -> String {
    let name: String = title
        .chars()
        .take(100)
        .map(|c| {
            if c.is_control() || "/\\:*?\"<>|".contains(c) {
                '-'
            } else {
                c
            }
        })
        .collect();
    let name = name.trim().trim_start_matches('.').to_string();
    if name.is_empty() {
        fallback.into()
    } else {
        name
    }
}

pub(crate) fn read_bounded(path: &Path, limit: u64) -> Result<Vec<u8>, String> {
    bounded_bytes(path, limit)
}

#[tauri::command]
pub async fn import_markdown(
    window: WebviewWindow,
    app: AppHandle,
) -> Result<Option<ImportResult>, String> {
    trusted(&window)?;
    tauri::async_runtime::spawn_blocking(move || {
        let selected = app
            .dialog()
            .file()
            .set_parent(&window)
            .set_title("导入文章")
            .add_filter("Markdown 或导出的文章包", &["md", "markdown", "zip"])
            .blocking_pick_file();
        let Some(selected) = selected else {
            return Ok(None);
        };
        let path = selected.into_path().map_err(|e| e.to_string())?;
        if path
            .extension()
            .is_some_and(|e| e.eq_ignore_ascii_case("zip"))
        {
            let bytes = bounded_bytes(&path, crate::store::assets::MAX_ASSET_BYTES as u64)?;
            let name = path
                .file_name()
                .and_then(|n| n.to_str())
                .unwrap_or("文章.zip")
                .to_owned();
            let state = app.state::<AppState>();
            let result = state.lock()?.import_bundle(&name, &bytes)?;
            return Ok(Some(result));
        }
        let text = String::from_utf8(bounded_bytes(&path, 2_000_000)?)
            .map_err(|_| "请选择 UTF-8 编码的文件。")?;
        let state = app.state::<AppState>();
        let result = state.lock()?.import_article(&path, &text)?;
        Ok(Some(result))
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
pub async fn insert_image(window: WebviewWindow, app: AppHandle) -> Result<Option<String>, String> {
    trusted(&window)?;
    tauri::async_runtime::spawn_blocking(move || {
        let selected = app
            .dialog()
            .file()
            .set_parent(&window)
            .set_title("插入图片")
            .add_filter("图片", &["png", "jpg", "jpeg", "gif", "webp"])
            .blocking_pick_file();
        let Some(selected) = selected else {
            return Ok(None);
        };
        let asset =
            crate::store::media::read_image(&selected.into_path().map_err(|e| e.to_string())?)?;
        app.state::<AppState>().lock()?.put_asset(&asset)?;
        Ok(Some(format!("assets/{}", asset.name)))
    })
    .await
    .map_err(|_| "图片未能保存，请重试。".to_string())?
}
