#!/usr/bin/env python3
"""Generate static GitHub data for the site using the Actions token."""

import json
import os
import sys
import time
import urllib.error
import urllib.request
from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import datetime, timezone
from pathlib import Path

OWNER = "ylqcxwl"
API = "https://api.github.com"
ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / "JS" / "github-data.js"
TOKEN = os.environ.get("GITHUB_TOKEN") or os.environ.get("GH_TOKEN")


def fetch(path, attempts=3):
    headers = {
        "Accept": "application/vnd.github+json",
        "User-Agent": "ylqcxwl.github.io-data-generator",
    }
    if TOKEN:
        headers["Authorization"] = f"Bearer {TOKEN}"
    request = urllib.request.Request(API + path, headers=headers)
    last_error = None
    for attempt in range(attempts):
        try:
            with urllib.request.urlopen(request, timeout=25) as response:
                return json.load(response)
        except Exception as error:  # noqa: BLE001 - network errors are retried
            last_error = error
            if attempt < attempts - 1:
                time.sleep(1 + attempt)
    raise last_error


def graphql(query, variables=None):
    if not TOKEN:
        return {}
    headers = {
        "Accept": "application/vnd.github+json",
        "Content-Type": "application/json",
        "Authorization": f"Bearer {TOKEN}",
        "User-Agent": "ylqcxwl.github.io-data-generator",
    }
    payload = json.dumps({"query": query, "variables": variables or {}}).encode("utf-8")
    request = urllib.request.Request(API + "/graphql", data=payload, headers=headers, method="POST")
    last_error = None
    for attempt in range(3):
        try:
            with urllib.request.urlopen(request, timeout=25) as response:
                result = json.load(response)
            if result.get("errors"):
                raise RuntimeError(result["errors"])
            return result.get("data") or {}
        except Exception as error:  # noqa: BLE001
            last_error = error
            if attempt < 2:
                time.sleep(1 + attempt)
    raise last_error


def fetch_star_lists():
    query = """
    query($login: String!) {
      user(login: $login) {
        lists(first: 100) {
          nodes {
            name
            slug
            isPrivate
            items(first: 100) {
              nodes {
                ... on Repository {
                  nameWithOwner
                }
              }
            }
          }
        }
      }
    }
    """
    try:
        data = graphql(query, {"login": OWNER})
    except Exception as error:  # noqa: BLE001
        print(f"star lists failed: {error}", file=sys.stderr)
        return []
    nodes = ((data.get("user") or {}).get("lists") or {}).get("nodes") or []
    lists = []
    for item in nodes:
        if not isinstance(item, dict):
            continue
        repos = []
        for repo in (item.get("items") or {}).get("nodes") or []:
            if isinstance(repo, dict) and repo.get("nameWithOwner"):
                repos.append(repo["nameWithOwner"])
        lists.append({
            "name": item.get("name") or "",
            "slug": item.get("slug") or "",
            "isPrivate": bool(item.get("isPrivate")),
            "repos": repos,
        })
    return lists


def slim_repo(repo):
    return {
        "name": repo.get("name", ""),
        "full_name": repo.get("full_name", ""),
        "html_url": repo.get("html_url", ""),
        "description": repo.get("description") or "",
        "stargazers_count": repo.get("stargazers_count", 0),
        "language": repo.get("language") or "",
        "updated_at": repo.get("updated_at") or "",
        "private": bool(repo.get("private")),
    }


def slim_release(release):
    if not isinstance(release, dict):
        return None
    assets = []
    for asset in release.get("assets") or []:
        assets.append({
            "name": asset.get("name") or "",
            "size": asset.get("size") or 0,
            "browser_download_url": asset.get("browser_download_url") or "",
            "content_type": asset.get("content_type") or "",
        })
    return {
        "tag_name": release.get("tag_name") or "",
        "name": release.get("name") or "",
        "html_url": release.get("html_url") or "",
        "prerelease": bool(release.get("prerelease")),
        "draft": bool(release.get("draft")),
        "published_at": release.get("published_at") or "",
        "assets": assets,
    }


def latest_release(full_name):
    try:
        releases = fetch(f"/repos/{full_name}/releases?per_page=10")
        if isinstance(releases, list):
            return next(
                (slim_release(item) for item in releases if isinstance(item, dict) and not item.get("draft")),
                None,
            )
    except Exception as error:  # noqa: BLE001
        print(f"release list failed for {full_name}: {error}", file=sys.stderr)
    try:
        return slim_release(fetch(f"/repos/{full_name}/releases/latest"))
    except Exception:
        return None


def main():
    repos = fetch(f"/users/{OWNER}/repos?per_page=100&sort=updated&type=owner")
    starred = fetch(f"/users/{OWNER}/starred?per_page=100")
    repos = [slim_repo(item) for item in repos if isinstance(item, dict)]
    starred = [slim_repo(item) for item in starred if isinstance(item, dict)]

    star_lists = fetch_star_lists()
    full_names = {item["full_name"] for item in repos + starred if item.get("full_name")}
    release_map = {}
    with ThreadPoolExecutor(max_workers=8) as pool:
        futures = {pool.submit(latest_release, name): name for name in full_names}
        for future in as_completed(futures):
            name = futures[future]
            try:
                release_map[name] = future.result()
            except Exception as error:  # noqa: BLE001
                print(f"release worker failed for {name}: {error}", file=sys.stderr)
                release_map[name] = None

    data = {
        "generatedAt": datetime.now(timezone.utc).isoformat(),
        "owner": OWNER,
        "repos": [{**repo, "latest": release_map.get(repo["full_name"])} for repo in repos],
        "starred": starred,
        "starredReleases": {item["full_name"]: release_map.get(item["full_name"]) for item in starred},
        "starLists": star_lists,
    }
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    OUTPUT.write_text(
        "window.GITHUB_DATA = " + json.dumps(data, ensure_ascii=False, indent=2) + ";\n",
        encoding="utf-8",
    )
    print(
        f"生成 {OUTPUT.relative_to(ROOT)}：{len(repos)} 个仓库、{len(starred)} 个星标、"
        f"{len(full_names)} 份 Release、{len(star_lists)} 个星标清单"
    )


if __name__ == "__main__":
    main()
