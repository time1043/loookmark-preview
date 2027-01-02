# loookmark

便签式的资源收藏：**拒绝深度，专注广度**。不关心链接背后的内容，只管几秒钟存下来、想看的时候不用重新搜索。

这是一个 **vanilla + Tailwind（CDN）的页面原型**，数据存在浏览器 `localStorage` 里，没有任何构建步骤。

## 运行

页面用的是原生 ES Module，所以必须通过 http 打开（直接双击 `index.html` 不行）：

```bash
node scripts/serve.mjs          # http://localhost:5173
node scripts/serve.mjs --host   # 同时给出局域网地址，手机连同一个 wi-fi 打开
```

`scripts/serve.mjs` 是零依赖的静态服务器（禁用缓存，改完刷新即可）。用任何别的静态服务器也可以，但要留意缓存。

## 装到手机上（PWA）

这是一个可安装的 PWA：装上之后是全屏 standalone，没有地址栏，并且**离线可用**（页面、Tailwind、字体、封面都由 Service Worker 缓存）。

- **Android / 桌面 Chrome、Edge**：满足条件后 `···` 菜单里会出现 **Install app**，或者地址栏右侧出现安装图标。
- **iOS Safari**：分享 → **添加到主屏幕**。iOS 不提供安装提示，只能这样装。

**必须是 HTTPS**（`localhost` 例外）。Service Worker 和安装都要求安全来源，所以手机通过局域网 `http://192.168.x.x` 打开时只是一个普通网页，装不上。部署到 GitHub Pages / Vercel / Netlify / Cloudflare Pages 就行，都是现成的 HTTPS；本地想用手机真机测，可以走一个隧道（`cloudflared tunnel --url http://localhost:5173`）。

缓存策略在 `sw.js` 里：同源的页面和模块 **网络优先**（在线时始终拿到最新代码，离线时退回缓存），jsDelivr 上的 Tailwind 和字体 **先用缓存后台更新**，封面图 **缓存优先**（最多留 150 张）。第一次打开后页面会把自己加载过的模块报给 Service Worker，所以**访问一次就够离线了**。改了代码不需要做任何事；想彻底清掉缓存，把 `sw.js` 顶部的 `VERSION` 加一。

Markdown 编辑器（Vditor）是唯一带进仓库的第三方代码：放在 `vendor/vditor/`，安装时就一并预缓存，所以离线也能写笔记。更新版本用 `node scripts/vendor-vditor.mjs <版本号>`。

图标是 `scripts/icons.mjs` 生成的（零依赖，画的是字标「looo」），想改样式就改那个脚本再跑一遍。

## 五个视图

| 视图        | 对应场景                             | 做什么                                                    |
| ----------- | ------------------------------------ | --------------------------------------------------------- |
| **Library** | 消费：有空了，看什么                 | 封面墙 / 列表（含 `↗` 直达外链与时长角标），按状态、标签、搜索筛选（实时分面计数），点开右侧抽屉 |
| **Graph**   | 资源彼此之间有联系                   | 资源 ↔ 标签 ↔ 资源 的关系图，可拖、可缩放，点节点打开抽屉 |
| **Tags**    | 扁平化，不用文件夹树                 | 四类标签的总览与使用次数，点一下跳到 Library 筛选结果     |
| **Notes**   | 写下来的东西                         | 所有笔记在一处，用 Markdown 编辑器写，边写边渲染（手机端列表 / 编辑两级页面） |
| **Review**  | 统计历史：现在聚焦什么，这周做了什么 | 状态分布、Now / This week、12 周活动柱状图、Top topics    |

右上角 **Save**（或按 `N`）是收集入口：贴 url、补几个标签、回车，几秒钟存一条。`···` 菜单里有 JSON 导入（贴一个 url，或选文件）、导出、重置演示数据和清空数据。

搜索框和标签过滤是一套：里面输入带前缀的标签（`#vue` `@evan` `.video` `:github`）会直接变成过滤条里的标签，和点卡片上的标签一样；删掉这个标签，搜索框里对应的词也一起没了。前缀后面打到能唯一确定一个标签就够（`@evan` → `@EvanYou`），剩下的文字按标题 / URL 搜索。

### 笔记（Note）和 Notes 页

每条资源都可以挂几条笔记（`notes` 表，一条笔记必须属于一条资源）。抽屉里用于随手记一行，已有笔记只展示去掉 Markdown 语法后的 2 行纯文本摘要；想认真写或看完整排版，点笔记标题或右侧铅笔进 Notes 页。

Notes 页桌面端是左右分栏（左侧所有笔记列表，可按标题、内容、关联资源搜索；右侧编辑器），手机端拆成两级页面（`#/notes` 竖向列表含 2 行摘要，`#/notes/<noteId>` 沉浸编辑页带返回键）。列表项底部自带 `↗ <资源标题>` 按钮可就地打开资源抽屉：

- `#/notes/<resourceId>`：Notes 列表上打开资源抽屉（关闭回 `#/notes`）
- `#/notes/<noteId>/<resourceId>`：Notes 编辑页上打开资源抽屉（关闭回 `#/notes/<noteId>`）

