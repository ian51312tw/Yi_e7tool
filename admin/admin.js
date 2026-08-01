// ---------- 全域狀態 ----------
let projectRoot = null;
let characters = [];
let artifacts = [];
let sets = [];
let greetings = [];
let changelog = [];

let pendingCharIcon = null;
let pendingSkillIcons = [null, null, null];
let pendingWeaponIcon = null;
let pendingArtifactIcon = null;
let pendingSetIcon = null;

let currentTags = [];
let currentGuides = [];
let currentPatches = [];
let currentImprintOpenSlots = new Set();
const IMPRINT_SLOT_ORDER = ["上", "下", "前", "後"];

const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => Array.from(document.querySelectorAll(sel));

// ---------- toast ----------
let toastTimer = null;
function showToast(message, isError = false) {
  const el = $("#toast");
  el.textContent = message;
  el.classList.toggle("error", isError);
  el.classList.remove("hidden");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.add("hidden"), 3000);
}

function closeOverlay(id) {
  $(`#${id}`).classList.add("hidden");
}

// ---------- 圖示預覽小工具 ----------
function makeThumb(iconPath, label, isRound) {
  const el = document.createElement("div");
  el.className = isRound ? "row-icon is-round" : "row-icon";
  if (iconPath) {
    const img = document.createElement("img");
    img.src = "../" + iconPath;
    img.alt = label;
    img.addEventListener("error", () => {
      el.innerHTML = "";
      el.classList.add("icon-fallback");
      el.textContent = (label || "?").charAt(0);
    });
    el.appendChild(img);
  } else {
    el.classList.add("icon-fallback");
    el.textContent = (label || "?").charAt(0);
  }
  return el;
}

function setPreviewFromPath(previewEl, path, fallbackChar) {
  previewEl.innerHTML = "";
  previewEl.classList.remove("icon-fallback");
  if (!path) return;
  const img = document.createElement("img");
  img.src = "../" + path;
  img.addEventListener("error", () => {
    previewEl.innerHTML = "";
    previewEl.classList.add("icon-fallback");
    previewEl.textContent = fallbackChar || "?";
  });
  previewEl.appendChild(img);
}

function setPreviewFromFile(previewEl, file) {
  previewEl.innerHTML = "";
  const img = document.createElement("img");
  img.src = URL.createObjectURL(file);
  previewEl.appendChild(img);
}

// ---------- chip / 可編輯清單 ----------
function renderChips(container, items, onRemove) {
  container.innerHTML = "";
  items.forEach((item, idx) => {
    const chip = document.createElement("span");
    chip.className = "chip";
    chip.textContent = item;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.textContent = "×";
    btn.addEventListener("click", () => onRemove(idx));
    chip.appendChild(btn);
    container.appendChild(chip);
  });
}

function renderEditableList(container, items, onRemove) {
  container.innerHTML = "";
  items.forEach((item, idx) => {
    const row = document.createElement("div");
    row.className = "editable-row";
    const span = document.createElement("span");
    span.textContent = item;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.textContent = "×";
    btn.addEventListener("click", () => onRemove(idx));
    row.appendChild(span);
    row.appendChild(btn);
    container.appendChild(row);
  });
}

function refreshTagChips() {
  renderChips($("#char-tags-chips"), currentTags, (idx) => {
    currentTags.splice(idx, 1);
    refreshTagChips();
  });
}

function refreshGuidesList() {
  renderEditableList($("#char-guides-list"), currentGuides, (idx) => {
    currentGuides.splice(idx, 1);
    refreshGuidesList();
  });
}

function refreshPatchesList() {
  const container = $("#char-patches-list");
  container.innerHTML = "";
  const sorted = [...currentPatches].sort((a, b) => b.date.localeCompare(a.date));
  for (const patch of sorted) {
    const row = document.createElement("div");
    row.className = "editable-row";
    const span = document.createElement("span");
    span.textContent = patch.sourceUrl ? `${patch.date}｜${patch.note}｜${patch.sourceUrl}` : `${patch.date}｜${patch.note}`;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.textContent = "×";
    btn.addEventListener("click", () => {
      const idx = currentPatches.indexOf(patch);
      if (idx !== -1) currentPatches.splice(idx, 1);
      refreshPatchesList();
    });
    row.appendChild(span);
    row.appendChild(btn);
    container.appendChild(row);
  }
}

// ---------- 招呼語管理 ----------
const GREETING_MAX_LEN = 40;
let editingGreetingIndex = null;

