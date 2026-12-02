#!/usr/bin/env python3
"""扫描 nav/ 下的配置，生成工具清单和各导航页卡片数据。"""

import html
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
NAV_DIR = ROOT / "nav"
TOOLS_DIR = NAV_DIR / "tools"
PAGES = ["home", "resources", "gallery", "tools", "contact", "github"]
OUTPUT_TOOLS = ROOT / "JS" / "tools-data.js"
OUTPUT_CARDS = ROOT / "JS" / "nav-cards.js"
OUTPUT_NAV_ITEMS = ROOT / "JS" / "nav-items.js"
QR_DIR = NAV_DIR / "qrcode"
OUTPUT_QR = ROOT / "JS" / "qrcode-data.js"
QR_EXTS = {".png", ".jpg", ".jpeg", ".webp", ".gif", ".svg"}


def clean(value):
    return html.unescape(re.sub(r"<[^>]+>", "", str(value))).strip()


def extract_title(text, path):
    match = re.search(r"<title[^>]*>(.*?)</title>", text, re.I | re.S)
    title = clean(match.group(1)) if match else path.stem
    title = re.sub(r"\s*[·|]\s*(个人主页|Tools?|Home).*$", "", title, flags=re.I)
    return title[:60] or path.stem


def extract_desc(text):
    match = re.search(
        r'<meta\s+name=["\']description["\']\s+content=["\'](.*?)["\']',
        text,
        re.I | re.S,
    )
    if not match:
        match = re.search(r'<p\s+class=["\']sub["\'][^>]*>(.*?)</p>', text, re.I | re.S)
    return clean(match.group(1))[:120] if match else ""


def is_redirect(text):
    return bool(
        re.search(r'http-equiv=["\']refresh["\']', text, re.I)
        or re.search(r"location\.replace\s*\(", text, re.I)
    )


def local_tools():
    items = []
    for path in sorted(TOOLS_DIR.glob("*.html")):
        if path.name.startswith("_") or path.name == "index.html":
            continue
        text = path.read_text(encoding="utf-8", errors="ignore")
        if is_redirect(text):
            continue
        items.append(
            {
                "name": extract_title(text, path),
                "url": f"nav/tools/{path.name}",
                "desc": extract_desc(text),
                "icon": "favicon.ico",
                "category": "本地",
            }
        )
    return items


def page_config(page):
    path = NAV_DIR / page / "sites.json"
    if not path.exists():
        return []
    data = json.loads(path.read_text(encoding="utf-8"))
    sites = data.get("sites", []) if isinstance(data, dict) else data
    result = []
    for site in sites:
        if not isinstance(site, dict):
            continue
        name = clean(site.get("name", ""))
        url = clean(site.get("url", "")) or f"#{page}"
        if not name:
            continue
        if not url.startswith(("http://", "https://", "/", "#")):
            url = f"nav/{page}/{url}"
        icon = clean(site.get("icon", ""))
        root_assets = ("imgs/", "CSS/", "JS/", "favicon", "avatar", "bg")
        if icon and not icon.startswith(("http://", "https://", "/", "#", "nav/") + root_assets):
            icon = f"nav/{page}/{icon}"
        item = {
            "name": name,
            "url": url,
            "desc": clean(site.get("desc", "")),
            "icon": icon,
        }
        img = clean(site.get("img", ""))
        if img:
            item["img"] = img
        badge = clean(site.get("badge", ""))
        if badge:
            item["badge"] = badge
        nav_icon = clean(site.get("navIcon", ""))
        if nav_icon:
            item["navIcon"] = nav_icon
        category = clean(site.get("category", ""))
        if category:
            item["category"] = category
        result.append(item)
    return result


def qr_codes():
    """扫描 nav/qrcode/ 下的图片，按 sites.json 头部 order 排序。"""
    if not QR_DIR.exists():
        return []

    config = {}
    config_path = QR_DIR / "sites.json"
    if config_path.exists():
        config = json.loads(config_path.read_text(encoding="utf-8"))

    order = [clean(name) for name in config.get("order", []) if clean(name)]
    overrides = {}
    for item in config.get("sites", []):
        if isinstance(item, dict) and clean(item.get("file", "")):
            overrides[clean(item["file"])] = item

    files = [
        path.name
        for path in QR_DIR.iterdir()
        if path.is_file()
        and path.suffix.lower() in QR_EXTS
        and not path.name.startswith("_")
    ]
    ordered = order + sorted((name for name in files if name not in order), key=str.lower)

    result = []
    for name in ordered:
        if name not in files:
            continue
        override = overrides.get(name, {})
        result.append(
            {
                "name": Path(name).stem,
                "img": f"nav/qrcode/{name}",
                "url": clean(override.get("url", "")) or f"nav/qrcode/{name}",
                "icon": str(override.get("icon", "")).strip(),
            }
        )
    return result


