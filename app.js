let allCharacters = [];
let artifactsById = new Map();
let setsById = new Map();

const cardList = document.getElementById("card-list");
const elementFilter = document.getElementById("filter-element");
const classFilter = document.getElementById("filter-class");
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

  populateFilterOptions();
  renderCards(allCharacters);
}

function populateFilterOptions() {
  const elements = [...new Set(allCharacters.map((c) => c.element))].sort();
  const classes = [...new Set(allCharacters.map((c) => c.class))].sort();

  for (const el of elements) {
    const option = document.createElement("option");
    option.value = el;
    option.textContent = el;
    elementFilter.appendChild(option);
  }

  for (const cls of classes) {
    const option = document.createElement("option");
    option.value = cls;
    option.textContent = cls;
    classFilter.appendChild(option);
  }
}

function createIconElement(character, sizeClass) {
  const wrapper = document.createElement("div");
  wrapper.className = `icon ${sizeClass}`;

  const img = document.createElement("img");
  img.src = character.icon;
  img.alt = character.name;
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

  if (characters.length === 0) {
    cardList.innerHTML = "<p>沒有符合條件的角色</p>";
    return;
  }

  for (const c of characters) {
    const card = document.createElement("div");
    card.className = "card";
    card.tabIndex = 0;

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
}

function applyFilters() {
  const selectedElement = elementFilter.value;
  const selectedClass = classFilter.value;

  const filtered = allCharacters.filter((c) => {
    const matchElement = !selectedElement || c.element === selectedElement;
    const matchClass = !selectedClass || c.class === selectedClass;
    return matchElement && matchClass;
  });

  renderCards(filtered);
}

elementFilter.addEventListener("change", applyFilters);
classFilter.addEventListener("change", applyFilters);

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