function todayStr() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function renderGreetingList() {
  const container = $("#greeting-list");
  container.innerHTML = "";
  greetings.forEach((item, idx) => {
    const row = document.createElement("div");
    row.className = "editable-row" + (idx === editingGreetingIndex ? " active" : "");

    const span = document.createElement("span");
    span.className = "greeting-text";
    span.textContent = item.text;
    span.title = "點擊以編輯";
    span.addEventListener("click", () => startEditGreeting(idx));

    const date = document.createElement("span");
    date.className = "greeting-date";
    date.textContent = item.updatedAt || "";

    const btn = document.createElement("button");
    btn.type = "button";
    btn.textContent = "×";
    btn.addEventListener("click", async (e) => {
      e.stopPropagation();
      greetings.splice(idx, 1);
      if (editingGreetingIndex === idx) {
        cancelEditGreeting();
      } else if (editingGreetingIndex !== null && idx < editingGreetingIndex) {
        editingGreetingIndex--;
      }
      await writeJSONFile(projectRoot, "data/greetings.json", greetings);
      renderGreetingList();
    });

    row.appendChild(span);
    row.appendChild(date);
    row.appendChild(btn);
    container.appendChild(row);
  });
}

function startEditGreeting(idx) {
  editingGreetingIndex = idx;
  const input = $("#greeting-input");
  input.value = greetings[idx].text;
  input.focus();
  $("#btn-add-greeting").textContent = "更新";
  renderGreetingList();
}

function cancelEditGreeting() {
  editingGreetingIndex = null;
  $("#greeting-input").value = "";
  $("#btn-add-greeting").textContent = "新增";
}

async function submitGreetingInput() {
  const input = $("#greeting-input");
  const val = input.value.trim().slice(0, GREETING_MAX_LEN);
  if (!val) return;
  const entry = { text: val, updatedAt: todayStr() };
  if (editingGreetingIndex !== null) {
    greetings[editingGreetingIndex] = entry;
  } else {
    greetings.push(entry);
  }
  await writeJSONFile(projectRoot, "data/greetings.json", greetings);
  cancelEditGreeting();
  renderGreetingList();
}

// ---------- 開放型刻印位置選取 ----------
function renderImprintSlots() {
  $$(".slot-box").forEach((box) => {
    box.classList.toggle("active", currentImprintOpenSlots.has(box.dataset.slot));
  });
}

function toggleImprintSlot(slot) {
  if (currentImprintOpenSlots.has(slot)) {
    currentImprintOpenSlots.delete(slot);
  } else {
    currentImprintOpenSlots.add(slot);
  }
  renderImprintSlots();
}

// ---------- 連接資料夾 ----------
async function ensureDataFile(path) {
  try {
    await getFileHandle(projectRoot, path);
  } catch (e) {
    await writeJSONFile(projectRoot, path, []);
  }
}

async function loadAllData() {
  await ensureDataFile("data/characters.json");
  await ensureDataFile("data/artifacts.json");
  await ensureDataFile("data/sets.json");
  await ensureDataFile("data/greetings.json");
  await ensureDataFile("data/changelog.json");
  characters = await readJSONFile(projectRoot, "data/characters.json");
  artifacts = await readJSONFile(projectRoot, "data/artifacts.json");
  sets = await readJSONFile(projectRoot, "data/sets.json");
  greetings = await readJSONFile(projectRoot, "data/greetings.json");
  changelog = await readJSONFile(projectRoot, "data/changelog.json");
}

// ---------- 更新日誌：當天自動彙整成一條 ----------
function bumpMinorVersion(current) {
  const m = current && /^v(\d+)\.(\d+)$/.exec(current);
  if (!m) return "v1.0";
  return `v${m[1]}.${Number(m[2]) + 1}`;
}

function getOrCreateTodayVersionEntry() {
  const today = todayStr();
  let entry = changelog.find((v) => v.date === today);
  if (!entry) {
    const lastVersion = changelog.length ? changelog[changelog.length - 1].version : null;
    entry = { version: bumpMinorVersion(lastVersion), date: today, entries: [] };
    changelog.push(entry);
  }
  return entry;
}

async function recordChangelog(type, itemName) {
  const versionEntry = getOrCreateTodayVersionEntry();
  let bucket = versionEntry.entries.find((e) => e.type === type);
  if (!bucket) {
    bucket = { type, items: [] };
    versionEntry.entries.push(bucket);
  }
  if (!bucket.items.includes(itemName)) {
    bucket.items.push(itemName);
  }
  await writeJSONFile(projectRoot, "data/changelog.json", changelog);
}

