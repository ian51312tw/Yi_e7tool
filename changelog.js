const THEME_STORAGE_KEY = "e7-theme";

function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
  const toggle = document.getElementById("theme-toggle");
  if (toggle) toggle.setAttribute("aria-pressed", String(theme === "dark"));
}

function initThemeToggle() {
  const toggle = document.getElementById("theme-toggle");
  if (!toggle) return;

  const saved = localStorage.getItem(THEME_STORAGE_KEY) || "light";
  applyTheme(saved);

  toggle.addEventListener("click", () => {
    const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    localStorage.setItem(THEME_STORAGE_KEY, next);
    applyTheme(next);
  });
}

// 綱要：把每個類型跟項目數彙整成一行，例如「新增角色 30項、功能 4項」
function summarizeVersion(version) {
  return (version.entries || [])
    .map((group) => `${group.type} ${(group.items || []).length}項`)
    .join("、");
}

function renderChangelog(versions) {
  const container = document.getElementById("changelog-list");
  container.innerHTML = "";

  if (versions.length === 0) {
    container.innerHTML = '<p class="news-empty">目前沒有更新紀錄</p>';
    return;
  }

  const ordered = [...versions].sort((a, b) => b.date.localeCompare(a.date));

  for (const version of ordered) {
    const block = document.createElement("div");
    block.className = "changelog-version";

    const header = document.createElement("button");
    header.type = "button";
    header.className = "changelog-version-header";
    header.setAttribute("aria-expanded", "false");

    const tag = document.createElement("span");
    tag.className = "changelog-version-tag";
    tag.textContent = version.version;

    const date = document.createElement("span");
    date.className = "changelog-version-date";
    date.textContent = version.date;

    const summary = document.createElement("span");
    summary.className = "changelog-version-summary";
    summary.textContent = summarizeVersion(version);

    const caret = document.createElement("span");
    caret.className = "changelog-version-caret";
    caret.textContent = "›";

    header.appendChild(tag);
    header.appendChild(date);
    header.appendChild(summary);
    header.appendChild(caret);

    const body = document.createElement("div");
    body.className = "changelog-version-body hidden";

    for (const group of version.entries || []) {
      const groupEl = document.createElement("div");
      groupEl.className = "changelog-group";

      const typeEl = document.createElement("div");
      typeEl.className = "changelog-type";
      typeEl.textContent = group.type;
      groupEl.appendChild(typeEl);

      const list = document.createElement("ul");
      list.className = "changelog-items";
      for (const item of group.items || []) {
        const li = document.createElement("li");
        li.textContent = item;
        list.appendChild(li);
      }
      groupEl.appendChild(list);
      body.appendChild(groupEl);
    }

    header.addEventListener("click", () => {
      const expanded = header.getAttribute("aria-expanded") === "true";
      header.setAttribute("aria-expanded", String(!expanded));
      body.classList.toggle("hidden", expanded);
      block.classList.toggle("expanded", !expanded);
    });

    block.appendChild(header);
    block.appendChild(body);
    container.appendChild(block);
  }
}

async function init() {
  initThemeToggle();
  try {
    const versions = await (await fetch("data/changelog.json")).json();
    renderChangelog(Array.isArray(versions) ? versions : []);
  } catch (err) {
    document.getElementById("changelog-list").innerHTML = '<p class="news-empty">讀取更新日誌失敗</p>';
    console.error(err);
  }
}

init();
