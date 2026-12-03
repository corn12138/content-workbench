# 界面交付验收与 Claude 收尾任务

核对日期：2026-11-03（America/New_York）。审核对象为 `feat/rss-rich-reading` 上的 `1a0a637`，对照其父提交 `a3c2639`。本文件记录独立核验结果，并给出下一轮可执行任务。

## 结论

「安静纸面」已经接入现有应用，不只是设计原型。连续阅读、响应式笔记、写作界面、同页发布准备、发布记录和设置均有真实实现。可以继续体验独立预览，但异常状态尚有三类问题，暂不按完整验收通过处理。

本轮没有修改产品实现、数据格式、正式应用或用户资料，没有推送、发版或发送平台内容。`docs/design/` 是用户提供的未跟踪设计资料，保持原样。预览包使用独立标识 `local.contentworkbench.uipreview`，资料位置指向自身的试用目录；该包的本机路径配置不适合作为公开发行包直接上传。

## 已确认的问题

### F1 · P1：辅助操作失败会改变 X 的发布结果判断

代码位置：`src/renderer/publishing/XPublish.tsx:41–48, 179–193, 217–248`。

`uncertain` 根据同一个 `error` 字符串计算。原始发布错误提示需要到 X 核实时，界面正确隐藏再次发布；但点击「打开我的 X 主页」后，如果系统浏览器打开失败，catch 会把 `error` 替换为打开链接的错误。新错误不含「核实」后，界面退出未知结果分支、重新允许编辑和发布，并显示「X 明确拒绝了这次请求，内容没有发出」。实际发布结果没有因此得到确认。

另外，发布已成功时，「打开作品」或「复制作品链接」失败同样写入此字段，因此成功回执和「发布失败 / 内容没有发出」可以同时出现。首次发布前的本机校验、凭证读取等错误也不能一律解释为平台明确拒绝。

这是代码状态流直接确认的问题；本轮没有执行真实发帖，也没有完成浏览器故障注入。原生防重日志仍然存在，不能把此发现说成“已经证实重复发帖”。不过，界面错误地鼓励重发已违反原交接中的未知结果保护要求，必须先修。

修复要求：

- 发布结果与打开链接、复制链接等辅助操作错误分开保存。
- 成功回执、未知结果不因辅助操作失败被清除或降级。
- 未知结果继续保留核实与人工记录入口，不重新显示可以直接重发的状态。
- 只有有依据的明确拒绝才能使用“平台拒绝 / 未发出”表述；其他失败按实际阶段给出中性说明。
- 保留最终账号确认、短帖内容确认、原生防重日志、固定稿件版本、敏感信息检查及发送中的导航/关闭保护。

### F2 · P2：恢复成功后的刷新失败被误报为恢复未执行

代码位置：`src/renderer/SettingsView.tsx:54–64, 142–152`；原生提交边界在 `src-tauri/src/files.rs:155` 开始的 `restore_backup`。

`restoreBackup()` 返回 true 后，本地资料已经恢复。随后 `onRestored()` 刷新列表如果失败，会进入同一个 catch，显示「恢复未完成，现有资料没有被替换」，并让用户选择其他备份。这与已经完成的恢复相矛盾，也可能引导用户重复执行恢复。

修复要求：

- 区分恢复命令失败、取消、恢复成功，以及恢复成功但列表刷新失败。
- 成功后的刷新失败提示为“资料已恢复，列表暂未刷新”一类明确状态，提供重新读取资料的动作。
- 重新读取只调用刷新，不再次调用恢复命令，不再次覆盖资料。
- 读取成功前，不把过期的稿件列表当作已恢复后的最新资料供用户继续编辑。
- 保留原生选文件、恢复确认、事务校验及恢复前副本；本轮无需新增备份元信息接口。

### F3 · P2：升级失败提示超出了原生接口能够保证的范围

代码位置：`src/renderer/updates/UpdateSection.tsx:68–75`，`src-tauri/src/updates.rs:194–208`。

界面把所有安装错误都显示为「升级未完成，当前版本没有改动」。原生 `update.install(bytes)` 也可能返回错误，该分支只保证升级前副本已保留，并要求查看升级备份；没有返回“安装过程完全未改动应用”的保证。前端不应把这个状态改写为绝对安全结论。