async function enterApp() {
  await loadAllData();
  $("#connect-screen").classList.add("hidden");
  $("#app-screen").classList.remove("hidden");
  renderCharacterFilterOptions();
  renderCharacterList();
  renderArtifactList();
  renderSetList();
  renderGreetingList();
}

async function handlePickFolder() {
  try {
    projectRoot = await pickProjectFolder();
    await enterApp();
  } catch (e) {
    if (e.name !== "AbortError") {
      $("#connect-status").textContent = "選取失敗：" + e.message;
    }
  }
}

async function handleUseSaved() {
  try {
    const stored = await idbGet(IDB_KEY);
    if (!stored) return;
    const granted = await verifyPermission(stored, true);
    if (!granted) {
      $("#connect-status").textContent = "授權被拒絕，請重新選擇資料夾。";
      return;
    }
    projectRoot = stored;
    await enterApp();
  } catch (e) {
    $("#connect-status").textContent = "還原資料夾失敗：" + e.message;
  }
}

async function tryAutoRestore() {
  try {
    const result = await restoreProjectFolder();
    if (!result) return;
    if (result.granted) {
      projectRoot = result.handle;
      await enterApp();
    } else {
      const btn = $("#btn-use-saved");
      btn.classList.remove("hidden");
      btn.textContent = `重新授權上次的資料夾（${result.handle.name}）`;
    }
  } catch (e) {
    // 沒有已儲存的資料夾，讓使用者手動選擇即可
  }
}

// ---------- Tabs ----------
function initTabs() {
  $$(".tab-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      $$(".tab-btn").forEach((b) => b.classList.remove("active"));
      $$(".tab-panel").forEach((p) => p.classList.remove("active"));
      btn.classList.add("active");
      $(`#tab-${btn.dataset.tab}`).classList.add("active");
    });
  });
}

// ---------- 角色列表 ----------
function renderCharacterFilterOptions() {
  const elements = [...new Set(characters.map((c) => c.element))].filter(Boolean).sort();
  const classes = [...new Set(characters.map((c) => c.class))].filter(Boolean).sort();

  const elSelect = $("#char-filter-element");
  const clsSelect = $("#char-filter-class");
  elSelect.innerHTML = '<option value="">全部屬性</option>' + elements.map((e) => `<option value="${e}">${e}</option>`).join("");
  clsSelect.innerHTML = '<option value="">全部職業</option>' + classes.map((c) => `<option value="${c}">${c}</option>`).join("");

  $("#element-options").innerHTML = elements.map((e) => `<option value="${e}">`).join("");
  $("#class-options").innerHTML = classes.map((c) => `<option value="${c}">`).join("");
}

function renderCharacterList() {
  const search = $("#char-search").value.trim().toLowerCase();
  const filterEl = $("#char-filter-element").value;
  const filterCls = $("#char-filter-class").value;

  const filtered = characters.filter((c) => {
    const matchSearch = !search || c.name.toLowerCase().includes(search) || c.id.toLowerCase().includes(search);
    const matchEl = !filterEl || c.element === filterEl;
    const matchCls = !filterCls || c.class === filterCls;
    return matchSearch && matchEl && matchCls;
  });

  const list = $("#character-list");
  list.innerHTML = "";

  if (filtered.length === 0) {
    list.innerHTML = '<p class="empty">沒有符合條件的角色</p>';
    return;
  }

  for (const c of filtered) {
    const row = document.createElement("div");
    row.className = "admin-row";
    row.appendChild(makeThumb(c.icon, c.name, true));

    const main = document.createElement("div");
    main.className = "row-main";
    const title = document.createElement("div");
    title.className = "row-title";
    title.textContent = c.name;
    const meta = document.createElement("div");
    meta.className = "row-meta";
    meta.textContent = `${c.id} ｜ ${c.element} ｜ ${c.class} ｜ ${"★".repeat(c.rarity)}`;
    main.appendChild(title);
    main.appendChild(meta);
    row.appendChild(main);

    const editBtn = document.createElement("button");
    editBtn.type = "button";
    editBtn.className = "btn-secondary";
    editBtn.textContent = "編輯";
    editBtn.addEventListener("click", () => openCharacterForm(c));
    row.appendChild(editBtn);

    list.appendChild(row);
  }
}

// ---------- 角色表單 ----------
function resetSkillBlock(index, skill) {
  const block = $$(".skill-block")[index];
  block.querySelector(".skill-name").value = skill?.name || "";
  block.querySelector(".skill-description").value = skill?.description || "";
  block.querySelector(".skill-icon-file").value = "";
  const preview = block.querySelector(".skill-icon-preview");
  setPreviewFromPath(preview, skill?.icon, "技");
  block.querySelector(".skill-icon-path").textContent = skill?.icon || "";
}

