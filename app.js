const CARD_MAX_TAGS = 5;
const CARDS_PER_PAGE = 20; // 大約 4 列（依常見容器寬度換算，欄數會隨螢幕寬度自動調整）

let allCharacters = [];
let visibleLimit = CARDS_PER_PAGE;
let artifactsById = new Map();
let setsById = new Map();

// 空集合＝「全部」（沒有篩選）。全選或全部取消都會被正規化回空集合。
let selectedRarities = new Set();
let selectedElements = new Set();
let selectedClasses = new Set();
let selectedAvailability = new Set();
let searchQuery = "";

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

// 窄螢幕下導覽列搜尋框縮成圖示，點擊才展開輸入框
function initTopnavSearchToggle() {
  const box = document.getElementById("topnav-search-box");
  const icon = document.getElementById("topnav-search-icon");
  const input = document.getElementById("topnav-search-input");
  if (!box || !icon || !input) return;

  const collapse = () => {
    box.classList.remove("search-expanded");
    icon.setAttribute("aria-expanded", "false");
  };

  icon.addEventListener("click", () => {
    const expanded = box.classList.toggle("search-expanded");
    icon.setAttribute("aria-expanded", String(expanded));
    if (expanded) {
      input.focus();
    } else {
      input.blur();
    }
  });

  document.addEventListener("click", (e) => {
    if (box.classList.contains("search-expanded") && !box.contains(e.target)) {
      collapse();
    }
  });

  input.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      collapse();
      icon.focus();
    }
  });
}

const cardList = document.getElementById("card-list");
const rarityFilterRow = document.getElementById("filter-rarity");
const elementFilterRow = document.getElementById("filter-element");
const classFilterRow = document.getElementById("filter-class");
const availabilityFilterRow = document.getElementById("filter-availability");
const modalOverlay = document.getElementById("modal-overlay");
const modalContent = document.getElementById("modal-content");
const modalClose = document.getElementById("modal-close");

async function loadCharacters() {
  const [charactersRes, artifactsRes, setsRes] = await Promise.all([
    fetch("data/characters.json"),
    fetch("data/artifacts.json"),
    fetch("data/sets.json"),
  ]);
  // 新增角色會被 append 到 characters.json 陣列尾端，反轉後最新加入的角色會顯示在圖鑑區最前面
  allCharacters = (await charactersRes.json()).reverse();
  const artifacts = await artifactsRes.json();
  artifactsById = new Map(artifacts.map((a) => [a.id, a]));
  const sets = await setsRes.json();
  setsById = new Map(sets.map((s) => [s.id, s]));

  renderFilterChips();
  renderCards(allCharacters);
  initSearchBox(document.getElementById("topnav-search-input"), document.getElementById("topnav-search-results"));
  initSearchBox(document.getElementById("hero-search-input"), document.getElementById("hero-search-results"));
  initSearchFilterButton();
  initLoadMoreButton();
}

function rarityLabel(rarity) {
  return rarity > 0 ? `${rarity}星` : "未確認";
}

function toggleInSet(set, value, totalCount) {
  const key = String(value);
  const has = [...set].some((v) => String(v) === key);
  if (has) {
    for (const v of [...set]) {
      if (String(v) === key) set.delete(v);
    }
  } else {
    set.add(value);
  }
  // 全選或全部取消，都正規化回空集合（=「全部」）
  if (set.size === 0 || set.size === totalCount) {
    set.clear();
  }
}

function renderFilterChipRow(container, values, selectedSet, formatLabel, onToggle, onClear) {
  container.innerHTML = "";

  const allBtn = document.createElement("button");
  allBtn.type = "button";
  allBtn.className = "filter-chip" + (selectedSet.size === 0 ? " active" : "");
  allBtn.textContent = "全部";
  allBtn.addEventListener("click", onClear);
  container.appendChild(allBtn);

  for (const value of values) {
    const isActive = [...selectedSet].some((v) => String(v) === String(value));
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "filter-chip" + (isActive ? " active" : "");
    btn.textContent = formatLabel(value);
    btn.addEventListener("click", () => onToggle(value));
    container.appendChild(btn);
  }
}

const AVAILABILITY_ORDER = ["常駐", "本家限定", "聯動限定"];

