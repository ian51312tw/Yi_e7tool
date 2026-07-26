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

    const header = document.createElement("div");
    header.className = "changelog-version-header";
    header.innerHTML = `<span class="changelog-version-tag">${version.version}</span><span class="changelog-version-date">${version.date}</span>`;
    block.appendChild(header);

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
      block.appendChild(groupEl);
    }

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