function renderArtifactChecks(selectedIds) {
  const container = $("#char-artifact-checks");
  container.innerHTML = "";
  if (artifacts.length === 0) {
    container.innerHTML = '<p class="empty">尚未建立任何神器，請先到「神器管理」新增。</p>';
    return;
  }
  for (const a of artifacts) {
    const label = document.createElement("label");
    const cb = document.createElement("input");
    cb.type = "checkbox";
    cb.value = a.id;
    cb.checked = selectedIds.includes(a.id);
    label.appendChild(cb);
    label.appendChild(document.createTextNode(a.name));
    container.appendChild(label);
  }
}

function renderSetChecks(selectedIds) {
  const container = $("#char-set-checks");
  container.innerHTML = "";
  if (sets.length === 0) {
    container.innerHTML = '<p class="empty">尚未建立任何套裝，請先到「套裝管理」新增。</p>';
    return;
  }
  for (const s of sets) {
    const label = document.createElement("label");
    const cb = document.createElement("input");
    cb.type = "checkbox";
    cb.value = s.id;
    cb.checked = selectedIds.includes(s.id);
    label.appendChild(cb);
    label.appendChild(document.createTextNode(s.name));
    container.appendChild(label);
  }
}

function openCharacterForm(character) {
  pendingCharIcon = null;
  pendingSkillIcons = [null, null, null];
  pendingWeaponIcon = null;

  $("#character-form-title").textContent = character ? `編輯：${character.name}` : "新增角色";
  $("#char-original-id").value = character?.id || "";
  $("#char-id").value = character?.id || "";
  $("#char-id").readOnly = !!character;
  $("#char-name").value = character?.name || "";
  $("#char-english-name").value = character?.englishName || "";
  $("#char-element").value = character?.element || "";
  $("#char-class").value = character?.class || "";
  $("#char-rarity").value = character?.rarity || 5;
  $("#char-availability").value = character?.availability || "常駐";

  currentTags = [...(character?.tags || [])];
  refreshTagChips();

  $("#char-icon-file").value = "";
  setPreviewFromPath($("#char-icon-preview"), character?.icon, character?.name?.charAt(0));
  $("#char-icon-path").textContent = character?.icon || "";

  const skills = character?.skills || [];
  $$(".skill-block").forEach((block, i) => resetSkillBlock(i, skills[i]));

  $("#char-imprint-self-stat").value = character?.imprint?.self?.statType || "";
  $("#char-imprint-open-stat").value = character?.imprint?.open?.statType || "";
  currentImprintOpenSlots = new Set(character?.imprint?.open?.affectedSlots || []);
  renderImprintSlots();

  const weaponAvailable = character?.exclusiveWeapon?.available || false;
  $("#char-weapon-available").checked = weaponAvailable;
  $("#char-weapon-upload-row").classList.toggle("hidden", !weaponAvailable);
  $("#char-weapon-desc-row").classList.toggle("hidden", !weaponAvailable);
  $("#char-weapon-file").value = "";
  setPreviewFromPath($("#char-weapon-preview"), character?.exclusiveWeapon?.icon, "武");
  $("#char-weapon-path").textContent = character?.exclusiveWeapon?.icon || "";
  $("#char-weapon-description").value = character?.exclusiveWeapon?.description || "";

  renderArtifactChecks(character?.recommendedArtifacts || []);
  renderSetChecks(character?.recommendedSets || []);

  currentGuides = [...(character?.buildGuides || [])];
  refreshGuidesList();

  $("#char-release-date").value = character?.versionHistory?.releaseDate || "";
  currentPatches = [...(character?.versionHistory?.patches || [])];
  refreshPatchesList();
  $("#char-patch-date").value = "";
  $("#char-patch-note").value = "";
  $("#char-patch-url").value = "";

  $("#char-note").value = character?.note || "";

  $("#btn-delete-character").classList.toggle("hidden", !character);

  $("#character-form-overlay").classList.remove("hidden");
}

