# ylqcxwl.github.io

个人静态主页。

## 主题

默认浅色，自动跟随系统或浏览器的深色偏好（`prefers-color-scheme: dark`），不需要手动切换。颜色集中在 `CSS/style.css` 顶部的 `:root` 和深色媒体查询两块。

背景是 `JS/particles.js` 绘制的 Canvas 粒子网：浅色主题是随机彩色星点连线，深色主题是白色流光尾迹；鼠标靠近会有轻微推开效果。系统开启「减少动态效果」时只画静态粒子。

## 导航页面结构

根目录 `nav/` 下六个文件夹对应六个导航页，文件夹里的 `index.html` 存该栏目的显示内容：

- `nav/home/index.html`
- `nav/resources/index.html`
- `nav/tools/index.html`
- `nav/gallery/index.html`
- `nav/contact/index.html`
- `nav/github/index.html`

## 添加卡片（各页面统一方式）

每个导航文件夹里都有 `sites.json`，在 `sites` 数组里加一项即可新增卡片：

```json
{ "name": "网站名称", "url": "https://example.com", "desc": "说明（可选）", "icon": "图标路径（可选）" }
```

- `home` 另支持 `badge` 作为后备图标文字，`navIcon` 指定复用侧栏同名导航的 SVG 图标。
- `gallery` 另支持 `img` 字段作为图片路径。
- `icon` 写 `icons/xxx.png` 会按当前导航文件夹解析；写 `imgs/xxx.png` 等根目录路径则原样使用。
- `tools` 页面还会自动扫描 `nav/tools/*.html`，把本地工具页收进卡片。
- `github` 页不需要手动加卡片，仓库、星标和 Release 由 GitHub Actions 用仓库令牌生成 `JS/github-data.js`，每 6 小时自动刷新一次（每天 4 次），前端直接读取，不受浏览器未登录接口限流影响；数据文件缺失时才回退到浏览器直接请求 GitHub API。Release 读取最新非草稿版本（含预发布），星标仓库的 Release 会全部加载；「我的星标收藏」可按状态、语言或 GitHub 星标清单下拉筛选，卡片星标用黄色星星显示。点击版本号即可打开 Release 页面，有多个可下载文件时，鼠标悬停「下载（N 个文件）」会浮出列表，展示 apk、exe、zip、7z 等可安装/绿色软件包。
- `category` 可选：同一页面出现两个以上分类时，会自动在卡片上方生成分类筛选按钮。

## 排序规则

- 侧栏导航：`nav/items.json` 里 `items` 数组的顺序，跳过 `enabled:false`。
- 首页卡片：同一份 `nav/items.json` 的顺序，跳过 `home` 和隐藏项，所以改名、增删、排序都会同步。
- 分类筛选栏：固定先「全部」，后面按**代码头部配置**的顺序，不再按卡片里 `category` 的首次出现顺序。默认用 `nav/items.json` 顶部的 `categoryOrder`（所有页面同步）；某个页面想单独定，就在该页 `sites.json` 顶部写 `categories` 覆盖。头部没列出的分类会追加在末尾。改完重新生成页面即同步。
- 页面卡片：按对应 `sites.json` 的 `sites` 数组顺序；工具页是扫描到的本地工具在前、`nav/tools/sites.json` 新增项在后。
- GitHub 仓库：按接口 `sort=updated` 的最近更新顺序；「我点星标」按 GitHub 星标接口返回顺序。

## 侧栏二维码

- 二维码图片放进 `nav/qrcode/`（支持 png/jpg/jpeg/webp/gif/svg）。
- 列表名称默认取图片文件名（不含扩展名）。
- `nav/qrcode/sites.json` 顶部的 `order` 数组控制显示顺序，可自主排序；没写进来的图片按文件名追加在末尾。
- `sites` 里按 `file` 匹配图片，`url` 是单击列表项后跳转的地址；不写则默认打开该图片本身。
- 列表项图标用同项的 `icon` 自定义，四种写法：留空用默认二维码图标；`<path .../>` 用线框 SVG 内容；`<svg>...</svg>` 用完整 SVG（保留自身样式）；`imgs/engines/github.png` 这类路径用图片。
- 鼠标悬停侧栏底部「二维码」展开列表，悬停某个名称预览二维码，单击跳转。
- 生成结果在 `JS/qrcode-data.js`，推送后 Actions 自动更新。

## 分类筛选栏顺序配置

顺序写在**配置文件头部**，页面只负责渲染，不按卡片里 `category` 的出现顺序推断。

**① 全站统一：`nav/items.json` 顶部的 `categoryOrder`**（推荐，改这一处所有页面同步）

```json
{
  "_说明": "...",
  "categoryOrder": ["导航", "项目", "链接", "网站", "本地", "工具", "图片", "联系"],
  "items": []
}
```

**② 单页覆盖：`nav/<页面>/sites.json` 顶部的 `categories`**

```json
{
  "_说明": "...",
  "categories": ["项目", "链接", "工具"],
  "sites": []
}
```

规则：

- 优先级：本页 `categories` 非空 → 用它；本页写 `[]` 或不写 → 用全局 `categoryOrder`。
- 筛选栏固定先显示「全部」，再按数组顺序显示该页实际存在的分类。
- 数组里写了但该页没有的分类**不显示**；该页有但没写进数组的分类**自动追加在末尾**。
- 分类少于 2 个时，筛选栏整行隐藏。
- 改完执行 `python3 scripts/generate_tools.py`（推送后 Actions 也会自动重跑），页面即同步。

当前各页已写好的顺序：首页 `导航`、资源 `项目 → 链接 → 工具`、相册 `图片`、工具 `网站 → 本地`、名片 `联系`、GitHub `[]`（该页用自己的 GitHub 筛选栏）。

## 编辑侧栏导航项

侧栏导航由 `nav/items.json` 生成，每一项：

```json
{ "view": "home", "label": "首页", "svg": "<path d=\"...\"/>" }
```

- `view` 对应 `nav/<view>` 文件夹和页面；`label` 是显示名；`desc` 是首页卡片说明；`svg` 是导航图标的内部 SVG 内容。
- 数组顺序就是侧栏和首页卡片的顺序；加 `"enabled": false` 可隐藏该项。
- 首页卡片由导航项自动生成：新增/删除/改名/排序导航项后，首页同步变化，图标复用侧栏 SVG。
- 新的 `view` 第一次构建时会自动生成 `nav/<view>/` 文件夹和页面骨架，之后再编辑 `index.html` 填内容。

推送到 `main` 后，GitHub Actions 会自动生成 `JS/nav-items.js`、`JS/nav-cards.js`、`JS/tools-data.js`，并把导航内容写回 `index.html`。本地手动生成：

```bash
python3 scripts/generate_tools.py
python3 scripts/build_nav.py
```

不要直接改 `index.html` 里 `<!-- NAV:页面名:START/END -->` 标记之间的内容，那里会被覆盖。以 `_` 开头的 HTML 文件、以及自动跳转页不会被收录为工具。
