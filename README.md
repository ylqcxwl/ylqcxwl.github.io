# ylqcxwl.github.io

个人静态主页。

## 添加工具

- **本地 HTML 工具**：把 `.html` 文件放进 `tools/` 目录，推送到 `main` 后 GitHub Actions 会自动扫描并更新工具页。
- **外部网站**：在 `tools/sites.json` 的 `sites` 数组里添加一项：
  ```json
  { "name": "网站名称", "url": "https://example.com", "desc": "一句话说明（可选）" }
  ```
  推送后自动更新，图标自动取自该站点的 `favicon.ico`（取不到时显示名称首字）。
- 自动生成结果写在 `JS/tools-data.js`，本地手动生成可运行：
  ```bash
  python3 scripts/generate_tools.py
  ```

以 `_` 开头的 HTML 文件、以及自动跳转页不会被收录。

## 修改导航页面内容

五个导航页面的内容分别放在：

- `nav/home/index.html`
- `nav/resources/index.html`
- `nav/tools/index.html`
- `nav/gallery/index.html`
- `nav/contact/index.html`

改完推送到 `main`，GitHub Actions 会用 `scripts/build_nav.py` 自动写回 `index.html`。不要直接改 `index.html` 里 `<!-- NAV:页面名:START/END -->` 标记之间的内容，那里会被覆盖。本地手动构建可运行：

```bash
python3 scripts/build_nav.py
```