async function handleCharacterSubmit(e) {
  e.preventDefault();

  const originalId = $("#char-original-id").value;
  const id = $("#char-id").value.trim();

  if (!originalId && characters.some((c) => c.id === id)) {
    showToast(`id「${id}」已經存在，請換一個`, true);
    return;
  }

  const previous = originalId ? characters.find((c) => c.id === originalId) : null;

  try {
    let iconPath = previous?.icon || "";
    if (pendingCharIcon) {
      iconPath = `icons/characters/${id}${extOf(pendingCharIcon)}`;
      await writeBinaryFile(projectRoot, iconPath, pendingCharIcon);
    }

    const existingSkills = previous?.skills || [];
    const skills = [];
    for (let i = 0; i < 3; i++) {
      const block = $$(".skill-block")[i];
      const name = block.querySelector(".skill-name").value.trim();
      const description = block.querySelector(".skill-description").value.trim();
      let icon = existingSkills[i]?.icon || "";
      if (pendingSkillIcons[i]) {
        icon = `icons/skills/${id}/${i + 1}${extOf(pendingSkillIcons[i])}`;
        await writeBinaryFile(projectRoot, icon, pendingSkillIcons[i]);
      }
      if (name || description || icon) {
        skills.push({ id: `skill${i + 1}`, name, icon, description });
      }
    }

    const weaponAvailable = $("#char-weapon-available").checked;
    let weaponIcon = previous?.exclusiveWeapon?.icon || "";
    if (weaponAvailable && pendingWeaponIcon) {
      weaponIcon = `icons/weapons/${id}${extOf(pendingWeaponIcon)}`;
      await writeBinaryFile(projectRoot, weaponIcon, pendingWeaponIcon);
    }
    if (!weaponAvailable) weaponIcon = "";
    const weaponDescription = weaponAvailable ? $("#char-weapon-description").value.trim() : "";

    const recommendedArtifacts = $$("#char-artifact-checks input:checked").map((cb) => cb.value);
    const recommendedSets = $$("#char-set-checks input:checked").map((cb) => cb.value);

    const releaseDate = $("#char-release-date").value.trim();
    const versionHistory =
      releaseDate || currentPatches.length > 0
        ? { releaseDate, patches: [...currentPatches] }
        : null;

    const englishName = $("#char-english-name").value.trim();

    const character = {
      id,
      name: $("#char-name").value.trim(),
      ...(englishName ? { englishName } : {}),
      element: $("#char-element").value.trim(),
      class: $("#char-class").value.trim(),
      rarity: Number($("#char-rarity").value),
      availability: $("#char-availability").value,
      tags: [...currentTags],
      icon: iconPath,
      skills,
      imprint: {
        self: { statType: $("#char-imprint-self-stat").value },
        open: {
          statType: $("#char-imprint-open-stat").value,
          affectedSlots: IMPRINT_SLOT_ORDER.filter((s) => currentImprintOpenSlots.has(s)),
        },
      },
      exclusiveWeapon: { available: weaponAvailable, description: weaponDescription, ...(weaponIcon ? { icon: weaponIcon } : {}) },
      recommendedArtifacts,
      recommendedSets,
      buildGuides: [...currentGuides],
      ...(versionHistory ? { versionHistory } : {}),
      note: $("#char-note").value.trim(),
    };

    if (previous) {
      characters[characters.indexOf(previous)] = character;
    } else {
      characters.push(character);
    }

    await writeJSONFile(projectRoot, "data/characters.json", characters);
    await recordChangelog(previous ? "更新角色資料" : "新增角色", character.name);

    closeOverlay("character-form-overlay");
    renderCharacterFilterOptions();
    renderCharacterList();
    showToast(`已儲存「${character.name}」`);
  } catch (err) {
    console.error(err);
    showToast("儲存失敗：" + err.message, true);
  }
}

async function handleDeleteCharacter() {
  const originalId = $("#char-original-id").value;
  if (!originalId) return;
  const character = characters.find((c) => c.id === originalId);
  if (!confirm(`確定要刪除「${character.name}」嗎？這不會刪除已上傳的圖片檔案，只會移除資料。`)) return;

  characters = characters.filter((c) => c.id !== originalId);
  try {
    await writeJSONFile(projectRoot, "data/characters.json", characters);
    await recordChangelog("移除角色", character.name);
    closeOverlay("character-form-overlay");
    renderCharacterFilterOptions();
    renderCharacterList();
    showToast(`已刪除「${character.name}」`);
  } catch (err) {
    showToast("刪除失敗：" + err.message, true);
  }
}