function renderFilterChips() {
  const rarities = [...new Set(allCharacters.map((c) => c.rarity))].sort((a, b) => b - a);
  const elements = [...new Set(allCharacters.map((c) => c.element))].sort();
  const classes = [...new Set(allCharacters.map((c) => c.class))].sort();
  const availabilities = AVAILABILITY_ORDER.filter((v) => allCharacters.some((c) => (c.availability || "常駐") === v));

  renderFilterChipRow(rarityFilterRow, rarities, selectedRarities, rarityLabel, (value) => {
    toggleInSet(selectedRarities, value, rarities.length);
    renderFilterChips();
    applyFilters();
  }, () => {
    selectedRarities.clear();
    renderFilterChips();
    applyFilters();
  });
  renderFilterChipRow(elementFilterRow, elements, selectedElements, (v) => v, (value) => {
    toggleInSet(selectedElements, value, elements.length);
    renderFilterChips();
    applyFilters();
  }, () => {
    selectedElements.clear();
    renderFilterChips();
    applyFilters();
  });
  renderFilterChipRow(classFilterRow, classes, selectedClasses, (v) => v, (value) => {
    toggleInSet(selectedClasses, value, classes.length);
    renderFilterChips();
    applyFilters();
  }, () => {
    selectedClasses.clear();
    renderFilterChips();
    applyFilters();
  });
  renderFilterChipRow(availabilityFilterRow, availabilities, selectedAvailability, (v) => v, (value) => {
    toggleInSet(selectedAvailability, value, availabilities.length);
    renderFilterChips();
    applyFilters();
  }, () => {
    selectedAvailability.clear();
    renderFilterChips();
    applyFilters();
  });
}

function createIconElement(character, sizeClass) {
  const wrapper = document.createElement("div");
  wrapper.className = `icon ${sizeClass}`;

  const img = document.createElement("img");
  img.src = character.icon;
  img.alt = character.name;
  img.loading = "lazy";
  img.addEventListener("error", () => {
    wrapper.innerHTML = "";
    wrapper.classList.add("icon-fallback");
    wrapper.textContent = character.name.charAt(0);
  });
  wrapper.appendChild(img);

  return wrapper;
}

function createTagsElement(tags, maxVisible) {
  const container = document.createElement("div");
  container.className = "tags";

  if (!tags || tags.length === 0) {
    return container;
  }

  const overflowing = maxVisible && tags.length > maxVisible;
  const visibleTags = overflowing ? tags.slice(0, maxVisible - 1) : tags;

  for (const tag of visibleTags) {
    const badge = document.createElement("span");
    badge.className = "tag";
    badge.textContent = tag;
    container.appendChild(badge);
  }

  if (overflowing) {
    const more = document.createElement("span");
    more.className = "tag tag-more";
    more.textContent = "...";
    more.title = `還有 ${tags.length - visibleTags.length} 個標籤`;
    container.appendChild(more);
  }

  return container;
}

function renderCards(characters) {
  cardList.innerHTML = "";

  for (const c of characters) {
    const card = document.createElement("div");
    card.className = "card";
    card.tabIndex = 0;
    card.dataset.rarity = c.rarity;
    card.dataset.element = c.element;
    card.dataset.class = c.class;
    card.dataset.availability = c.availability || "常駐";
    card.dataset.searchText = [c.name, ...(c.tags || [])].join(" ").toLowerCase();

    const nameEl = document.createElement("h2");
    nameEl.className = "card-name";
    nameEl.textContent = c.name;
    card.appendChild(nameEl);

    const body = document.createElement("div");
    body.className = "card-body";

    const cardMain = document.createElement("div");
    cardMain.className = "card-main";
    cardMain.appendChild(createIconElement(c, "icon-card"));

    const meta = document.createElement("div");
    meta.className = "meta";
    const availability = c.availability || "常駐";
    const isLimited = availability !== "常駐";
    meta.innerHTML = `
      <span class="meta-detail">屬性：${c.element}</span><br class="meta-detail">
      <span class="meta-detail">職業：${c.class}</span><br class="meta-detail">
      <span class="rarity">${"★".repeat(c.rarity)}</span><br>
      <span class="availability-badge${isLimited ? "" : " is-empty"}">${isLimited ? availability : "占位"}</span>
    `;
    cardMain.appendChild(meta);

    body.appendChild(cardMain);
    body.appendChild(createTagsElement(c.tags, CARD_MAX_TAGS));
    card.appendChild(body);

    card.addEventListener("click", () => openModal(c));
    card.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        openModal(c);
      }
    });

    cardList.appendChild(card);
  }

  applyFilters();
}

