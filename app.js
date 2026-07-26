let allCharacters = [];
let artifactsById = new Map();
let setsById = new Map();

let selectedRarity = "";
let selectedElement = "";
let selectedClass = "";

const cardList = document.getElementById("card-list");
const rarityFilterRow = document.getElementById("filter-rarity");
const elementFilterRow = document.getElementById("filter-element");
const classFilterRow = document.getElementById("filter-class");
const modalOverlay = document.getElementById("modal-overlay");
const modalContent = document.getElementById("modal-content");
const modalClose = document.getElementById("modal-close");

async function loadCharacters() {
  const [charactersRes, artifactsRes, setsRes] = await Promise.all([
    fetch("data/characters.json"),
    fetch("data/artifacts.json"),
    fetch("data/sets.json"),
  ]);
  allCharacters = await charactersRes.json();
  const artifacts = await artifactsRes.json();
  artifactsById = new Map(artifacts.map((a) => [a.id, a]));
  const sets = await setsRes.json();
  setsById = new Map(sets.map((s) => [s.id, s]));

  renderFilterChips();
  renderCards(allCharacters);
  initSearchBox(document.getElementById("topnav-search-input"), document.getElementById("topnav-search-results"));
  initSearchBox(document.getElementById("hero-search-input"), document.getElementById("hero-search-results"));
}

function rarityLabel(rarity) {
  return rarity > 0 ? `${rarity}星` : "未確認";
}

function renderFilterChipRow(container, values, selectedValue, formatLabel, onSelect) {
  container.innerHTML = "";

  const allBtn = document.createElement("button");
  allBtn.type = "button";
  allBtn.className = "filter-chip" + (selectedValue === "" ? " active" : "");
  allBtn.textContent = "全部";
  allBtn.addEventListener("click", () => onSelect(""));
  container.appendChild(allBtn);

  for (const value of values) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "filter-chip" + (String(value) === String(selectedValue) ? " active" : "");
    btn.textContent = formatLabel(value);
    btn.addEventListener("click", () => onSelect(value));
    container.appendChild(btn);
  }
}

function renderFilterChips() {
  const rarities = [...new Set(allCharacters.map((c) => c.rarity))].sort((a, b) => b - a);
  const elements = [...new Set(allCharacters.map((c) => c.element))].sort();
  const classes = [...new Set(allCharacters.map((c) => c.class))].sort();

  renderFilterChipRow(rarityFilterRow, rarities, selectedRarity, rarityLabel, (value) => {
    selectedRarity = value;
    renderFilterChips();
    applyFilters();
  });
  renderFilterChipRow(elementFilterRow, elements, selectedElement, (v) => v, (value) => {
    selectedElement = value;
    renderFilterChips();
    applyFilters();
  });
  renderFilterChipRow(classFilterRow, classes, selectedClass, (v) => v, (value) => {
    selectedClass = value;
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

function createTagsElement(tags) {
  const container = document.createElement("div");
  container.className = "tags";

  if (!tags || tags.length === 0) {
    return container;
  }

  for (const tag of tags) {
    const badge = document.createElement("span");
    badge.className = "tag";
    badge.textContent = tag;
    container.appendChild(badge);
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

    card.appendChild(createIconElement(c, "icon-card"));

    const body = document.createElement("div");
    body.innerHTML = `
      <h2>${c.name}</h2>
      <div class="meta">
        屬性：${c.element}<br>
        職業：${c.class}<br>
        <span class="rarity">${"★".repeat(c.rarity)}</span>
      </div>
    `;
    body.appendChild(createTagsElement(c.tags));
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
  let visibleCount = 0;

  cards.forEach((card) => {
    const matchRarity = !selectedRarity || card.dataset.rarity === String(selectedRarity);
    const matchElement = !selectedElement || card.dataset.element === selectedElement;
    const matchClass = !selectedClass || card.dataset.class === selectedClass;
    const visible = matchRarity && matchElement && matchClass;
    card.classList.toggle("hidden", !visible);
    if (visible) visibleCount++;
  });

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

// ---- 搜尋自動完成 ----

function initSearchBox(inputEl, resultsEl) {
  if (!inputEl || !resultsEl) return;

  inputEl.addEventListener("input", () => {
    const query = inputEl.value.trim().toLowerCase();
    resultsEl.innerHTML = "";

    if (!query) {
      resultsEl.classList.add("hidden");
      return;
    }

    const matches = allCharacters.filter((c) => c.name.toLowerCase().includes(query)).slice(0, 8);
    if (matches.length === 0) {
      resultsEl.classList.add("hidden");
      return;
    }

    for (const c of matches) {
      const item = document.createElement("div");
      item.className = "search-result-item";
      item.textContent = c.name;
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

function openModal(character) {
  modalContent.innerHTML = "";

  const header = document.createElement("div");
  header.className = "modal-header";
  header.appendChild(createIconElement(character, "icon-modal"));

  const titleBlock = document.createElement("div");
  titleBlock.innerHTML = `
    <h2>${character.name}</h2>
    <div class="meta">
      屬性：${character.element}｜職業：${character.class}<br>
      <span class="rarity">${"★".repeat(character.rarity)}</span>
    </div>
  `;
  titleBlock.appendChild(createTagsElement(character.tags));
  header.appendChild(titleBlock);
  modalContent.appendChild(header);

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

loadCharacters().catch((err) => {
  cardList.innerHTML = `<p>讀取資料失敗：${err.message}</p>`;
  console.error(err);
});