// ---------- 神器管理 ----------
function renderArtifactList() {
  const list = $("#artifact-list");
  list.innerHTML = "";
  if (artifacts.length === 0) {
    list.innerHTML = '<p class="empty">尚未建立任何神器</p>';
    return;
  }
  for (const a of artifacts) {
    const row = document.createElement("div");
    row.className = "admin-row";
    row.appendChild(makeThumb(a.icon, a.name));

    const main = document.createElement("div");
    main.className = "row-main";
    const title = document.createElement("div");
    title.className = "row-title";
    title.textContent = a.name;
    const meta = document.createElement("div");
    meta.className = "row-meta";
    meta.textContent = `${a.id} ｜ ${a.applicableClass || "全職業通用"}`;
    main.appendChild(title);
    main.appendChild(meta);
    row.appendChild(main);

    const editBtn = document.createElement("button");
    editBtn.type = "button";
    editBtn.className = "btn-secondary";
    editBtn.textContent = "編輯";
    editBtn.addEventListener("click", () => openArtifactForm(a));
    row.appendChild(editBtn);

    list.appendChild(row);
  }
}

function openArtifactForm(artifact) {
  pendingArtifactIcon = null;
  $("#artifact-form-title").textContent = artifact ? `編輯：${artifact.name}` : "新增神器";
  $("#artifact-original-id").value = artifact?.id || "";
  $("#artifact-id").value = artifact?.id || "";
  $("#artifact-id").readOnly = !!artifact;
  $("#artifact-name").value = artifact?.name || "";
  $("#artifact-class").value = artifact?.applicableClass || "";
  $("#artifact-rarity").value = artifact?.rarity ?? "";
  $("#artifact-icon-file").value = "";
  setPreviewFromPath($("#artifact-icon-preview"), artifact?.icon, artifact?.name?.charAt(0));
  $("#artifact-icon-path").textContent = artifact?.icon || "";
  $("#artifact-effect").value = artifact?.effect || "";
  $("#artifact-note").value = artifact?.note || "";
  $("#btn-delete-artifact").classList.toggle("hidden", !artifact);
  $("#artifact-form-overlay").classList.remove("hidden");
}

async function handleArtifactSubmit(e) {
  e.preventDefault();
  const originalId = $("#artifact-original-id").value;
  const id = $("#artifact-id").value.trim();

  if (!originalId && artifacts.some((a) => a.id === id)) {
    showToast(`id「${id}」已經存在，請換一個`, true);
    return;
  }

  const previous = originalId ? artifacts.find((a) => a.id === originalId) : null;

  try {
    let icon = previous?.icon || "";
    if (pendingArtifactIcon) {
      icon = `icons/artifacts/${id}${extOf(pendingArtifactIcon)}`;
      await writeBinaryFile(projectRoot, icon, pendingArtifactIcon);
    }

    const rarityValue = $("#artifact-rarity").value;
    const artifact = {
      id,
      name: $("#artifact-name").value.trim(),
      icon,
      applicableClass: $("#artifact-class").value.trim() || null,
      rarity: rarityValue ? Number(rarityValue) : null,
      tags: previous?.tags || [],
      effect: $("#artifact-effect").value.trim(),
      note: $("#artifact-note").value.trim(),
    };

    if (previous) {
      artifacts[artifacts.indexOf(previous)] = artifact;
    } else {
      artifacts.push(artifact);
    }

    await writeJSONFile(projectRoot, "data/artifacts.json", artifacts);
    closeOverlay("artifact-form-overlay");
    renderArtifactList();
    showToast(`已儲存「${artifact.name}」`);
  } catch (err) {
    showToast("儲存失敗：" + err.message, true);
  }
}

async function handleDeleteArtifact() {
  const originalId = $("#artifact-original-id").value;
  if (!originalId) return;
  const artifact = artifacts.find((a) => a.id === originalId);
  if (!confirm(`確定要刪除「${artifact.name}」嗎？如果有角色正在推薦這件神器，該角色的推薦清單裡也會一併移除這個引用。`)) return;

  artifacts = artifacts.filter((a) => a.id !== originalId);
  characters = characters.map((c) => ({
    ...c,
    recommendedArtifacts: (c.recommendedArtifacts || []).filter((aid) => aid !== originalId),
  }));

  try {
    await writeJSONFile(projectRoot, "data/artifacts.json", artifacts);
    await writeJSONFile(projectRoot, "data/characters.json", characters);
    closeOverlay("artifact-form-overlay");
    renderArtifactList();
    renderCharacterList();
    showToast(`已刪除「${artifact.name}」`);
  } catch (err) {
    showToast("刪除失敗：" + err.message, true);
  }
}