function applyFilters() {
  const cards = cardList.querySelectorAll(".card");
  const hasActiveFilter = selectedRarities.size > 0 || selectedElements.size > 0 || selectedClasses.size > 0 || selectedAvailability.size > 0 || !!searchQuery;

  let matchCount = 0;
  let visibleCount = 0;

  cards.forEach((card) => {
    const matchRarity = selectedRarities.size === 0 || [...selectedRarities].some((v) => String(v) === card.dataset.rarity);
    const matchElement = selectedElements.size === 0 || selectedElements.has(card.dataset.element);
    const matchClass = selectedClasses.size === 0 || selectedClasses.has(card.dataset.class);
    const matchAvailability = selectedAvailability.size === 0 || selectedAvailability.has(card.dataset.availability);
    const matchSearch = fuzzyMatchAny(searchQuery, card.dataset.searchText);
    const matches = matchRarity && matchElement && matchClass && matchAvailability && matchSearch;

    // 沒有套用任何篩選/搜尋時，才受「載入更多」的顯示上限限制；
    // 只要有篩選/搜尋在跑，一律顯示全部符合的結果，不受限。
    const visible = matches && (hasActiveFilter || matchCount < visibleLimit);
    if (matches) matchCount++;

    card.classList.toggle("hidden", !visible);
    if (visible) visibleCount++;
  });

  const loadMoreBtn = document.getElementById("btn-load-more");
  if (loadMoreBtn) {
    loadMoreBtn.classList.toggle("hidden", hasActiveFilter || matchCount <= visibleLimit);
  }

  let emptyMsg = cardList.querySelector(".empty-message");
  if (visibleCount === 0) {
    if (!emptyMsg) {
      emptyMsg = document.createElement("p");
      emptyMsg.className = "empty-message";
      emptyMsg.textContent = "沒有符合條件的角色";
      cardList.appendChild(emptyMsg);
    }
  } else if (emptyMsg) {
    emptyMsg.remove();
  }
}

function initLoadMoreButton() {
  const btn = document.getElementById("btn-load-more");
  if (!btn) return;
  btn.addEventListener("click", () => {
    visibleLimit += CARDS_PER_PAGE;
    applyFilters();
  });
}

// ---- 搜尋自動完成 ----

// 模糊比對：判斷 needle 的每個字是否依序（可不連續）出現在 haystack 中，
// 讓「速度陣」也能比對到簡稱「速陣」，反之亦然。
function isSubsequence(needle, haystack) {
  let i = 0;
  for (const ch of haystack) {
    if (i < needle.length && ch === needle[i]) i++;
  }
  return i === needle.length;
}

// 最長共同「連續」子字串長度。用來抓「百貫」「貫通」這種意思相關但字面差異較大的簡稱，
// 同時要求「連續」才不會被「常用」這種到處都有的共同字尾誤觸發（例如 PVP常用 vs GVG常用）。
function longestCommonSubstringLength(a, b) {
  let best = 0;
  for (let i = 0; i < a.length; i++) {
    for (let j = 0; j < b.length; j++) {
      let len = 0;
      while (i + len < a.length && j + len < b.length && a[i + len] === b[j + len]) {
        len++;
      }
      if (len > best) best = len;
    }
  }
  return best;
}

function fuzzyMatch(query, target) {
  if (!query) return true;
  if (target.includes(query)) return true;
  if (isSubsequence(query, target) || isSubsequence(target, query)) return true;
  const shorter = query.length <= target.length ? query : target;
  const lcs = longestCommonSubstringLength(query, target);
  return shorter.length > 0 && lcs / shorter.length >= 0.5;
}

function fuzzyMatchAny(query, searchText) {
  if (!query) return true;
  if (searchText.includes(query)) return true;
  return searchText.split(" ").some((token) => token && fuzzyMatch(query, token));
}

