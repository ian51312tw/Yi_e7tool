let allCharacters = [];

const cardList = document.getElementById("card-list");
const elementFilter = document.getElementById("filter-element");
const classFilter = document.getElementById("filter-class");

async function loadCharacters() {
  const response = await fetch("data/characters.json");
  allCharacters = await response.json();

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

function renderCards(characters) {
  cardList.innerHTML = "";

  if (characters.length === 0) {
    cardList.innerHTML = "<p>沒有符合條件的角色</p>";
    return;
  }

  for (const c of characters) {
    const card = document.createElement("div");
    card.className = "card";
    card.innerHTML = `
      <h2>${c.name}</h2>
      <div class="meta">
        屬性：${c.element}<br>
        職業：${c.class}<br>
        <span class="rarity">${"★".repeat(c.rarity)}</span>
      </div>
    `;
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

loadCharacters().catch((err) => {
  cardList.innerHTML = `<p>讀取資料失敗：${err.message}</p>`;
  console.error(err);
});
