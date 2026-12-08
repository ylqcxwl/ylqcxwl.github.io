(() => {
  "use strict";

  const views = Array.from(document.querySelectorAll(".view"));
  let navItems = Array.from(document.querySelectorAll(".nav-item"));
  const validViews = views.map((view) => view.dataset.view);
  let activeView = "home";

  function clearHits() {
    document.querySelectorAll(".search-hit").forEach((el) => {
      el.classList.remove("search-hit");
    });
    const results = document.getElementById("search-results");
    if (results) {
      results.textContent = "";
      results.hidden = true;
    }
    const tiles = document.querySelector(".tiles");
    if (tiles) tiles.hidden = false;
  }

  function showView(name, updateHash = false) {
    if (!validViews.includes(name)) {
      name = "home";
    }

    activeView = name;
    views.forEach((view) => {
      const isActive = view.dataset.view === name;
      view.hidden = !isActive;
      view.classList.toggle("is-active", isActive);
    });

    navItems.forEach((item) => {
      const isActive = item.dataset.view === name;
      item.classList.toggle("is-active", isActive);
      if (isActive) {
        item.setAttribute("aria-current", "page");
      } else {
        item.removeAttribute("aria-current");
      }
    });

    if (updateHash && location.hash !== `#${name}`) {
      history.pushState(null, "", `#${name}`);
    }

    if (name === "github") loadGitHub();
  }

  function clearSearch() {
    const query = document.getElementById("search-query");
    const status = document.getElementById("search-status");
    if (query) query.value = "";
    if (status) status.textContent = "";
    clearHits();
  }

  function goTo(name, keepHits = false) {
    if (!keepHits) clearSearch();
    if (validViews.includes(name)) {
      showView(name, true);
    }
  }

  setupNavItems();
  setupQrWidget();

  navItems.forEach((item) => {
    item.addEventListener("click", () => goTo(item.dataset.view));
  });

  document.querySelectorAll("[data-go]").forEach((button) => {
    button.addEventListener("click", () => goTo(button.dataset.go));
  });

  document.querySelectorAll('a[href^="#"]').forEach((link) => {
    link.addEventListener("click", (event) => {
      const name = link.getAttribute("href").slice(1);
      if (!validViews.includes(name)) return;
      event.preventDefault();
      goTo(name);
    });
  });

  window.addEventListener("hashchange", () => {
    clearSearch();
    showView(location.hash.slice(1));
  });

  const form = document.getElementById("site-search");
  const query = document.getElementById("search-query");
  const engine = document.getElementById("search-engine");
  const status = document.getElementById("search-status");
  const results = document.getElementById("search-results");
  const menu = document.getElementById("engine-menu");
  const engineToggle = document.getElementById("engine-toggle");
  const badge = document.getElementById("search-engine-badge");
  const tiles = document.querySelector(".tiles");
  const engines = {
    baidu: "https://www.baidu.com/s?wd=%s",
    bing: "https://www.bing.com/search?q=%s",
    google: "https://www.google.com/search?q=%s",
    github: "https://github.com/search?q=%s",
    bilibili: "https://search.bilibili.com/all?keyword=%s",
  };

  function closeMenu() {
    menu.hidden = true;
    engineToggle.setAttribute("aria-expanded", "false");
  }

  function syncEngineUI() {
    const chip = menu.querySelector(`.engine-chip[data-engine="${engine.value}"]`);
    const img = chip?.querySelector(".engine-ico-img");
    badge.textContent = "";
    if (img) {
      const badgeImg = document.createElement("img");
      badgeImg.className = "engine-badge-img";
      badgeImg.src = img.getAttribute("src");
      badgeImg.alt = "";
      badge.appendChild(badgeImg);
      badge.style.background = "#fff";
    } else {
      const icon = chip?.querySelector(".engine-ico");
      badge.textContent = icon?.textContent || "站";
      badge.style.background = icon ? getComputedStyle(icon).color : "var(--accent)";
    }
    menu.querySelectorAll(".engine-chip").forEach((item) => {
      item.classList.toggle("is-active", item.dataset.engine === engine.value);
    });
  }

  engineToggle.addEventListener("click", () => {
    const open = menu.hidden;
    menu.hidden = !open;
    engineToggle.setAttribute("aria-expanded", String(open));
  });

  engineToggle.addEventListener("keydown", (event) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      engineToggle.click();
    }
  });

  menu.addEventListener("click", (event) => {
    const chip = event.target.closest(".engine-chip");
    if (!chip) return;
    engine.value = chip.dataset.engine;
    syncEngineUI();
    closeMenu();
    query.focus();
  });

  document.addEventListener("click", (event) => {
    if (!engineToggle.contains(event.target) && !menu.contains(event.target)) closeMenu();
  });

  engine.addEventListener("change", () => {
    syncEngineUI();
    if (engine.value === "site") runSiteSearch();
    else clearHits();
  });
  syncEngineUI();

  function runSiteSearch() {
    const term = query.value.trim();
    clearHits();
    if (!term) {
      status.textContent = "";
      return;
    }

    const needle = term.toLocaleLowerCase("zh-CN");
    const entries = Array.from(
      document.querySelectorAll(".link-list a, .tool-card, .app-card")
    ).map((card) => {
      const view = card.closest(".view");
      const viewName = view ? view.dataset.view : "home";
      const label = navItems.find((item) => item.dataset.view === viewName)?.textContent.trim() || "首页";
      const title = card.querySelector("strong")?.textContent.trim() || card.textContent.trim().slice(0, 24);
      const descEl = card.querySelector("small") || (card.matches(".link-list a") ? card.querySelector("span") : null);
      const desc = descEl?.textContent.trim() || "";
      const href = card.getAttribute("href") || "";
      const sourceIcon = card.querySelector(".tool-icon")
        || card.querySelector(".engine-ico-img")
        || card.querySelector(".link-icon img")
        || card.querySelector(".app-icon img");
      const iconSrc = href && /github\.com/i.test(href)
        ? "imgs/engines/github.png"
        : (sourceIcon?.getAttribute("src") || "favicon.ico");
      return {
        label, title, desc, iconSrc,
        href: href || `#${viewName}`,
        target: card.target || "",
        rel: card.rel || "",
        keywords: card.dataset.keywords || "",
        internal: !href || href.startsWith("#"),
      };
    });

    // GitHub 仓库数据按需加载，加载完自动重跑一次站内搜索
    if (!githubState.repos && !githubState.starred.length) {
      if (!githubState.autoRequested) {
        githubState.autoRequested = true;
        status.textContent = "正在加载 GitHub 仓库…";
        loadGitHub().then(() => {
          if (engine.value === "site" && query.value.trim()) runSiteSearch();
        });
        return;
      }
    } else {
      const seen = new Set();
      [...(githubState.repos || []), ...(githubState.starred || [])].forEach((repo) => {
        if (!repo || !repo.full_name || seen.has(repo.full_name)) return;
        seen.add(repo.full_name);
        entries.push({
          label: "GitHub",
          title: repo.name,
          desc: [repo.description, `★ ${repo.stargazers_count || 0}`].filter(Boolean).join(" · "),
          href: repo.html_url || `https://github.com/${repo.full_name}`,
          iconSrc: "imgs/engines/github.png",
          target: "_blank",
          rel: "noopener noreferrer",
          keywords: `${repo.name} ${repo.full_name} ${repo.language || ""} ${repo.description || ""} GitHub 仓库 星标`.trim(),
          internal: false,
        });
      });
    }

    const hits = entries.filter((entry) =>
      `${entry.title} ${entry.label} ${entry.desc} ${entry.keywords}`
        .toLocaleLowerCase("zh-CN")
        .includes(needle)
    );

    if (!hits.length) {
      status.textContent = "本站没有匹配内容，可以试试百度、B站、GitHub 等搜索引擎。";
      return;
    }

    status.textContent = `找到 ${hits.length} 个结果，显示在下方。`;
    results.hidden = false;
    tiles.hidden = true;

    hits.forEach((entry) => {
      const item = document.createElement("a");
      item.className = "result-card";
      item.href = entry.href;
      if (entry.internal) {
        item.addEventListener("click", (event) => {
          event.preventDefault();
          goTo(entry.href.slice(1));
        });
      } else {
        if (entry.target) item.target = entry.target;
        if (entry.rel) item.rel = entry.rel;
      }

      const icon = document.createElement("span");
      icon.className = "result-icon";
      const initial = entry.title.charAt(0) || "结";
      if (entry.iconSrc) {
        const img = document.createElement("img");
        img.className = "result-icon-img";
        img.src = entry.iconSrc;
        img.alt = "";
        img.addEventListener("error", () => {
          icon.textContent = initial;
        });
        icon.appendChild(img);
      } else {
        icon.textContent = initial;
      }

      const text = document.createElement("span");
      text.className = "result-text";
      const strong = document.createElement("strong");
      strong.textContent = entry.title;
      const small = document.createElement("small");
      small.textContent = [entry.label, entry.desc].filter(Boolean).join(" · ");
      text.append(strong, small);

      item.append(icon, text);
      results.appendChild(item);
    });
  }

  query.addEventListener("input", () => {
    if (engine.value === "site") runSiteSearch();
    else clearHits();
  });

  query.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      form.requestSubmit();
    }
  });

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const term = query.value.trim();

    if (!term) {
      query.focus();
      return;
    }

    if (engine.value !== "site") {
      const base = engines[engine.value] || engines.bing;
      window.open(base.replace("%s", encodeURIComponent(term)), "_blank", "noopener");
      return;
    }

    runSiteSearch();
  });

  function setupGalleryLightbox() {
    const overlay = document.createElement("div");
    overlay.className = "lightbox";
    overlay.hidden = true;
    overlay.setAttribute("role", "dialog");
    overlay.setAttribute("aria-modal", "true");
    overlay.setAttribute("aria-label", "图片预览");

    const close = document.createElement("button");
    close.type = "button";
    close.className = "lightbox-close";
    close.setAttribute("aria-label", "关闭图片预览");
    close.textContent = "×";

    const figure = document.createElement("figure");
    const img = document.createElement("img");
    const caption = document.createElement("figcaption");
    figure.append(img, caption);
    overlay.append(close, figure);
    document.body.appendChild(overlay);

    const open = (source) => {
      img.src = source.getAttribute("src");
      img.alt = source.alt || "";
      const text = source.closest("figure")?.querySelector("figcaption")?.textContent.trim();
      caption.textContent = text || source.alt || "";
      overlay.hidden = false;
      close.focus();
    };

    const hide = () => {
      overlay.hidden = true;
      img.removeAttribute("src");
    };

    document.addEventListener("click", (event) => {
      const source = event.target.closest(".gallery-grid .photo > img");
      if (source) {
        event.preventDefault();
        open(source);
        return;
      }
      if (!overlay.hidden && (event.target === overlay || event.target.closest(".lightbox-close"))) {
        hide();
      }
    });

    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && !overlay.hidden) hide();
    });
  }

  const GH_USER = "ylqcxwl";
  const GH_CACHE_KEY = "ylqcxwl-github-cache-v2";
  const githubState = {
    repos: null,
    starred: [],
    starredReleases: {},
    starredReleaseAttempts: {},
    starLists: [],
    filter: "all",
    starredFilter: "all",
    loading: false,
    starredLoading: false,
    autoRequested: false,
  };

  async function ghFetch(path) {
    const response = await fetch(`https://api.github.com${path}`, {
      headers: { Accept: "application/vnd.github+json" },
    });
    if (!response.ok) throw new Error(`GitHub API ${response.status}`);
    return response.json();
  }

  async function ghLatestRelease(fullName) {
    try {
      const releases = await ghFetch(`/repos/${fullName}/releases?per_page=10`);
      if (Array.isArray(releases)) {
        return releases.find((release) => !release.draft) || null;
      }
    } catch (_) {
      /* 继续尝试 latest 接口 */
    }
    try {
      return await ghFetch(`/repos/${fullName}/releases/latest`);
    } catch (_) {
      return null;
    }
  }

  const assetPopover = document.createElement("div");
  assetPopover.className = "github-asset-popover";
  assetPopover.setAttribute("role", "menu");
  assetPopover.setAttribute("aria-label", "Release 下载文件");
  document.body.appendChild(assetPopover);
  let assetPopoverTimer = 0;
  let assetPopoverOwner = null;

  function hideAssetPopover() {
    window.clearTimeout(assetPopoverTimer);
    if (assetPopoverOwner) assetPopoverOwner.setAttribute("aria-expanded", "false");
    assetPopover.classList.remove("is-open");
    assetPopoverOwner = null;
  }

  function scheduleHideAssetPopover() {
    window.clearTimeout(assetPopoverTimer);
    assetPopoverTimer = window.setTimeout(hideAssetPopover, 180);
  }

  function showAssetPopover(trigger, assets) {
    window.clearTimeout(assetPopoverTimer);
    assetPopover.textContent = "";
    assets.forEach((asset) => {
      const link = document.createElement("a");
      link.href = asset.browser_download_url;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.setAttribute("role", "menuitem");
      const name = document.createElement("span");
      name.textContent = asset.name || "下载文件";
      const size = document.createElement("small");
      size.textContent = asset.size ? `${(asset.size / 1024 / 1024).toFixed(1)} MB` : "";
      link.append(name, size);
      assetPopover.appendChild(link);
    });
    if (assetPopoverOwner && assetPopoverOwner !== trigger) {
      assetPopoverOwner.setAttribute("aria-expanded", "false");
    }
    assetPopoverOwner = trigger;
    trigger.setAttribute("aria-expanded", "true");
    assetPopover.classList.add("is-open");

    const rect = trigger.getBoundingClientRect();
    const width = assetPopover.offsetWidth;
    const height = assetPopover.offsetHeight;
    const left = Math.max(12, Math.min(rect.left, window.innerWidth - width - 12));
    let top = rect.bottom + 6;
    if (top + height > window.innerHeight - 12) top = rect.top - height - 6;
    if (top < 12) top = 12;
    assetPopover.style.left = `${left}px`;
    assetPopover.style.top = `${top}px`;
  }

  function bindAssetPopover(trigger, assets) {
    trigger.addEventListener("mouseenter", () => showAssetPopover(trigger, assets));
    trigger.addEventListener("focus", () => showAssetPopover(trigger, assets));
    trigger.addEventListener("mouseleave", scheduleHideAssetPopover);
    trigger.addEventListener("blur", scheduleHideAssetPopover);
    trigger.addEventListener("click", (event) => {
      event.preventDefault();
      if (assetPopoverOwner === trigger && assetPopover.classList.contains("is-open")) hideAssetPopover();
      else showAssetPopover(trigger, assets);
    });
  }

  assetPopover.addEventListener("mouseenter", () => window.clearTimeout(assetPopoverTimer));
  assetPopover.addEventListener("focusin", () => window.clearTimeout(assetPopoverTimer));
  assetPopover.addEventListener("mouseleave", hideAssetPopover);
  assetPopover.addEventListener("focusout", scheduleHideAssetPopover);
  document.addEventListener("scroll", (event) => {
    if (assetPopover.contains(event.target)) return;
    hideAssetPopover();
  }, true);
  window.addEventListener("resize", hideAssetPopover);
  document.addEventListener("click", (event) => {
    if (!assetPopoverOwner) return;
    if (assetPopover.contains(event.target) || assetPopoverOwner.contains(event.target)) return;
    hideAssetPopover();
  });

  function syncStarredFilterOptions() {
    const select = document.getElementById("github-starred-filter");
    if (!select) return;
    if (githubState.filter !== "my-stars") {
      select.hidden = true;
      return;
    }
    select.hidden = false;
    const current = githubState.starredFilter || "all";
    const languages = [...new Set(githubState.starred.map((repo) => repo.language || "其他"))]
      .sort((a, b) => a.localeCompare(b, "zh-CN"));
    const starLists = Array.isArray(githubState.starLists) ? githubState.starLists : [];
    const valid = current === "all" || current === "with-release" || current === "without-release"
      || languages.some((language) => current === `lang:${language}`)
      || starLists.some((list) => current === `list:${list.slug}`);
    if (!valid) githubState.starredFilter = "all";

    select.textContent = "";
    const groups = [];
    if (starLists.length) {
      const listGroup = document.createElement("optgroup");
      listGroup.label = "清单";
      starLists.forEach((list) => {
        const option = document.createElement("option");
        option.value = `list:${list.slug}`;
        option.textContent = `${list.name}（${list.repos.length}）`;
        listGroup.appendChild(option);
      });
      groups.push(listGroup);
    }
    const languageGroup = document.createElement("optgroup");
    languageGroup.label = "语言";
    languages.forEach((language) => {
      const option = document.createElement("option");
      option.value = `lang:${language}`;
      option.textContent = language;
      languageGroup.appendChild(option);
    });
    groups.push(languageGroup);
    const stateGroup = document.createElement("optgroup");
    stateGroup.label = "状态";
    [["all", "全部"], ["with-release", "有 Release"], ["without-release", "无 Release"]].forEach(([value, label]) => {
      const option = document.createElement("option");
      option.value = value;
      option.textContent = label;
      stateGroup.appendChild(option);
    });
    groups.push(stateGroup);
    select.append(...groups);
    select.value = githubState.starredFilter;
  }

  function renderGitHub() {
    const grid = document.getElementById("github-grid");
    const status = document.getElementById("github-status");
    if (!grid || !status) return;
    syncStarredFilterOptions();

    let repos = githubState.repos || [];
    if (githubState.filter === "starred") {
      repos = repos.filter((repo) => repo.stargazers_count > 0);
    } else if (githubState.filter === "my-stars") {
      repos = githubState.starred.map((repo) => ({
        ...repo,
        latest: githubState.starredReleases[repo.full_name] || null,
      }));
      const selected = githubState.starredFilter;
      if (selected === "with-release") {
        repos = repos.filter((repo) => repo.latest);
      } else if (selected === "without-release") {
        repos = repos.filter((repo) => !repo.latest);
      } else if (selected.startsWith("lang:")) {
        const language = selected.slice(5);
        repos = repos.filter((repo) => (repo.language || "其他") === language);
      } else if (selected.startsWith("list:")) {
        const slug = selected.slice(5);
        const list = (githubState.starLists || []).find((item) => item.slug === slug);
        const names = new Set((list?.repos) || []);
        repos = repos.filter((repo) => names.has(repo.full_name));
      }
    }

    grid.textContent = "";
    repos.forEach((repo) => {
      const card = document.createElement("article");
      card.className = "github-card";

      const head = document.createElement("div");
      head.className = "github-card-head";
      const icon = document.createElement("img");
      icon.className = "github-card-icon";
      icon.src = "imgs/engines/github.png";
      icon.alt = "";
      const title = document.createElement("a");
      title.className = "github-card-title";
      title.href = repo.html_url;
      title.target = "_blank";
      title.rel = "noopener noreferrer";
      title.textContent = repo.name;
      if (repo.private) {
        const badge = document.createElement("span");
        badge.className = "github-private";
        badge.textContent = "私有";
        head.append(icon, title, badge);
      } else {
        head.append(icon, title);
      }

      const desc = document.createElement("p");
      desc.className = "github-card-desc";
      desc.textContent = repo.description || "暂无描述";

      const meta = document.createElement("div");
      meta.className = "github-card-meta";
      const star = document.createElement("span");
      const starIcon = document.createElement("span");
      starIcon.className = "github-star-icon";
      starIcon.textContent = "★";
      star.append(starIcon, ` ${repo.stargazers_count}`);
      meta.appendChild(star);
      if (repo.language) {
        const lang = document.createElement("span");
        lang.textContent = repo.language;
        meta.appendChild(lang);
      }
      const updated = document.createElement("span");
      updated.textContent = `更新 ${repo.updated_at.slice(0, 10)}`;
      meta.appendChild(updated);

      const release = document.createElement("div");
      release.className = "github-card-release";
      if (repo.latest) {
        const tag = document.createElement("a");
        tag.className = "github-release-tag";
        tag.href = repo.latest.html_url || repo.html_url;
        tag.target = "_blank";
        tag.rel = "noopener noreferrer";
        tag.textContent = repo.latest.tag_name || "Release";
        tag.title = "打开 Release 页面";
        release.appendChild(tag);

        const assets = Array.isArray(repo.latest.assets) ? repo.latest.assets : [];
        const preferred = assets.filter((asset) =>
          /\.(apk|exe|msi|dmg|zip|7z|rar|tar\.gz|tgz|AppImage|deb|rpm|jar)$/i.test(asset.name || "")
        );
        const downloads = (preferred.length ? preferred : assets).filter((asset) => asset.browser_download_url);
        if (downloads.length === 1) {
          const link = document.createElement("a");
          link.href = downloads[0].browser_download_url;
          link.target = "_blank";
          link.rel = "noopener noreferrer";
          link.textContent = "下载";
          release.appendChild(link);
        } else if (downloads.length > 1) {
          const trigger = document.createElement("button");
          trigger.type = "button";
          trigger.className = "github-assets-trigger";
          trigger.textContent = `下载（${downloads.length} 个文件）`;
          trigger.setAttribute("aria-haspopup", "menu");
          trigger.setAttribute("aria-expanded", "false");
          bindAssetPopover(trigger, downloads);
          release.appendChild(trigger);
        }
      } else {
        const none = document.createElement("span");
        none.className = "github-no-release";
        none.textContent = "暂无 Release";
        release.appendChild(none);
      }

      card.append(head, desc, meta, release);
      grid.appendChild(card);
    });

    status.textContent = `共 ${repos.length} 个仓库`;
  }

  async function loadGitHub(force = false) {
    if (githubState.loading) return;
    const status = document.getElementById("github-status");
    if (!status) return;
    if (githubState.repos && !force) {
      renderGitHub();
      return;
    }

    const staticData = window.GITHUB_DATA;
    if (staticData && Array.isArray(staticData.repos)) {
      githubState.repos = staticData.repos;
      githubState.starred = staticData.starred || [];
      githubState.starredReleases = staticData.starredReleases || {};
      githubState.starredReleaseAttempts = {};
      githubState.starLists = staticData.starLists || [];
      renderGitHub();
      const generated = staticData.generatedAt
        ? new Date(staticData.generatedAt).toLocaleString("zh-CN", { hour12: false })
        : "";
      if (generated) status.textContent += ` · 数据更新于 ${generated}`;
      return;
    }

    githubState.loading = true;
    status.textContent = "正在加载仓库…";
    let cached = null;
    try {
      cached = JSON.parse(localStorage.getItem(GH_CACHE_KEY) || "null");
    } catch (_) {
      cached = null;
    }

    try {
      if (!force && cached && cached.repos && Date.now() - cached.time < 30 * 60 * 1000) {
        githubState.repos = cached.repos;
        githubState.starred = cached.starred || [];
        githubState.starredReleases = cached.starredReleases || {};
        githubState.starredReleaseAttempts = cached.starredReleaseAttempts || {};
      } else {
        const [reposRes, starredRes] = await Promise.allSettled([
          ghFetch(`/users/${GH_USER}/repos?per_page=100&sort=updated&type=owner`),
          ghFetch(`/users/${GH_USER}/starred?per_page=100`),
        ]);
        if (reposRes.status !== "fulfilled" && starredRes.status !== "fulfilled") {
          throw reposRes.reason || starredRes.reason;
        }
        const repos = reposRes.status === "fulfilled" ? reposRes.value : cached?.repos || [];
        const starred = starredRes.status === "fulfilled" ? starredRes.value : cached?.starred || [];
        githubState.starred = starred;
        githubState.starredReleases = cached?.starredReleases || {};
        githubState.starredReleaseAttempts = cached?.starredReleaseAttempts || {};

        const releases = {};
        await Promise.all(
          repos.map(async (repo) => {
            try {
              releases[repo.name] = await ghLatestRelease(`${GH_USER}/${repo.name}`);
            } catch (_) {
              releases[repo.name] = null;
            }
          })
        );
        githubState.repos = repos.map((repo) => ({ ...repo, latest: releases[repo.name] }));
        try {
          localStorage.setItem(
            GH_CACHE_KEY,
            JSON.stringify({
              time: Date.now(),
              repos: githubState.repos,
              starred: githubState.starred,
              starredReleases: githubState.starredReleases,
              starredReleaseAttempts: githubState.starredReleaseAttempts,
            })
          );
        } catch (_) {
          /* 忽略存储配额错误 */
        }
      }
      renderGitHub();
    } catch (error) {
      if (cached?.repos) {
        githubState.repos = cached.repos;
        githubState.starred = cached.starred || [];
        githubState.starredReleases = cached.starredReleases || {};
        githubState.starredReleaseAttempts = cached.starredReleaseAttempts || {};
        renderGitHub();
        status.textContent = "接口暂时不可用，显示缓存数据";
      } else {
        status.textContent = "加载失败，请稍后重试。";
      }
      console.error(error);
    } finally {
      githubState.loading = false;
    }
  }

  async function loadStarredReleases(force = false) {
    if (window.GITHUB_DATA && Array.isArray(window.GITHUB_DATA.repos)) return;
    if (githubState.starredLoading || !githubState.starred.length) return;
    const retryAfter = 5 * 60 * 1000;
    const missing = githubState.starred.filter((repo) => {
      if (githubState.starredReleases[repo.full_name]) return false;
      if (force) return true;
      const attemptedAt = githubState.starredReleaseAttempts[repo.full_name] || 0;
      return Date.now() - attemptedAt > retryAfter;
    });
    if (!missing.length) return;

    githubState.starredLoading = true;
    const status = document.getElementById("github-status");
    if (status) status.textContent = "正在加载星标仓库的 Release…";
    for (let index = 0; index < missing.length; index += 10) {
      await Promise.all(
        missing.slice(index, index + 10).map(async (repo) => {
          const fullName = repo.full_name;
          githubState.starredReleases[fullName] = await ghLatestRelease(fullName);
          githubState.starredReleaseAttempts[fullName] = Date.now();
        })
      );
    }
    try {
      localStorage.setItem(
        GH_CACHE_KEY,
        JSON.stringify({
          time: Date.now(),
          repos: githubState.repos,
          starred: githubState.starred,
          starredReleases: githubState.starredReleases,
          starredReleaseAttempts: githubState.starredReleaseAttempts,
        })
      );
    } catch (_) {
      /* 忽略存储配额错误 */
    }
    githubState.starredLoading = false;
    renderGitHub();
  }

  function setupCardFilters() {
    const selectors = {
      home: "#home-tiles .tile",
      resources: "#resources-links li",
      gallery: "#gallery-grid .photo",
      tools: "#tools-grid .tool-card",
      contact: "#contact-cards .app-card",
    };
    const cards = window.NAV_CARDS || {};
    if (Array.isArray(window.TOOLS_DATA)) cards.tools = window.TOOLS_DATA;

    Object.entries(selectors).forEach(([view, selector]) => {
      const container = document.querySelector(`.card-filters[data-filter-for="${view}"]`);
      const items = cards[view] || [];
      if (!container || !items.length) return;

      const present = [...new Set(items.map((item) => item.category || "默认"))];
      if (present.length < 2) return;

      // 顺序由配置文件头部指定，不按卡片里 category 的首次出现顺序
      const orderMap = window.NAV_CATEGORY_ORDER || {};
      const configured = Array.isArray(orderMap[view]) && orderMap[view].length
        ? orderMap[view]
        : (Array.isArray(orderMap._global) ? orderMap._global : []);
      const ordered = [
        ...configured.filter((category) => present.includes(category)),
        ...present.filter((category) => !configured.includes(category)),
      ];

      const all = ["全部", ...ordered];
      container.textContent = "";
      all.forEach((category) => {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "card-filter" + (category === "全部" ? " is-active" : "");
        button.textContent = category;
        button.addEventListener("click", () => {
          container.querySelectorAll(".card-filter").forEach((item) => {
            item.classList.toggle("is-active", item === button);
          });
          document.querySelectorAll(selector).forEach((card) => {
            card.hidden = category !== "全部" && card.dataset.category !== category;
          });
        });
        container.appendChild(button);
      });
    });
  }

  function makeQrIcon(value) {
    const defaultIcon = '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><path d="M14 14h3v3h-3zM19 19h2M14 21h2M21 14h-1"/>';
    if (!value) {
      const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      svg.setAttribute("viewBox", "0 0 24 24");
      svg.setAttribute("aria-hidden", "true");
      svg.innerHTML = defaultIcon;
      return svg;
    }
    if (value.startsWith("<svg")) {
      const wrap = document.createElement("span");
      wrap.className = "qr-item-icon";
      wrap.innerHTML = value;
      return wrap;
    }
    if (value.startsWith("<")) {
      const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      svg.setAttribute("viewBox", "0 0 24 24");
      svg.setAttribute("aria-hidden", "true");
      svg.innerHTML = value;
      return svg;
    }
    const img = document.createElement("img");
    img.src = value;
    img.alt = "";
    return img;
  }

  function setupQrWidget() {
    const widget = document.getElementById("qr-widget");
    const list = document.getElementById("qr-list");
    const preview = document.getElementById("qr-preview");
    if (!widget || !list || !preview) return;

    const codes = Array.isArray(window.QRCODES) ? window.QRCODES : [];
    const img = preview.querySelector("img");
    const label = preview.querySelector("span");
    const trigger = widget.querySelector(".qr-btn");

    const show = (code) => {
      img.src = code.img;
      img.alt = `${code.name} 二维码`;
      img.hidden = false;
      label.textContent = code.name;
    };

    list.textContent = "";
    if (!codes.length) {
      const empty = document.createElement("span");
      empty.className = "qr-empty";
      empty.textContent = "暂无二维码，把图片放进 nav/qrcode/";
      list.appendChild(empty);
      img.hidden = true;
      label.textContent = "暂无二维码";
      return;
    }

    codes.forEach((code, index) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "qr-item" + (index === 0 ? " is-preview" : "");
      button.setAttribute("role", "menuitem");
      const icon = makeQrIcon(code.icon);
      const label = document.createElement("span");
      label.textContent = code.name;
      button.append(icon, label);
      button.dataset.url = code.url;
      button.addEventListener("mouseenter", () => {
        list.querySelectorAll(".qr-item").forEach((item) => item.classList.remove("is-preview"));
        button.classList.add("is-preview");
        show(code);
      });
      button.addEventListener("focus", () => {
        list.querySelectorAll(".qr-item").forEach((item) => item.classList.remove("is-preview"));
        button.classList.add("is-preview");
        show(code);
      });
      button.addEventListener("click", () => {
        window.location.href = code.url;
      });
      list.appendChild(button);
    });

    show(codes[0]);
    widget.addEventListener("mouseenter", () => trigger?.setAttribute("aria-expanded", "true"));
    widget.addEventListener("mouseleave", () => trigger?.setAttribute("aria-expanded", "false"));
  }

  function setupNavItems() {
    const container = document.querySelector(".nav");
    const items = Array.isArray(window.NAV_ITEMS) ? window.NAV_ITEMS : [];
    if (!container || !items.length) return;

    const usable = items.filter((item) => item && item.enabled !== false && validViews.includes(item.view));
    if (!usable.length) return;

    container.textContent = "";
    usable.forEach((item) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "nav-item";
      button.dataset.view = item.view;
      const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      svg.setAttribute("viewBox", "0 0 24 24");
      svg.setAttribute("aria-hidden", "true");
      svg.innerHTML = item.svg || "";
      const label = document.createElement("span");
      label.textContent = item.label || item.view;
      button.append(svg, label);
      container.appendChild(button);
    });
    navItems = Array.from(container.querySelectorAll(".nav-item"));
  }

  function setupGitHubFilters() {
    document.querySelectorAll(".github-filter").forEach((button) => {
      button.addEventListener("click", () => {
        githubState.filter = button.dataset.filter;
        document.querySelectorAll(".github-filter").forEach((item) => {
          item.classList.toggle("is-active", item === button);
        });
        renderGitHub();
        if (githubState.filter === "my-stars") loadStarredReleases(true);
      });
    });
    const starredSelect = document.getElementById("github-starred-filter");
    if (starredSelect) {
      starredSelect.addEventListener("change", () => {
        githubState.starredFilter = starredSelect.value;
        renderGitHub();
      });
    }
  }

  function cardIcon(item, fallback) {
    const wrap = document.createElement("span");
    if (item.icon) {
      const img = document.createElement("img");
      img.src = item.icon;
      img.alt = "";
      img.loading = "lazy";
      img.addEventListener("error", () => {
        img.remove();
        wrap.textContent = item.badge || fallback;
      });
      wrap.appendChild(img);
    } else {
      wrap.textContent = item.badge || fallback;
    }
    return wrap;
  }

  function renderNavCards() {
    const data = window.NAV_CARDS || {};

    const home = document.getElementById("home-tiles");
    if (home && Array.isArray(data.home)) {
      home.textContent = "";
      data.home.forEach((item) => {
        const a = document.createElement("a");
        a.className = "tile";
        a.dataset.category = item.category || "默认";
        a.href = item.url || "#home";
        a.dataset.keywords = `${item.name} ${item.desc || ""}`;
        let icon;
        const navIcon = item.navIcon && document.querySelector(`.nav-item[data-view="${item.navIcon}"] svg`);
        if (navIcon) {
          icon = document.createElement("span");
          icon.appendChild(navIcon.cloneNode(true));
        } else {
          icon = cardIcon(item, item.badge || item.name.charAt(0));
        }
        icon.className = "tile-icon";
        const text = document.createElement("span");
        text.className = "tile-text";
        const strong = document.createElement("strong");
        strong.textContent = item.name;
        const small = document.createElement("small");
        small.textContent = item.desc || "";
        text.append(strong, small);
        a.append(icon, text);
        home.appendChild(a);
      });
    }

    const resources = document.getElementById("resources-links");
    if (resources && Array.isArray(data.resources)) {
      resources.textContent = "";
      data.resources.forEach((item) => {
        const li = document.createElement("li");
        li.dataset.category = item.category || "默认";
        const a = document.createElement("a");
        a.href = item.url || "#resources";
        a.target = "_blank";
        a.rel = "noopener noreferrer";
        const icon = cardIcon(item, item.name.charAt(0));
        icon.className = "link-icon";
        const text = document.createElement("span");
        text.className = "link-text";
        const strong = document.createElement("strong");
        strong.textContent = item.name;
        const span = document.createElement("span");
        span.className = "link-desc";
        span.textContent = item.desc || "";
        text.append(strong, span);
        a.append(icon, text);
        li.appendChild(a);
        resources.appendChild(li);
      });
    }

    const gallery = document.getElementById("gallery-grid");
    if (gallery && Array.isArray(data.gallery)) {
      gallery.textContent = "";
      data.gallery.forEach((item) => {
        const figure = document.createElement("figure");
        figure.className = "photo";
        figure.dataset.category = item.category || "默认";
        if (item.img) {
          const img = document.createElement("img");
          img.src = item.img;
          img.alt = item.name;
          img.loading = "lazy";
          img.decoding = "async";
          figure.appendChild(img);
        }
        const caption = document.createElement("figcaption");
        const captionIcon = cardIcon(item, "图");
        captionIcon.className = "gallery-card-icon";
        caption.appendChild(captionIcon);
        const captionText = document.createTextNode([item.name, item.desc].filter(Boolean).join(" · "));
        caption.appendChild(captionText);
        figure.appendChild(caption);
        gallery.appendChild(figure);
      });
    }

    const contact = document.getElementById("contact-cards");
    if (contact && Array.isArray(data.contact)) {
      contact.textContent = "";
      data.contact.forEach((item) => {
        const a = document.createElement("a");
        a.className = "app-card";
        a.dataset.category = item.category || "默认";
        a.href = item.url || "#contact";
        if (/^https?:\/\//i.test(a.href)) {
          a.target = "_blank";
          a.rel = "noopener noreferrer";
        }
        const icon = cardIcon(item, item.name.charAt(0));
        icon.className = "app-icon";
        const text = document.createElement("span");
        const strong = document.createElement("strong");
        strong.textContent = item.name;
        const small = document.createElement("small");
        small.textContent = item.desc || "";
        text.append(strong, small);
        a.append(icon, text);
        contact.appendChild(a);
      });
    }
  }

  function renderTools() {
    const grid = document.getElementById("tools-grid");
    const empty = document.getElementById("tools-empty");
    if (!grid) return;

    const data = Array.isArray(window.TOOLS_DATA) ? window.TOOLS_DATA : [];
    grid.textContent = "";
    empty.hidden = data.length > 0;

    data.forEach((item) => {
      if (!item || !item.name || !item.url) return;
      const external = /^https?:\/\//i.test(item.url);
      const card = document.createElement("a");
      card.className = "tool-card";
      card.dataset.category = item.category || "默认";
      card.href = item.url;
      card.target = "_blank";
      card.rel = "noopener noreferrer";

      const wrap = document.createElement("span");
      wrap.className = "tool-icon-wrap";

      const fallback = document.createElement("span");
      fallback.className = "tool-fallback";
      fallback.textContent = item.name.trim().charAt(0) || "工";
      wrap.appendChild(fallback);

      const iconUrl = item.icon || "favicon.ico";
      if (iconUrl) {
        const img = document.createElement("img");
        img.className = "tool-icon";
        img.src = iconUrl;
        img.alt = "";
        img.loading = "lazy";
        img.decoding = "async";
        img.addEventListener("load", () => {
          img.classList.add("is-loaded");
          fallback.style.visibility = "hidden";
        });
        img.addEventListener("error", () => img.remove());
        wrap.appendChild(img);
      }

      const text = document.createElement("span");
      const title = document.createElement("strong");
      title.textContent = item.name;
      const desc = document.createElement("small");
      desc.textContent = item.desc || (external ? new URL(item.url).hostname : "本地工具");
      text.append(title, desc);

      card.append(wrap, text);
      grid.appendChild(card);
    });
  }

  renderNavCards();
  setupGitHubFilters();
  setupGalleryLightbox();
  renderTools();
  setupCardFilters();
  showView(location.hash.slice(1) || activeView);
})();
