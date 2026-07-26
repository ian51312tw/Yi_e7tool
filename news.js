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

const PAGE_SIZE = 10;
let orderedNews = [];
let currentPage = 1;

// 依年份分組（新年份在前），每個年份內部由早到晚排序，
// 所以整份清單第一筆就是「今年最早的更新消息」。
function buildOrderedList(news) {
  const years = [...new Set(news.map((n) => n.date.slice(0, 4)))].sort((a, b) => b.localeCompare(a));
  const ordered = [];
  for (const year of years) {
    const yearItems = news
      .filter((n) => n.date.slice(0, 4) === year)
      .sort((a, b) => a.date.localeCompare(b.date));
    ordered.push(...yearItems);
  }
  return ordered;
}

function renderPage() {
  const listEl = document.getElementById("news-page-list");
  listEl.innerHTML = "";

  if (orderedNews.length === 0) {
    listEl.innerHTML = '<p class="news-empty">目前沒有更新訊息</p>';
    renderPagination();
    return;
  }

  const start = (currentPage - 1) * PAGE_SIZE;
  const pageItems = orderedNews.slice(start, start + PAGE_SIZE);

  let lastYear = null;
  for (const item of pageItems) {
    const year = item.date.slice(0, 4);
    if (year !== lastYear) {
      const heading = document.createElement("h2");
      heading.className = "news-year-heading";
      heading.textContent = `${year} 年`;
      listEl.appendChild(heading);
      lastYear = year;
    }

    const card = document.createElement("a");
    card.className = "news-page-item";
    card.href = item.url || "#";
    card.target = "_blank";
    card.rel = "noopener";

    const date = document.createElement("div");
    date.className = "news-page-date";
    date.textContent = item.date;

    const title = document.createElement("div");
    title.className = "news-page-title";
    title.textContent = item.title;

    const preview = document.createElement("div");
    preview.className = "news-page-preview";
    preview.textContent = item.preview || "";

    card.appendChild(date);
    card.appendChild(title);
    card.appendChild(preview);
    listEl.appendChild(card);
  }

  renderPagination();
}

function renderPagination() {
  const container = document.getElementById("news-pagination");
  container.innerHTML = "";

  const totalPages = Math.max(1, Math.ceil(orderedNews.length / PAGE_SIZE));
  if (totalPages <= 1) return;

  const goTo = (page) => {
    currentPage = page;
    renderPage();
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const prevBtn = document.createElement("button");
  prevBtn.type = "button";
  prevBtn.className = "news-page-btn";
  prevBtn.textContent = "← 上一頁";
  prevBtn.disabled = currentPage === 1;
  prevBtn.addEventListener("click", () => goTo(currentPage - 1));
  container.appendChild(prevBtn);

  for (let p = 1; p <= totalPages; p++) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "news-page-btn" + (p === currentPage ? " active" : "");
    btn.textContent = String(p);
    btn.addEventListener("click", () => goTo(p));
    container.appendChild(btn);
  }

  const nextBtn = document.createElement("button");
  nextBtn.type = "button";
  nextBtn.className = "news-page-btn";
  nextBtn.textContent = "下一頁 →";
  nextBtn.disabled = currentPage === totalPages;
  nextBtn.addEventListener("click", () => goTo(currentPage + 1));
  container.appendChild(nextBtn);
}

async function init() {
  initThemeToggle();
  try {
    const news = await (await fetch("data/news.json")).json();
    orderedNews = buildOrderedList(news);
    renderPage();
  } catch (err) {
    document.getElementById("news-page-list").innerHTML = '<p class="news-empty">讀取更新訊息失敗</p>';
    console.error(err);
  }
}

init();