// ---------- 套裝管理 ----------
function renderSetList() {
  const list = $("#set-list");
  list.innerHTML = "";
  if (sets.length === 0) {
    list.innerHTML = '<p class="empty">尚未建立任何套裝</p>';
    return;
  }
  for (const s of sets) {
    const row = document.createElement("div");
    row.className = "admin-row";
    row.appendChild(makeThumb(s.icon, s.name));

    const main = document.createElement("div");
    main.className = "row-main";
    const title = document.createElement("div");
    title.className = "row-title";
    title.textContent = s.name;
    const meta = document.createElement("div");
    meta.className = "row-meta";
    meta.textContent = s.id;
    main.appendChild(title);
    main.appendChild(meta);
    row.appendChild(main);

    const editBtn = document.createElement("button");
    editBtn.type = "button";
    editBtn.className = "btn-secondary";
    editBtn.textContent = "編輯";
    editBtn.addEventListener("click", () => openSetForm(s));
    row.appendChild(editBtn);

    list.appendChild(row);
  }
}

function openSetForm(set) {
  pendingSetIcon = null;
  $("#set-form-title").textContent = set ? `編輯：${set.name}` : "新增套裝";
  $("#set-original-id").value = set?.id || "";
  $("#set-id").value = set?.id || "";
  $("#set-id").readOnly = !!set;
  $("#set-name").value = set?.name || "";
  $("#set-icon-file").value = "";
  setPreviewFromPath($("#set-icon-preview"), set?.icon, set?.name?.charAt(0));
  $("#set-icon-path").textContent = set?.icon || "";
  $("#set-effect2").value = set?.effect2 || "";
  $("#set-effect4").value = set?.effect4 || "";
  $("#set-note").value = set?.note || "";
  $("#btn-delete-set").classList.toggle("hidden", !set);
  $("#set-form-overlay").classList.remove("hidden");
}

async function handleSetSubmit(e) {
  e.preventDefault();
  const originalId = $("#set-original-id").value;
  const id = $("#set-id").value.trim();

  if (!originalId && sets.some((s) => s.id === id)) {
    showToast(`id「${id}」已經存在，請換一個`, true);
    return;
  }

  const previous = originalId ? sets.find((s) => s.id === originalId) : null;

  try {
    let icon = previous?.icon || "";
    if (pendingSetIcon) {
      icon = `icons/sets/${id}${extOf(pendingSetIcon)}`;
      await writeBinaryFile(projectRoot, icon, pendingSetIcon);
    }

    const set = {
      id,
      name: $("#set-name").value.trim(),
      icon,
      effect2: $("#set-effect2").value.trim(),
      effect4: $("#set-effect4").value.trim(),
      tags: previous?.tags || [],
      note: $("#set-note").value.trim(),
    };

    if (previous) {
      sets[sets.indexOf(previous)] = set;
    } else {
      sets.push(set);
    }

    await writeJSONFile(projectRoot, "data/sets.json", sets);
    closeOverlay("set-form-overlay");
    renderSetList();
    showToast(`已儲存「${set.name}」`);
  } catch (err) {
    showToast("儲存失敗：" + err.message, true);
  }
}

async function handleDeleteSet() {
  const originalId = $("#set-original-id").value;
  if (!originalId) return;
  const set = sets.find((s) => s.id === originalId);
  if (!confirm(`確定要刪除「${set.name}」嗎？如果有角色正在推薦這個套裝，該角色的推薦清單裡也會一併移除這個引用。`)) return;

  sets = sets.filter((s) => s.id !== originalId);
  characters = characters.map((c) => ({
    ...c,
    recommendedSets: (c.recommendedSets || []).filter((sid) => sid !== originalId),
  }));

  try {
    await writeJSONFile(projectRoot, "data/sets.json", sets);
    await writeJSONFile(projectRoot, "data/characters.json", characters);
    closeOverlay("set-form-overlay");
    renderSetList();
    renderCharacterList();
    showToast(`已刪除「${set.name}」`);
  } catch (err) {
    showToast("刪除失敗：" + err.message, true);
  }
}