function characterMatchesQuery(c, query) {
  if (fuzzyMatch(query, c.name.toLowerCase())) return true;
  return (c.tags || []).some((t) => fuzzyMatch(query, t.toLowerCase()));
}

// 找出命中的原因：如果是靠名字比對到的就不用額外顯示；
// 如果是靠某個 tag 比對到的，回傳那個 tag 讓下拉選單可以顯示出來。
function findMatchedTag(c, query) {
  if (fuzzyMatch(query, c.name.toLowerCase())) return null;
  return (c.tags || []).find((t) => fuzzyMatch(query, t.toLowerCase())) || null;
}

function initSearchBox(inputEl, resultsEl) {
  if (!inputEl || !resultsEl) return;

  inputEl.addEventListener("input", () => {
    const query = inputEl.value.trim().toLowerCase();
    resultsEl.innerHTML = "";

    if (!query) {
      resultsEl.classList.add("hidden");
      return;
    }

    const matches = allCharacters.filter((c) => characterMatchesQuery(c, query)).slice(0, 20);
    if (matches.length === 0) {
      resultsEl.classList.add("hidden");
      return;
    }

    for (const c of matches) {
      const item = document.createElement("div");
      item.className = "search-result-item";

      const nameEl = document.createElement("div");
      nameEl.className = "search-result-name";
      nameEl.textContent = c.name;
      item.appendChild(nameEl);

      const matchedTag = findMatchedTag(c, query);
      if (matchedTag) {
        const tagEl = document.createElement("div");
        tagEl.className = "search-result-tag";
        tagEl.textContent = matchedTag;
        item.appendChild(tagEl);
      }

      item.addEventListener("click", () => {
        openModal(c);
        resultsEl.classList.add("hidden");
        inputEl.value = "";
      });
      resultsEl.appendChild(item);
    }
    resultsEl.classList.remove("hidden");
  });

  document.addEventListener("click", (e) => {
    if (!inputEl.contains(e.target) && !resultsEl.contains(e.target)) {
      resultsEl.classList.add("hidden");
    }
  });
}

// 點擊「開始搜尋」（或按 Enter）時，把搜尋字串當成篩選條件套用到下方圖鑑列表
function initSearchFilterButton() {
  const input = document.getElementById("hero-search-input");
  const btn = document.getElementById("hero-search-btn");
  const resultsEl = document.getElementById("hero-search-results");
  if (!input || !btn) return;

  const label = document.getElementById("search-result-label");

  const runSearch = () => {
    const raw = input.value.trim();
    searchQuery = raw.toLowerCase();
    resultsEl.classList.add("hidden");
    if (label) {
      if (searchQuery) {
        label.textContent = `查詢「${raw}」相關結果`;
        label.classList.remove("hidden");
      } else {
        label.classList.add("hidden");
      }
    }
    applyFilters();
    cardList.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  btn.addEventListener("click", runSearch);
  input.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      runSearch();
    }
  });
}

// ---- 燈箱彈出視窗（Modal）----

function formatList(items) {
  if (!items || items.length === 0) {
    return "<p class=\"empty\">尚無資料</p>";
  }
  return `<ul>${items.map((item) => `<li>${item}</li>`).join("")}</ul>`;
}

function renderImprintDiamond(affectedSlots) {
  const slots = affectedSlots || [];
  const box = (label, posClass) =>
    `<span class="slot-box ${posClass}${slots.includes(label) ? " active" : ""}">${label}</span>`;
  return `
    <div class="imprint-diamond">
      ${box("上", "slot-pos-up")}
      ${box("前", "slot-pos-front")}
      ${box("後", "slot-pos-back")}
      ${box("下", "slot-pos-down")}
    </div>
  `;
}

function renderImprint(imprint) {
  if (!imprint) return "<p class=\"empty\">尚無資料</p>";

  const self = imprint.self || {};
  const open = imprint.open || {};
  const hasOpenSlots = Array.isArray(open.affectedSlots) && open.affectedSlots.length > 0;

  return `
    <div class="imprint-columns">
      <div class="imprint-col">
        <h4>自身刻印</h4>
        <p>影響數值：${self.statType || "－"}</p>
      </div>
      <div class="imprint-col">
        <h4>開放型刻印</h4>
        <p>影響數值：${open.statType || "－"}</p>
        ${hasOpenSlots ? renderImprintDiamond(open.affectedSlots) : "<p>影響部位：－</p>"}
      </div>
    </div>
  `;
}