同模块还存在一个恢复展示问题：`useUpdates.ts:53–60` 在后台自动检查成功后更新版本与 message，却不清除以前的 error，可能同时显示成功信息和旧失败标题。

修复要求：

- 没有明确安装阶段证据时使用中性失败提示，保留原生错误与升级备份入口。
- 后续检查成功时清理已失效的检查错误，失败提示与当前结果一致。
- 不改签名验证、公钥、更新来源限制、备份和重启机制；不开启自动安装。

## 功能与证据边界

| 范围 | 结果 | 本轮依据与限制 |
| --- | --- | --- |
| 连续 RSS 阅读、正文结构、作用域锚点、图片按需加载 | Pass | 已交付原生包两阶段 smoke 复跑通过；实际预览的阅读正文可见 |
| 阅读与笔记的标准窗口布局 | Pass | 实际预览打开笔记后文章列表让位，笔记内容与保存状态仍可见；未修改试用笔记 |
| 宽/窄布局的完整视觉与键盘验收 | Partial | 原生 smoke 覆盖窄窗口；没有独立重跑 Claude 所称的全部 35 项浏览器交互检查 |
| 编辑、发布、历史共用 Markdown 渲染 | Pass（本地样本） | 渲染链与文章主题未修改；交付包的同宽、图表像素和语义断言通过；不等于掘金线上零差异 |
| 自动保存、关闭握手、笔记转稿、完整备份 | Pass（本地样本） | 现有保存 hooks 未修改；两阶段原生 smoke 覆盖对应流程 |
| 掘金辅助发布与人工记录 | Partial | 本地流程已实现并有原生样本验证；真实掘金最终发布页仍未验收 |
| X 配置、确认和结果状态 | Partial | 配置与未授权阻止发送已有样本验证；存在 F1；真实 OAuth 和发帖没有完成 |
| 设置、恢复、更新 | Partial | 已接真实接口，开发版离线更新保护通过；存在 F2、F3；没有执行线上安装 |
| Electron 回退与现有数据边界 | Partial | 后端/存储/Electron 实现未被本次 UI 提交修改；本轮核对独立预览配置并构建回退代码，不能据此声称全部旧资料兼容 |

## 独立验证记录

- `npm run typecheck`：通过。
- `npm test`：32 项通过。新增 5 项是内容标签、分组、错误分类、网址和布局/摘要等纯逻辑测试，不是 5 项完整界面交互测试。
- `npm run build:frontend`：通过；仍有部分产物大于 500 kB 的构建警告，不是本次失败。
- `npm run audit:source`：通过，检查 1081 个文件；此检查不替代 Gitleaks。本轮未重新完成一次全量敏感信息扫描。
- 原生 smoke：对已交付的 `src-tauri/target/debug/bundle/macos/内容工作台 Tauri.app` 执行 `scripts/smoke-tauri.mjs --packaged`，`redClose` 和 `menuQuit` 均通过。使用自动创建的隔离资料；本轮没有重建此应用包。本轮原生剪贴板检查通过（`nativeClipboard: true`、`nativeClipboardSkipped: false`），与 Claude 原报告的跳过结果不同；真实平台粘贴效果仍未验证。
- 手动桌面查看：实际独立预览启动，稿件列表、阅读正文、展开笔记正常可见。之后浏览器控制出现不可用/超时，系统捕获返回音视频捕获失败；隔离故障页未完成交互，不能作为 F1/F2 的运行时复现证据。代码路径证据独立于该失败。
- `cargo test --manifest-path src-tauri/Cargo.toml --lib --offline`：46 项通过、3 项跳过。跳过项为真实公开网络 feed、远程图片和显式选择正式签名包的安装验证，均未计为通过。
- `npm run test:parity`：14 项通过，使用隔离样本；不代表所有用户历史资料都能直接互读。
- Electron 构建：在上述前端构建完成后，执行 `node scripts/build-desktop.mjs` 通过；两步合起来覆盖 `build:electron` 的构建内容。本轮没有重新打开 Electron 进行视觉验收。

## Claude 下一轮任务