编辑器是 [Vditor](https://github.com/Vanessa219/vditor) 的**即时渲染（`ir`）模式**，**写 Markdown，直接看到渲染结果**，没有源码 / 预览分栏，也没有保存按钮：内容在最后一次按键 400ms 后自动保存，标题是打进去就存。光标点到某一行时会显现语法标记（如标题行的 `## `，删掉即可退回正文）；配色跟着页面的明暗主题走。

## 数据模型

`src/data/schema.js` 里的 JSDoc 类型与 `mvp/db-schema` 的表结构一一对应（`src/db/schema/*.ts`，Drizzle + SQLite）：`User`、`Resource`、`ResourceRelation`、`TagType`、`Tag`、`ResourceTag`、`TagUrlRule`、`Note`、`ResourceSession`。每一行都带 `userId`，对应库里的 `user_id`。

`data/loookmark-seed.json` / `data/loookmark-empty.json` 是模拟后端的数据：`tables` 里就是这几张表的形状。文件里的第一个用户当作当前用户，store 只装载这个用户的行，写进去的每一行都打上它的 `userId`。`localStorage` 里的数据和导出的 JSON 也是同一形状（`{ version, exportedAt?, tables }` 信封）；导入时所有行都归到当前用户名下。

导入除了选文件，还可以贴一个 url（比如 [loookmark-data](https://github.com/time1043/loookmark-data) 里数据的 raw 地址，输入框旁边有它的链接）。页面直接 `fetch` 它，所以要先联网，对方也要允许跨域（GitHub raw、静态托管都可以）；`github.com` 上文件的页面地址会自动换成对应的 raw 地址。导入是合并：已有的资源按 id 更新，其余新增。

标签分四类，输入时用前缀区分（前缀来自 `tagTypes` 行，四类各不相同；显示顺序是内置四类在前、people 排第一，其它类型排在后面）：

```
@evanyou      → people
#vue          → topic
.video        → format   (video · post · article · repo)
:bilibili     → source   (bilibili · up · youtube · youtuber · x · github · blog)
vue           → 默认 topic
```

同一个名字可以是不同类型下的两个标签，库里的唯一键是 用户 + 类型 + 名字。`source` 标签保留保存顺序，因此 YouTube 频道和 B 站 UP 空间会分别自动把 `:YouTuber` 放在 `:YouTube` 前面、`:UP` 放在 `:Bilibili` 前面（普通视频链接不加）。资源之间是无向的 `ResourceRelation`（有序对 `resourceAId < resourceBId`），图里用不带箭头的线表示。

`Resource.createdAt` 是存进来的时间，卡片上的「4d」和列表排序都按它算（悬停可同时看 `Saved` 与 `Published`）；`publishedAt` 是资源本身的发布时间（抽屉中按 `saved` / `updated` 和可选的 `published` 两行展示；GitHub 仓库取 `created_at`，频道、主页类为 `null`）；`durationSeconds` 只读展示在卡片/抽屉封面左上角角标（如 `▶ 25:47`）和桌面端列表元信息行。

## 目录

```
index.html              页面骨架、设计 token（Tailwind browser build）、@utility 快捷类、PWA meta
manifest.webmanifest    PWA 清单
sw.js                   Service Worker（离线缓存）
icons/                  PWA 图标，由 scripts/icons.mjs 生成
vendor/vditor/          Markdown 编辑器 Vditor 4.0.1，由 scripts/vendor-vditor.mjs 下载
src/styles/base.css     颜色变量、明暗主题、少量动画
src/styles/editor.css   Markdown 编辑器的配色，接到 base.css 的变量上
src/data/               schema、标签规则、演示数据
src/store/              数据 store（localStorage）、UI 状态、selectors
src/lib/                路由、图标、工具函数、toast、主题、Markdown 编辑器封装（md-editor.js）
src/views/              shell、library、drawer、graph、tags、notes、review、quick-save、import-json、menu
src/components/         卡片、封面、状态/格式元信息
scripts/serve.mjs       零依赖静态服务器
scripts/icons.mjs       生成 PWA 图标
scripts/vendor-vditor.mjs  下载 Vditor 到 vendor/
```

## 快捷键

`/` 搜索 · `N` 保存一条（输入框及 Markdown 编辑器内自动禁用） · `Esc` 关闭抽屉 / 弹窗 · 搜索框里 `Esc` 先清空，已空时再按一次失焦 · 抽屉里 `⌘/Ctrl + Enter` 添加笔记

## 原型里是假的、正式版要做的

- 标题、封面、时长和发布时间：现在只有 GitHub 仓库会自动拿到封面，其余靠演示数据或占位，新存的资源 `publishedAt` 和 `durationSeconds` 都是 `null`（演示数据里已核实并填入 GitHub 仓库的 `created_at`）。正式版由 Chrome 扩展（clipper）抓 `og:title` / `og:image`，bilibili 走接口。
- 数据在 `localStorage`，换设备不同步；正式版换 Supabase。装成 PWA 之后数据也只在那台设备、那个浏览器里。
- 编辑器里贴图片：图片会变成 base64 直接嵌进笔记内容，没有上传。截图这样的图很快就会把 `localStorage` 撑满，正式版由 clipper 存到对象存储、笔记里只放链接。