function renderExclusiveWeapon(weapon) {
  if (!weapon) return "<p class=\"empty\">尚無資料</p>";
  const desc = weapon.available && weapon.description ? `<p>${weapon.description}</p>` : "";
  return `<p>是否擁有專武：${weapon.available ? "是" : "否"}</p>${desc}`;
}

function renderSkills(skills) {
  const container = document.createElement("div");
  container.className = "skill-list";

  if (!skills || skills.length === 0) {
    container.innerHTML = "<p class=\"empty\">尚無資料</p>";
    return container;
  }

  for (const skill of skills) {
    const row = document.createElement("div");
    row.className = "skill-entry";
    row.appendChild(createIconElement(skill, "icon-inline"));

    const text = document.createElement("div");
    text.className = "skill-entry-text";
    const name = document.createElement("div");
    name.className = "skill-entry-name";
    name.textContent = skill.name || "（未命名技能）";
    text.appendChild(name);
    if (skill.description) {
      const desc = document.createElement("div");
      desc.className = "skill-entry-desc";
      desc.textContent = skill.description;
      text.appendChild(desc);
    }
    row.appendChild(text);

    container.appendChild(row);
  }

  return container;
}

function renderArtifactRefs(ids) {
  const container = document.createElement("div");
  container.className = "ref-list";

  if (!ids || ids.length === 0) {
    container.innerHTML = "<p class=\"empty\">尚無資料</p>";
    return container;
  }

  for (const id of ids) {
    const artifact = artifactsById.get(id);
    const row = document.createElement("div");
    row.className = "ref-item";

    if (artifact) {
      row.appendChild(createIconElement(artifact, "icon-inline"));
      const text = document.createElement("div");
      const label = document.createElement("div");
      label.textContent = artifact.name;
      text.appendChild(label);
      if (artifact.effect) {
        const effect = document.createElement("div");
        effect.className = "ref-item-effect";
        effect.textContent = artifact.effect;
        text.appendChild(effect);
      }
      row.appendChild(text);
    } else {
      const label = document.createElement("span");
      label.textContent = `${id}（尚未建立神器圖鑑資料）`;
      row.appendChild(label);
    }

    container.appendChild(row);
  }

  return container;
}

function renderSetRefs(ids) {
  const container = document.createElement("div");
  container.className = "set-grid";

  if (!ids || ids.length === 0) {
    container.innerHTML = "<p class=\"empty\">尚無資料</p>";
    return container;
  }

  for (const id of ids) {
    const set = setsById.get(id);
    const cell = document.createElement("div");
    cell.className = "set-cell";

    if (set) {
      cell.appendChild(createIconElement(set, "icon-inline"));
      const label = document.createElement("span");
      label.textContent = set.name;
      cell.appendChild(label);
    } else {
      cell.textContent = `${id}（尚未建立套裝資料）`;
    }

    container.appendChild(cell);
  }

  return container;
}

// ---- 版本紀錄（角色/神器共用） ----
function renderVersionHistorySection(versionHistory) {
  const hasReleaseDate = !!versionHistory?.releaseDate;
  const patches = versionHistory?.patches || [];
  if (!hasReleaseDate && patches.length === 0) return null;

  const wrap = document.createElement("div");
  wrap.className = "version-history";

  const toggle = document.createElement("button");
  toggle.type = "button";
  toggle.className = "version-history-toggle";
  toggle.setAttribute("aria-expanded", "false");
  toggle.innerHTML = '版本紀錄 <span class="version-history-caret">›</span>';

  const body = document.createElement("div");
  body.className = "version-history-body hidden";

  if (hasReleaseDate) {
    const releaseRow = document.createElement("div");
    releaseRow.className = "version-history-row version-history-release";
    releaseRow.textContent = `首次推出：${versionHistory.releaseDate}`;
    body.appendChild(releaseRow);
  }

  const sortedPatches = [...patches].sort((a, b) => b.date.localeCompare(a.date));
  for (const patch of sortedPatches) {
    const row = document.createElement(patch.sourceUrl ? "a" : "div");
    row.className = "version-history-row version-history-patch";
    if (patch.sourceUrl) {
      row.href = patch.sourceUrl;
      row.target = "_blank";
      row.rel = "noopener";
    }

    const date = document.createElement("span");
    date.className = "version-history-patch-date";
    date.textContent = patch.date;

    const note = document.createElement("span");
    note.className = "version-history-patch-note";
    note.textContent = patch.note;

    row.appendChild(date);
    row.appendChild(note);
    body.appendChild(row);
  }

  toggle.addEventListener("click", () => {
    const expanded = toggle.getAttribute("aria-expanded") === "true";
    toggle.setAttribute("aria-expanded", String(!expanded));
    body.classList.toggle("hidden", expanded);
    wrap.classList.toggle("expanded", !expanded);
  });

  wrap.appendChild(toggle);
  wrap.appendChild(body);
  return wrap;
}

