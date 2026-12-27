# boookmark

便签式的资源收藏：**拒绝深度，专注广度**。不关心链接背后的内容，只管几秒钟存下来、想看的时候不用重新搜索。

这是一个 **vanilla + Tailwind（CDN）的页面原型**，数据存在浏览器 `localStorage` 里，没有任何构建步骤。

## 运行

页面用的是原生 ES Module，所以必须通过 http 打开（直接双击 `index.html` 不行）：

```bash
node scripts/serve.mjs          # http://localhost:5173
node scripts/serve.mjs --host   # 同时给出局域网地址，手机连同一个 wi-fi 打开
```

`scripts/serve.mjs` 是零依赖的静态服务器（禁用缓存，改完刷新即可）。用任何别的静态服务器也可以，但要留意缓存。

## 四个视图

| 视图        | 对应场景                             | 做什么                                                    |
| ----------- | ------------------------------------ | --------------------------------------------------------- |
| **Library** | 消费：有空了，看什么                 | 封面墙 / 列表，按状态、标签、搜索筛选，点开右侧抽屉       |
| **Graph**   | 资源彼此之间有联系                   | 资源 ↔ 标签 ↔ 资源 的关系图，可拖、可缩放，点节点打开抽屉 |
| **Tags**    | 扁平化，不用文件夹树                 | 四类标签的总览与使用次数，点一下跳到 Library 筛选结果     |
| **Review**  | 统计历史：现在聚焦什么、这周做了什么 | 状态分布、Now / This week、12 周活动柱状图、Top topics    |

右上角 **Save**（或按 `N`）是收集入口：贴 url、补几个标签、回车，几秒钟存一条。`···` 菜单里有 JSON 导入 / 导出和重置演示数据。

## 数据模型

`src/data/schema.js` 里的 JSDoc 类型与目标数据库结构一一对应：`Resource`、`Tag`、`TagType`、`ResourceTag`、`ResourceRelation`。`localStorage` 里的数据就是这几张表的形状，导出的 JSON 也是。

标签分四类，输入时用前缀区分：

```
#vue          → topic
@evanyou      → people
video         → format   (video · post · article · repo)
bilibili      → source   (bilibili · youtube · x · github · blog)
vue           → 默认 topic
```

资源之间是有向的 `ResourceRelation`（part 1 → part 2、视频 → 仓库），图里用带箭头的线表示。

## 目录

```
index.html              页面骨架、设计 token（Tailwind browser build）、@utility 快捷类
src/styles/base.css     颜色变量、明暗主题、少量动画
src/data/               schema、标签规则、演示数据
src/store/              数据 store（localStorage）、UI 状态、selectors
src/lib/                路由、图标、工具函数、toast、主题
src/views/              shell、library、drawer、graph、tags、review、quick-save、menu
src/components/         卡片、封面、状态/格式元信息
scripts/serve.mjs       零依赖静态服务器
```

## 快捷键

`/` 搜索 · `N` 保存一条 · `Esc` 关闭抽屉 / 弹窗 · 抽屉里 `⌘/Ctrl + Enter` 添加反思

## 原型里是假的、正式版要做的

- 标题和封面：现在只有 GitHub 仓库会自动拿到封面，其余靠演示数据或占位。正式版由 Chrome 扩展（clipper）抓 `og:title` / `og:image`，bilibili 走接口。
- 数据在 `localStorage`，换设备不同步；正式版换 Supabase。
