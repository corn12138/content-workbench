#!/bin/sh
# Builds a separately named, directly launchable macOS preview of the current source.
# - Own bundle identifier and data folder: the installed app, its data and older previews are untouched.
# - Debug build: no online update checks; synthetic sample data only (src-tauri/src/store/preview_seed.rs).
# Usage (from the source folder):  sh scripts/build-ui-preview.sh
# Every expansion is braced: under macOS /bin/sh with set -u, an unbraced name followed by Chinese
# punctuation (e.g. "$ID）") is misread as part of the name and aborts as unbound.
set -eu

ID="local.contentworkbench.interactionpreview"
NAME="内容工作台-交互预览"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
OUT="${ROOT}/release/interaction-preview"
DATA="${HOME}/Library/Application Support/${ID}/试用资料"

cd "${ROOT}"
[ "$(uname)" = "Darwin" ] || { echo "只能在 macOS 上构建预览版。"; exit 1; }

echo "1/4 构建调试版（独立标识 ${ID}）…"
npx --no-install tauri build --debug --bundles app \
  --config "{\"identifier\":\"${ID}\",\"productName\":\"${NAME}\"}"
BUILT="src-tauri/target/debug/bundle/macos/${NAME}.app"
[ -d "${BUILT}" ] || { echo "没有找到构建结果：${BUILT}"; exit 1; }

echo "2/4 准备试用资料（只在目录不存在时生成合成数据）…"
if [ ! -e "${DATA}" ]; then
  mkdir -p "$(dirname "${DATA}")"
  WORKBENCH_PREVIEW_DATA_DIR="${DATA}" cargo test --manifest-path src-tauri/Cargo.toml --lib seed_preview_data -- --ignored --quiet
else
  echo "   已存在，保留：${DATA}"
fi

echo "3/4 放到 release/interaction-preview（旧预览改名保留）…"
mkdir -p "${OUT}"
if [ -d "${OUT}/${NAME}.app" ]; then
  mv "${OUT}/${NAME}.app" "${OUT}/previous-$(date +%Y%m%d%H%M%S).app"
fi
ditto "${BUILT}" "${OUT}/${NAME}.app"
PLIST="${OUT}/${NAME}.app/Contents/Info.plist"
/usr/libexec/PlistBuddy -c "Delete :LSEnvironment" "${PLIST}" 2>/dev/null || true
/usr/libexec/PlistBuddy -c "Add :LSEnvironment dict" "${PLIST}"
/usr/libexec/PlistBuddy -c "Add :LSEnvironment:WORKBENCH_TAURI_DATA_DIR string ${DATA}" "${PLIST}"
codesign --force --deep --sign - "${OUT}/${NAME}.app"

echo "4/4 写入试用说明…"
cat > "${OUT}/试用说明.txt" <<EOF
内容工作台 交互预览版（$(date +%Y-%m-%d) 构建，基于当前源码的调试构建）

打开同目录的「${NAME}.app」。
独立标识：${ID}；资料目录：${DATA}
资料只有合成示例（示例稿件、订阅、发布记录与反馈），没有复制正式资料。正式版、原资料和其他预览均未修改。
调试构建不检查线上更新，不会代你发布任何内容。
从头试用：退出应用，删除上面的资料目录，再运行 sh scripts/build-ui-preview.sh。
改动说明见仓库 docs/interaction-refinement-report.md。
EOF
echo "完成：${OUT}/${NAME}.app"
open -R "${OUT}/${NAME}.app"
