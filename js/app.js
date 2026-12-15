// 코끼리의 놀이터: 앱 카드 그리기, 분야 고르기, 즐겨찾기, NEW 배지
import { loadApps } from "./sheet.js";
import { createIcon } from "./icons.js";
import { loadFavorites, toggleFavorite } from "./favorites.js";
import { isInApp, openOutside } from "./outside.js";
import { setupInstall } from "./install.js";

const config = window.PLAYGROUND_CONFIG;
const DAY_MS = 24 * 60 * 60 * 1000;
const TOAST_MS = 6000;
const ALL = "전체";
const FAVS = "즐겨찾기";
const CATEGORY_CLASS = Object.freeze({ "수학": "math", "한글": "hangul", "영어": "english" });

const $ = (id) => document.getElementById(id);
const els = {
  tabs: $("tabs"),
  grid: $("grid"),
  empty: $("empty"),
  toast: $("toast"),
  inappBar: $("inapp-bar"),
  inappOpen: $("inapp-open"),
  copyright: $("copyright"),
};

let state = { apps: [], favorites: loadFavorites(), tab: ALL };
const setState = (patch) => { state = { ...state, ...patch }; render(); };

let toastTimer = 0;
function toast(message) {
  els.toast.textContent = message;
  els.toast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { els.toast.hidden = true; }, TOAST_MS);
}

export function isNew(added, now = Date.now(), days = config.NEW_BADGE_DAYS) {
  if (!added) return false;
  const time = new Date(`${added}T00:00:00`).getTime();
  return Number.isFinite(time) && now - time >= 0 && now - time < days * DAY_MS;
}

function visibleApps() {
  const { apps, favorites, tab } = state;
  const picked = tab === ALL ? apps
    : tab === FAVS ? apps.filter((app) => favorites.has(app.url))
      : apps.filter((app) => app.category === tab);
  // 분야 탭에서는 시트의 '순서'(1단계, 2단계…) 대로. 순서가 없으면 시트 순서 그대로
  const ordered = tab === ALL || tab === FAVS ? picked
    : [...picked].sort((a, b) => (a.order ?? Infinity) - (b.order ?? Infinity));
  // 즐겨찾기한 앱을 맨 위로 (원래 순서는 유지)
  return [...ordered.filter((a) => favorites.has(a.url)), ...ordered.filter((a) => !favorites.has(a.url))];
}

function tabNames() {
  const categories = [...new Set(state.apps.map((app) => app.category))];
  return [ALL, ...(state.favorites.size ? [FAVS] : []), ...categories];
}

function renderTabs() {
  const names = tabNames();
  if (!names.includes(state.tab)) state = { ...state, tab: ALL };
  els.tabs.replaceChildren(...names.map((name) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = `tab tab--${CATEGORY_CLASS[name] ?? (name === FAVS ? "fav" : "all")}`;
    button.textContent = name === FAVS ? "⭐ 즐겨찾기" : name;
    button.setAttribute("aria-pressed", String(name === state.tab));
    button.addEventListener("click", () => setState({ tab: name }));
    return button;
  }));
}

function openApp(event, url) {
  if (!isInApp()) return;
  event.preventDefault();
  openOutside(url, toast);
}

// 동화가 있는 카드: 📖 동화 보기(큰 버튼) + 🎮 바로 놀이(작은 버튼)
function createActions(app) {
  const make = (className, text, url, label) => {
    const a = document.createElement("a");
    a.className = className;
    a.href = url;
    a.textContent = text;
    a.setAttribute("aria-label", `${app.name} ${label}`);
    a.addEventListener("click", (event) => openApp(event, url));
    return a;
  };
  const row = document.createElement("div");
  row.className = "card__actions";
  row.append(
    make("card__btn card__btn--story", "📖 동화 보기", app.story, "동화 보기"),
    make("card__btn card__btn--play", "🎮 바로 놀이", app.url, "바로 놀이"),
  );
  return row;
}

function createCard(app, index) {
  const item = document.createElement("li");
  item.className = `card card--${CATEGORY_CLASS[app.category] ?? "etc"}`;
  item.style.setProperty("--delay", `${Math.min(index, 12) * 40}ms`);

  const link = document.createElement("a");
  link.className = "card__link";
  link.href = app.url;
  link.addEventListener("click", (event) => openApp(event, app.url));

  const name = document.createElement("strong");
  name.className = "card__name";
  name.textContent = app.name;
  const desc = document.createElement("span");
  desc.className = "card__desc";
  desc.textContent = app.desc;
  const meta = document.createElement("span");
  meta.className = "card__meta";
  meta.textContent = [app.category, app.age].filter(Boolean).join(" · ");
  link.append(createIcon(app.icon), name, desc, meta);

  if (isNew(app.added)) {
    const badge = document.createElement("span");
    badge.className = "badge-new";
    badge.textContent = "NEW";
    item.append(badge);
  }

  const fav = state.favorites.has(app.url);
  const star = document.createElement("button");
  star.type = "button";
  star.className = "card__fav";
  star.textContent = fav ? "★" : "☆";
  star.setAttribute("aria-pressed", String(fav));
  star.setAttribute("aria-label", `${app.name} 즐겨찾기${fav ? " 빼기" : " 하기"}`);
  star.addEventListener("click", () => setState({ favorites: toggleFavorite(state.favorites, app.url) }));

  item.append(link, star);
  if (app.story) item.append(createActions(app));
  return item;
}

function render() {
  renderTabs();
  const apps = visibleApps();
  els.grid.replaceChildren(...apps.map(createCard));
  els.empty.hidden = apps.length > 0;
}

function setupInApp() {
  if (!isInApp()) return;
  els.inappBar.hidden = false;
  els.inappOpen.addEventListener("click", () => openOutside(location.href, toast));
}

async function start() {
  els.copyright.textContent = `© ${config.COPYRIGHT_YEAR} alicemom80. All rights reserved.`;
  setupInApp();
  setupInstall({
    bar: $("install-bar"), button: $("install-open"), close: $("install-close"), iosGuide: $("ios-guide"),
  }, isInApp());
  $("ios-guide-close").addEventListener("click", () => $("ios-guide").close());

  const { apps, source } = await loadApps({
    sheetUrl: config.SHEET_CSV_URL, timeoutMs: config.FETCH_TIMEOUT_MS, defaults: window.DEFAULT_APPS,
  });
  document.body.dataset.source = source;
  setState({ apps });

  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("sw.js").catch((error) => console.warn("[sw] 등록 실패", error));
  }
}

start();
