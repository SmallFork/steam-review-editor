# Steam 评测编辑器 1.0.2 → 1.0.3 更新日志

本次更新新增 **Steam 指南编辑支持**（对齐 guide-editor）：指南章节页提供 BBCode 工具栏、实时预览、图片上传、AI 辅助与草稿保护，基本信息页提供标题/简介草稿保护；并修复 Augmented Steam 更新导致的评测区折叠问题。

## 📝 指南章节编辑（`/sharedfiles/editguidesubsection/*`）

- **工具栏 + 实时预览**：H1/H2/H3、粗斜体/下划线/删除线、剧透、引用、代码、noparse、列表/有序列表、链接、表格（9×9）、分隔线、YouTube 卡片；预览支持 `[previewimg]` 图片卡片（本次上传显示缩略图，未知 ID 显示占位）
- **Markdown 互转与富文本粘贴**：Markdown → BBCode、复制为 Markdown、字数与图片计数；粘贴带格式内容自动转 BBCode
- **图片上传**：点「传图」、拖入输入框或 `Ctrl+V` 粘贴，支持多张排队；识别 PNG/JPG/GIF/WebP/AVIF/BMP，大图与 HEIC 自动转 JPG 并压缩到 2 MB 内；上传后插入 `[previewimg=ID;尺寸,排版;文件名][/previewimg]`，走 Steam 上传表单（本人登录态）
- **AI 润色/校对/撰写**：润色、精简、扩写、校对、按主题撰写；强制保留 BBCode 标签、URL 与图片 ID，结果先预览再替换；支持 DeepSeek（默认）、智谱、通义、Kimi、MiniMax、OpenAI 兼容端点，Key 仅存本机 `localStorage`
- **8000 字节上限**：指南章节按 UTF-8 字节计算，状态栏同时显示字节与字符数，超限变红并提示拆分（避免报 Failure code 8）
- **快捷键**：`Ctrl+B/I/U`、`Ctrl+K`、`Ctrl+Shift+S`、`Ctrl+Alt+1/2/3`、`Alt+A` AI 润色、`Ctrl+S` 先存草稿再保存
- **草稿保护**：按「指南 ID + 章节 ID」自动保存（14 天过期），再次打开显示恢复条，可一键恢复或放弃

## 🗂️ 指南基本信息页（`/sharedfiles/editguide/*`）

- 标题与简介自动保存草稿，误关页面后可一键恢复；该页不注入工具栏

## 🧩 评测页兼容性修复（Augmented Steam 更新适配）

- Augmented Steam 更新后评测区类名由 `.es_review_section` 改为 `.as_review_section`，标题内 Svelte 按钮结构变化；脚本误搬移标题与说明文字，破坏组件状态导致编辑区折叠隐藏（`max-height: 0`）
- 现同时识别新旧容器（`.es_review_section, .as_review_section`），头像上移与宽度计算恢复正常
- 标题内存在 `.es_review_toggle`、`.as_review_toggle` 或任意 `button`，或位于 `.as_review_section` 内时，标题与说明保持原位不搬移，其余重排照常

## 🔧 其他

- 脚本权限新增 `GM_xmlhttpRequest` 与 AI 服务 `@connect` 域名（仅 AI 润色时使用；不配置 Key 也可使用其余全部功能）
- 除上述兼容修复外评测逻辑不变；指南模块仅在指南编辑页运行，两者互不干扰
- 指南编辑能力整合自 SmallRob 的 Steam 指南编辑器（MIT）
- **元数据**：`@homepageURL` 改为 `https://steamkit.cn/scripts/review-editor`；新增 `@updateURL`/`@downloadURL`（ScriptCat 脚本 ID 9621）

## 🧾 你需要注意的

- AI 需在弹窗填写自己的 API Key（默认 DeepSeek），费用自理；不填不影响其他功能
- 非本次会话上传的 `[previewimg]` 预览为占位卡片（Steam 无法由 ID 反推图片 URL）；HEIC 依赖浏览器解码，解不了请先转 JPG/PNG
- 评测页与指南页草稿互相独立，刷新即升级；若评测区仍折叠，点一次 Steam 原生「编辑评测 / 更新评测」即可展开