def main():
    nav_items_path = NAV_DIR / "items.json"
    nav_items = []
    if nav_items_path.exists():
        raw = json.loads(nav_items_path.read_text(encoding="utf-8"))
        nav_items = raw.get("items", []) if isinstance(raw, dict) else raw
    enabled_items = [
        item for item in nav_items
        if isinstance(item, dict) and item.get("enabled", True) and item.get("view")
    ]

    tools = local_tools()
    seen = {item["url"] for item in tools}
    for item in page_config("tools"):
        if item["url"] in seen:
            continue
        seen.add(item["url"])
        tools.append(item)

    cards = {}
    for page in PAGES:
        cards[page] = tools if page == "tools" else page_config(page)
    for item in enabled_items:
        view = item["view"]
        if view not in cards:
            cards[view] = page_config(view)

    all_nav_urls = {
        f"#{item['view']}"
        for item in nav_items
        if isinstance(item, dict) and item.get("view") and item["view"] != "home"
    }
    home_cards = []
    nav_urls = set()
    for item in enabled_items:
        view = item["view"]
        if view == "home":
            continue
        label = clean(item.get("label", "")) or view
        home_cards.append(
            {
                "name": label,
                "url": f"#{view}",
                "desc": clean(item.get("desc", "")),
                "icon": "",
                "badge": clean(item.get("badge", "")) or label.strip()[:1],
                "navIcon": view,
                "category": "导航",
            }
        )
        nav_urls.add(f"#{view}")
    for item in cards.get("home", []):
        if item.get("url") in all_nav_urls:
            continue
        home_cards.append(item)
    cards["home"] = home_cards

    OUTPUT_TOOLS.parent.mkdir(parents=True, exist_ok=True)
    OUTPUT_TOOLS.write_text(
        "window.TOOLS_DATA = "
        + json.dumps(tools, ensure_ascii=False, indent=2)
        + ";\n",
        encoding="utf-8",
    )
    category_order = {"_global": []}
    if nav_items_path.exists():
        raw = json.loads(nav_items_path.read_text(encoding="utf-8"))
        if isinstance(raw, dict):
            category_order["_global"] = raw.get("categoryOrder", [])
    for page in cards:
        config_path = NAV_DIR / page / "sites.json"
        if config_path.exists():
            data = json.loads(config_path.read_text(encoding="utf-8"))
            category_order[page] = data.get("categories", []) if isinstance(data, dict) else []

    OUTPUT_CARDS.write_text(
        "// 分类筛选栏顺序：代码头部配置，页面只负责渲染\n"
        + "window.NAV_CATEGORY_ORDER = "
        + json.dumps(category_order, ensure_ascii=False, indent=2)
        + ";\n\n"
        + "window.NAV_CARDS = "
        + json.dumps(cards, ensure_ascii=False, indent=2)
        + ";\n",
        encoding="utf-8",
    )

    OUTPUT_NAV_ITEMS.write_text(
        "window.NAV_ITEMS = "
        + json.dumps(nav_items, ensure_ascii=False, indent=2)
        + ";\n",
        encoding="utf-8",
    )

    codes = qr_codes()
    OUTPUT_QR.write_text(
        "window.QRCODES = " + json.dumps(codes, ensure_ascii=False, indent=2) + ";\n",
        encoding="utf-8",
    )

    print(f"生成 {OUTPUT_TOOLS.relative_to(ROOT)}：{len(tools)} 项")
    print(f"生成 {OUTPUT_QR.relative_to(ROOT)}：{len(codes)} 张二维码")
    print(f"生成 {OUTPUT_CARDS.relative_to(ROOT)}：{len(cards)} 个导航页")
    for page, items in cards.items():
        print(f"  - {page}: {len(items)} 项")


if __name__ == "__main__":
    main()
