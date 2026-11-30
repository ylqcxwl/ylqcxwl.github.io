#!/usr/bin/env python3
"""把 nav/<页面>/index.html 的内容写回 index.html 的对应标记之间。"""

import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
INDEX = ROOT / "index.html"
VIEWS = ["home", "resources", "gallery", "tools", "contact", "github"]


def main():
    html = INDEX.read_text(encoding="utf-8")

    for view in VIEWS:
        fragment_path = ROOT / "nav" / view / "index.html"
        if not fragment_path.exists():
            raise SystemExit(f"缺少导航内容文件：{fragment_path}")

        start = f"<!-- NAV:{view}:START -->"
        end = f"<!-- NAV:{view}:END -->"
        pattern = re.compile(re.escape(start) + r".*?" + re.escape(end), re.S)
        if not pattern.search(html):
            raise SystemExit(f"index.html 缺少标记：{start} / {end}")

        fragment = fragment_path.read_text(encoding="utf-8").strip()
        indented = "\n".join(
            "        " + line if line.strip() else "" for line in fragment.splitlines()
        )
        replacement = f"{start}\n{indented}\n        {end}"
        html = pattern.sub(lambda _: replacement, html, count=1)

    INDEX.write_text(html, encoding="utf-8")
    print(f"已从 nav/ 更新 {len(VIEWS)} 个导航区块到 index.html")


if __name__ == "__main__":
    main()