function openModal(character) {
  modalContent.innerHTML = "";

  const header = document.createElement("div");
  header.className = "modal-header";
  header.appendChild(createIconElement(character, "icon-modal"));

  const titleBlock = document.createElement("div");
  const modalAvailability = character.availability || "常駐";
  titleBlock.innerHTML = `
    <h2>${character.name}</h2>
    ${character.englishName ? `<p class="modal-english-name">${character.englishName}</p>` : ""}
    <div class="meta">
      屬性：${character.element}｜職業：${character.class}<br>
      <span class="rarity">${"★".repeat(character.rarity)}</span>
      ${modalAvailability !== "常駐" ? `<span class="availability-badge">${modalAvailability}</span>` : ""}
    </div>
  `;
  titleBlock.appendChild(createTagsElement(character.tags));
  header.appendChild(titleBlock);
  modalContent.appendChild(header);

  const versionHistoryEl = renderVersionHistorySection(character.versionHistory);
  if (versionHistoryEl) modalContent.appendChild(versionHistoryEl);

  const sections = document.createElement("div");
  sections.className = "modal-sections";
  sections.innerHTML = `
    <section>
      <h3>技能</h3>
      <div id="skills-slot"></div>
    </section>
    <section>
      <h3>刻印</h3>
      ${renderImprint(character.imprint)}
    </section>
    <section>
      <h3>專屬武器</h3>
      ${renderExclusiveWeapon(character.exclusiveWeapon)}
    </section>
    <section>
      <h3>推薦神器</h3>
      <div id="artifact-refs-slot"></div>
    </section>
    <section>
      <h3>推薦套裝</h3>
      <div id="set-refs-slot"></div>
    </section>
    <section>
      <h3>養成攻略</h3>
      ${formatList(character.buildGuides)}
    </section>
    <section>
      <h3>備註</h3>
      <p>${character.note && character.note.length > 0 ? character.note : "無"}</p>
    </section>
  `;
  sections.querySelector("#skills-slot").appendChild(renderSkills(character.skills));
  sections.querySelector("#artifact-refs-slot").appendChild(renderArtifactRefs(character.recommendedArtifacts));
  sections.querySelector("#set-refs-slot").appendChild(renderSetRefs(character.recommendedSets));
  modalContent.appendChild(sections);

  modalOverlay.classList.remove("hidden");
}

function closeModal() {
  modalOverlay.classList.add("hidden");
}

modalClose.addEventListener("click", closeModal);
modalOverlay.addEventListener("click", (e) => {
  if (e.target === modalOverlay) closeModal();
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !modalOverlay.classList.contains("hidden")) {
    closeModal();
  }
});

// ---- 首頁更新訊息小工具（顯示最新 5 則） ----
async function loadHomeNews() {
  const listEl = document.getElementById("news-list");
  if (!listEl) return;

  try {
    const news = await (await fetch("data/news.json")).json();
    const top5 = [...news].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5);

    listEl.innerHTML = "";
    if (top5.length === 0) {
      listEl.innerHTML = '<li class="news-empty">目前沒有更新訊息</li>';
      return;
    }

    for (const item of top5) {
      const li = document.createElement("li");
      const a = document.createElement("a");
      a.className = "news-item-link";
      a.href = item.url || "#";
      a.target = "_blank";
      a.rel = "noopener";

      const date = document.createElement("span");
      date.className = "news-item-date";
      date.textContent = item.date;

      const title = document.createElement("span");
      title.className = "news-item-title";
      title.textContent = item.title;

      a.appendChild(date);
      a.appendChild(title);
      li.appendChild(a);
      listEl.appendChild(li);
    }
  } catch (err) {
    listEl.innerHTML = '<li class="news-empty">讀取更新訊息失敗</li>';
    console.error(err);
  }
}

