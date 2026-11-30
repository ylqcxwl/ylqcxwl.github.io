#!/usr/bin/env python3
"""按 nav/items.json 确保页面存在，并把 nav/<页面>/index.html 写回 index.html。"""

import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
INDEX = ROOT / "index.html"
NAV_DIR = ROOT / "nav"


def load_views():
    path = NAV_DIR / "items.json"
    views = ["home"]
    if path.exists():
        data = json.loads(path.read_text(encoding="utf-8"))
        items = data.get("items", []) if isinstance(data, dict) else data
        for item in items:
            if not isinstance(item, dict) or item.get("enabled", True) is False:
                continue
            view = re.sub(r"[^a-z0-9_-]", "", str(item.get("view", "")).lower())
            if view and view not in views:
                views.append(view)
    return views


def ensure_fragment(view, label):
    folder = NAV_DIR / view
    folder.mkdir(parents=True, exist_ok=True)
    fragment = folder / "index.html"
    if not fragment.exists():
        fragment.write_text(
            f'<header class="view-head">\n'
            f'  <p class="eyebrow">{label}</p>\n'
            f'  <h2 id="{view}-title">{label}</h2>\n'
            f'  <p>页面内容整理中。</p>\n'
            f'</header>\n'
            f'<div class="view-body">\n'
            f'  <p>这里还没有内容，去 nav/{view}/index.html 添加。</p>\n'
            f'</div>\n',
            encoding="utf-8",
        )
    config = folder / "sites.json"
    if not config.exists():
        config.write_text(
            json.dumps({"_说明": f"{label}页卡片配置。", "sites": []}, ensure_ascii=False, indent=2) + "\n",
            encoding="utf-8",
        )


def main():
    html = INDEX.read_text(encoding="utf-8")
    items_path = NAV_DIR / "items.json"
    labels = {"home": "首页"}
    if items_path.exists():
        data = json.loads(items_path.read_text(encoding="utf-8"))
        for item in data.get("items", []) if isinstance(data, dict) else data:
            if isinstance(item, dict) and item.get("view"):
                labels[item["view"]] = item.get("label", item["view"])

    views = load_views()
    for match in re.findall(r"<!-- NAV:([a-z0-9_-]+):START -->", html):
        if match not in views:
            views.append(match)

    updated = 0
    for view in views:
        ensure_fragment(view, labels.get(view, view))
        fragment = NAV_DIR / view / "index.html"
        start = f"<!-- NAV:{view}:START -->"
        end = f"<!-- NAV:{view}:END -->"

        if not re.search(re.escape(start) + r".*?" + re.escape(end), html, re.S):
            section = (
                f'      <section class="view" id="{view}" data-view="{view}" '
                f'aria-labelledby="{view}-title" hidden>\n'
                f'        {start}\n'
                f'        {end}\n'
                f'      </section>\n'
            )
            if "    </main>" not in html:
                raise SystemExit("index.html 缺少 </main>")
            html = html.replace("    </main>", section + "    </main>", 1)

        text = fragment.read_text(encoding="utf-8").strip()
        indented = "\n".join("        " + line if line.strip() else "" for line in text.splitlines())
        html = re.sub(
            re.escape(start) + r".*?" + re.escape(end),
            lambda _: f"{start}\n{indented}\n        {end}",
            html,
            count=1,
            flags=re.S,
        )
        updated += 1

    INDEX.write_text(html, encoding="utf-8")
    print(f"已从 nav/ 更新 {updated} 个导航区块到 index.html")


if __name__ == "__main__":
    main()