在现有 `content-workbench/source/` 仓库继续，不重新生成设计、不更换技术栈。先读取适用的 AGENTS.md（若没有实体文件，遵守本文件和原开发交接约束），再读本文件、`claude-development-handoff.md`、`claude-design-implementation-review.md` 与 `ui-implementation.md`。开始前确认当前分支、提交及未提交改动，保留其他人的工作。

顺序如下：

1. 修复 F1 的发布结果与辅助操作错误混用，增加可复跑的组件状态转换测试。
2. 修复 F2，测试恢复返回 true 后列表刷新失败；确认“重试读取”不触发第二次恢复。
3. 修复 F3，测试安装阶段未知的失败提示，以及检查失败后后台成功能够恢复正确展示。
4. 在真实容器宽度下回归 800×620、1180×800、1440×900；补查长标题、长正文在展开/收起稿件列表以及连续缩放时是否完整可读。`DraftEditor.tsx` 的高度计算当前只依赖文字变化，应据实际现象判断是否需要修正，不能只测试三个新加载页面。
5. 更新 `docs/ui-implementation.md` 中与最终行为直接相关的说明，运行验证并生成另一个独立可打开预览，保留当前预览用于对照。

必须覆盖的错误序列：

- X 未知结果 → 打开个人主页失败 → 未知结果保留、无可用重发按钮、人工记录入口保留。
- X 成功 → 打开作品失败，以及 X 成功 → 复制链接失败 → 成功回执保留、不出现“未发出”。
- X 本机前置校验失败 → 不伪称平台已明确拒绝。
- 恢复 true → 列表刷新抛错 → 显示已恢复与刷新失败；重试只刷新一次。
- 恢复 false → 取消；恢复命令拒绝 → 合理错误；不能把三者合并。
- 安装失败但没有“未改动”保证 → 中性说明与备份入口。
- 更新检查失败 → 后台检查成功 → 不残留过期错误标题。

这些测试应覆盖生产组件或它们实际使用的状态逻辑。仅测试一个错误字符串含有某词，无法证明点击辅助按钮后状态仍被保留。模拟接口必须限定于测试，不能给正式浏览器模式加入假数据库、假账号或假成功响应。

本轮不扩展撤销归档、下一篇、阅读时间、新快捷键、保存失败另存、云同步、AI 或平台自动化。没有 X 开发者应用不阻止这轮修复。不要请求用户在聊天中提供 Secret、Token 或 Cookie。

保留共享 Markdown、安全 HTML 渲染、图片按需加载、保存失败保留输入、备份格式和升级前副本。不得改正式应用资料、钥匙串、旧发行包、更新公钥及 `../legacy/`。保持 `docs/design/` 原样，不混入提交；不要把本机路径、试用资料、抓取正文或日志打包到开源发行物。

## 修复后的验证与交付

从仓库根目录运行：

```sh
npm run typecheck
npm test
npm run build:frontend
npm run build:electron
cargo test --manifest-path src-tauri/Cargo.toml --lib --offline
npm run test:parity
npm run audit:source
```

再构建使用独立 identifier 的 Tauri 测试应用并执行两阶段原生 smoke；测试命令与独立资料约束见原开发交接。记录新增故障测试的启动与复跑方式，不只提供一次性“全过”声明。停止测试服务后确认端口关闭。

交付新的独立预览、主要页面截图、精确验证结果与剩余限制。分别报告类型/单测、模拟界面、原生包、真实平台、线上更新各层证据。没有实际执行的检查写明未验证。此任务不要求推送、合并、发版、安装线上更新或发送真实帖子。

## English kickoff

Read the applicable AGENTS.md instructions, then read `docs/claude-ui-acceptance-followup.md` completely. Continue from the existing Quiet Paper implementation in this repository; preserve the current branch, unrelated work, and the untracked design delivery.

Fix the three findings in the task document: preserve X publication outcomes when secondary actions fail, distinguish a completed backup restore from a failed list refresh, and make update failure and recovery states truthful. Add reproducible regression tests for the specified state transitions, then verify continuous resizing and the existing reading, editing, publishing, backup, and close-save flows.

Preserve the Markdown renderer, data formats, native publishing safeguards, production data, existing previews, and Electron rollback. Do not add AI, simulate production capabilities, publish posts, push changes, or release update artifacts. Complete the fixes, verification, documentation, and a separate directly openable desktop preview. Report actual results and remaining limitations in Chinese.