// ---- 招呼語打字機輪播 ----
const GREETING_TYPE_MS = [45, 130];
const GREETING_DELETE_MS = [25, 70];
const GREETING_HOLD_MS = 1600;
const GREETING_PAUSE_MS = 400;

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function randomBetween([min, max]) {
  return min + Math.random() * (max - min);
}

async function runGreetingTypewriter(el, timestampEl, phrases) {
  let i = 0;
  for (;;) {
    const phrase = phrases[i % phrases.length];
    if (timestampEl) {
      timestampEl.textContent = phrase.updatedAt ? `${phrase.updatedAt} 更新` : "";
    }
    for (let len = 1; len <= phrase.text.length; len++) {
      el.textContent = phrase.text.slice(0, len);
      await wait(randomBetween(GREETING_TYPE_MS));
    }
    await wait(GREETING_HOLD_MS);
    for (let len = phrase.text.length - 1; len >= 0; len--) {
      el.textContent = phrase.text.slice(0, len);
      await wait(randomBetween(GREETING_DELETE_MS));
    }
    await wait(GREETING_PAUSE_MS);
    i++;
  }
}

async function initGreetingTypewriter() {
  const el = document.getElementById("greeting-text");
  if (!el) return;
  const timestampEl = document.getElementById("greeting-timestamp");
  let phrases = [];
  try {
    phrases = await (await fetch("data/greetings.json")).json();
  } catch (err) {
    phrases = [];
  }
  phrases = (Array.isArray(phrases) ? phrases : []).filter((p) => p && typeof p.text === "string" && p.text.trim());
  if (phrases.length === 0) {
    phrases = [{ text: "今天要找什麼呢？", updatedAt: "" }];
  }
  runGreetingTypewriter(el, timestampEl, phrases);
}

// ---- 更新日誌燈箱 ----
function summarizeChangelogVersion(version) {
  return (version.entries || [])
    .map((group) => `${group.type} ${(group.items || []).length}項`)
    .join("、");
}

function renderChangelogModal(versions) {
  modalContent.innerHTML = "";

  const title = document.createElement("h2");
  title.textContent = "更新日誌";
  modalContent.appendChild(title);

  if (!versions.length) {
    const empty = document.createElement("p");
    empty.className = "empty";
    empty.textContent = "目前沒有更新紀錄";
    modalContent.appendChild(empty);
    return;
  }

  const ordered = [...versions].sort((a, b) => b.date.localeCompare(a.date));
  const list = document.createElement("div");
  list.className = "changelog-list";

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
    summary.textContent = summarizeChangelogVersion(version);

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

      const itemList = document.createElement("ul");
      itemList.className = "changelog-items";
      for (const item of group.items || []) {
        const li = document.createElement("li");
        li.textContent = item;
        itemList.appendChild(li);
      }
      groupEl.appendChild(itemList);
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
    list.appendChild(block);
  }

  modalContent.appendChild(list);
}

async function openChangelogModal() {
  modalContent.innerHTML = "<p>讀取中...</p>";
  modalOverlay.classList.remove("hidden");
  try {
    const versions = await (await fetch("data/changelog.json")).json();
    renderChangelogModal(Array.isArray(versions) ? versions : []);
  } catch (err) {
    modalContent.innerHTML = '<p class="empty">讀取更新日誌失敗</p>';
    console.error(err);
  }
}

function initChangelogButton() {
  const btn = document.getElementById("btn-open-changelog");
  if (btn) btn.addEventListener("click", openChangelogModal);
}

initThemeToggle();
initTopnavSearchToggle();
loadHomeNews();
initGreetingTypewriter();
initChangelogButton();

loadCharacters().catch((err) => {
  cardList.innerHTML = `<p>讀取資料失敗：${err.message}</p>`;
  console.error(err);
});