// ---------- 圖片上傳 input 綁定 ----------
function initImageInputs() {
  $("#char-icon-file").addEventListener("change", (e) => {
    const file = e.target.files[0];
    if (!file) return;
    pendingCharIcon = file;
    setPreviewFromFile($("#char-icon-preview"), file);
    $("#char-icon-path").textContent = `已選擇新圖片：${file.name}`;
  });

  $$(".skill-icon-file").forEach((input, i) => {
    input.addEventListener("change", (e) => {
      const file = e.target.files[0];
      if (!file) return;
      pendingSkillIcons[i] = file;
      const block = $$(".skill-block")[i];
      setPreviewFromFile(block.querySelector(".skill-icon-preview"), file);
      block.querySelector(".skill-icon-path").textContent = `已選擇新圖片：${file.name}`;
    });
  });

  $("#char-weapon-file").addEventListener("change", (e) => {
    const file = e.target.files[0];
    if (!file) return;
    pendingWeaponIcon = file;
    setPreviewFromFile($("#char-weapon-preview"), file);
    $("#char-weapon-path").textContent = `已選擇新圖片：${file.name}`;
  });

  $("#char-weapon-available").addEventListener("change", (e) => {
    $("#char-weapon-upload-row").classList.toggle("hidden", !e.target.checked);
    $("#char-weapon-desc-row").classList.toggle("hidden", !e.target.checked);
  });

  $("#artifact-icon-file").addEventListener("change", (e) => {
    const file = e.target.files[0];
    if (!file) return;
    pendingArtifactIcon = file;
    setPreviewFromFile($("#artifact-icon-preview"), file);
    $("#artifact-icon-path").textContent = `已選擇新圖片：${file.name}`;
  });

  $("#set-icon-file").addEventListener("change", (e) => {
    const file = e.target.files[0];
    if (!file) return;
    pendingSetIcon = file;
    setPreviewFromFile($("#set-icon-preview"), file);
    $("#set-icon-path").textContent = `已選擇新圖片：${file.name}`;
  });
}

function initChipInputs() {
  $("#char-tags-input").addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      const val = e.target.value.trim();
      if (val) {
        currentTags.push(val);
        refreshTagChips();
        e.target.value = "";
      }
    }
  });

  $("#char-guides-input").addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      const val = e.target.value.trim();
      if (val) {
        currentGuides.push(val);
        refreshGuidesList();
        e.target.value = "";
      }
    }
  });

  $("#greeting-input").addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      submitGreetingInput();
    }
  });
  $("#btn-add-greeting").addEventListener("click", submitGreetingInput);

  $("#btn-add-patch").addEventListener("click", () => {
    const date = $("#char-patch-date").value;
    const note = $("#char-patch-note").value.trim();
    const sourceUrl = $("#char-patch-url").value.trim();
    if (!date || !note) {
      showToast("請至少填寫調整日期與簡述", true);
      return;
    }
    currentPatches.push({ date, note, ...(sourceUrl ? { sourceUrl } : {}) });
    refreshPatchesList();
    $("#char-patch-date").value = "";
    $("#char-patch-note").value = "";
    $("#char-patch-url").value = "";
  });
}

function initFormClosers() {
  $$("[data-close]").forEach((btn) => {
    btn.addEventListener("click", () => closeOverlay(btn.dataset.close));
  });
}

function initImprintButtons() {
  $$(".slot-box").forEach((box) => {
    box.addEventListener("click", () => toggleImprintSlot(box.dataset.slot));
  });
}

// ---------- 初始化 ----------
function init() {
  document.documentElement.dataset.theme = localStorage.getItem("e7-theme") || "light";

  if (!window.showDirectoryPicker) {
    $("#connect-status").textContent = "你的瀏覽器不支援 File System Access API，請改用 Chrome 或 Edge 開啟這個頁面。";
    $("#btn-pick-folder").disabled = true;
    return;
  }

  initTabs();
  initImageInputs();
  initChipInputs();
  initFormClosers();
  initImprintButtons();

  $("#btn-pick-folder").addEventListener("click", handlePickFolder);
  $("#btn-use-saved").addEventListener("click", handleUseSaved);

  $("#char-search").addEventListener("input", renderCharacterList);
  $("#char-filter-element").addEventListener("change", renderCharacterList);
  $("#char-filter-class").addEventListener("change", renderCharacterList);
  $("#btn-add-character").addEventListener("click", () => openCharacterForm(null));
  $("#character-form").addEventListener("submit", handleCharacterSubmit);
  $("#btn-cancel-character").addEventListener("click", () => closeOverlay("character-form-overlay"));
  $("#btn-delete-character").addEventListener("click", handleDeleteCharacter);

  $("#btn-add-artifact").addEventListener("click", () => openArtifactForm(null));
  $("#artifact-form").addEventListener("submit", handleArtifactSubmit);
  $("#btn-delete-artifact").addEventListener("click", handleDeleteArtifact);

  $("#btn-add-set").addEventListener("click", () => openSetForm(null));
  $("#set-form").addEventListener("submit", handleSetSubmit);
  $("#btn-delete-set").addEventListener("click", handleDeleteSet);

  tryAutoRestore();
}

document.addEventListener("DOMContentLoaded", init);
