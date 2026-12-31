# Steam 评测编辑器 v1.0.0 更新说明

> 首个版本 · 2026-12-14
> 脚本文件：`steam-review-editor-1.0.0.js`

## 新增

### BBCode 格式工具栏

* 为 Steam 评测输入框自动注入格式工具栏，覆盖两处场景：
  * 商店游戏页（`store.steampowered.com/app/*`）的「撰写/更新评测」输入框（`#game_recommendation`）；
  * 社区评测编辑页（`steamcommunity.com/id/<你>/recommended/<appid>/`）的「编辑评测」输入框（`#ReviewEditTextArea`）。
* 共 17 个按钮，按官方「格式帮助」页实测清单提供全部可用标签：
  * 标题：`[h1]` `[h2]` `[h3]`
  * 文本：`[b]` 加粗、`[i]` 斜体、`[u]` 下划线、`[strike]` 删除线
  * 列表：`[list]` 无序、`[olist]` 有序（含 `[*]` 项目模板）
  * 引用：`[quote]` / `[quote=作者]`（点击可填作者昵称）
  * 其他：`[spoiler]` 防剧透、`[code]` 代码、`[url=]` 链接、`[table]` 3×3 表格模板、`[hr]` 分隔线
  * 组件：YouTube 视频链接、Steam 商店/创意工坊链接（Steam 自动渲染组件）
* 智能插入行为：
  * 选中文本后点击 → 用标签包裹选中文本；
  * 无选中文本 → 插入标签与官方示例占位文本，光标落在闭合标签后；
  * 链接按钮支持先选中文字再点击，自动作为链接文字。
* 工具栏按钮拦截 `mousedown`，点击不会抢走输入框选区。
* 每次插入后自动触发 `input` 事件，与 Steam 页面自身的字数统计保持同步。

### 实时预览

* 工具栏最右侧新增 `👁 预览` 开关按钮，激活后展开深色预览区，**边写边渲染**评测最终效果。
* 内置 Steam 特化 BBCode 渲染器，覆盖全部 17 个按钮对应的标签：标题、加粗/斜体/下划线/删除线、无序/有序列表、引用（含 `[quote=作者]` 署名行）、防剧透、代码块、链接、表格（含 `noborder`/`equalcells` 属性）、分隔线。
* 防剧透块在预览中默认打码、点击显示；链接可直接点击。
* XSS 防护：渲染前整体 HTML 转义，`javascript:`/`data:`/`vbscript:` 协议链接一律拦截为 `#`；`[noparse]` 与 `[code]` 内容用占位符保护，不被二次解析。
* 渲染器实现参考了 GitHub 上多个 Steam BBCode 预览开源项目（youichi-uda/steam-bbcode-preview、PlayOneMoreGame/steam-bbcode、WoozyMasta/steammark）的通用架构：转义 → 占位符 → 逐类正则替换 → 换行转 `<br>`。

### 字数统计条

* 输入框下方实时显示 `当前字数 / 8000`（Steam 评测长度上限）。
* 三段配色：正常灰色 → 90% 琥珀色 → 超限红色。

## 技术说明

* 动态适配：`MutationObserver` 监听页面重建（去抖 300ms），评测框由页面动态生成时也能自动注入，且每个输入框只注入一次。
* 标签清单来源：`steamcommunity.com/comment/Recommendation/formattinghelp` 官方格式帮助页（2026-12 实测），不包含 Steam 不支持的"字体颜色/字号"等无效按钮。
* `@match` 覆盖 `store.steampowered.com` 与 `steamcommunity.com`，`@grant none`，无外部依赖。
