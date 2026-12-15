// 구글 시트(CSV)에서 앱 목록을 읽어 오고, 마지막 목록을 폰에 저장해 둔다.
const CACHE_KEY = "coco-playground-apps-v1";

// 시트 첫 줄(제목)과 앱 안에서 쓰는 이름을 이어 준다
const HEADER_MAP = Object.freeze({
  "이름": "name",
  "링크": "url",
  "아이콘": "icon",
  "설명": "desc",
  "분야": "category",
  "나이": "age",
  "추가일": "added",
  "보이기": "visible",
  "동화링크": "story",
  "순서": "order",
});
const HIDDEN_VALUES = new Set(["x", "n", "no", "false", "0", "아니오", "숨김"]);
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/** CSV 글을 줄·칸 배열로 바꾼다. 따옴표 안의 쉼표·줄바꿈도 처리한다. */
export function parseCsv(text) {
  const rows = [];
  let row = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') { cell += '"'; i += 1; }
      else if (ch === '"') quoted = false;
      else cell += ch;
      continue;
    }
    if (ch === '"') quoted = true;
    else if (ch === ",") { row.push(cell); cell = ""; }
    else if (ch === "\n") { row.push(cell); rows.push(row); row = []; cell = ""; }
    else if (ch !== "\r") cell += ch;
  }
  if (cell !== "" || row.length > 0) { row.push(cell); rows.push(row); }
  return rows;
}

const isSafeUrl = (value) => {
  try {
    return new URL(value).protocol === "https:";
  } catch {
    return false;
  }
};

/** 한 줄을 앱 정보로 바꾼다. 쓸 수 없는 줄이면 null */
export function normalizeApp(raw) {
  const name = String(raw.name ?? "").trim();
  const url = String(raw.url ?? "").trim();
  if (!name || !isSafeUrl(url)) return null;
  if (HIDDEN_VALUES.has(String(raw.visible ?? "").trim().toLowerCase())) return null;
  const added = String(raw.added ?? "").trim();
  const story = String(raw.story ?? "").trim();
  const order = Number.parseInt(String(raw.order ?? "").trim(), 10);
  return Object.freeze({
    name,
    url,
    icon: String(raw.icon ?? "").trim() || "🎈",
    desc: String(raw.desc ?? "").trim(),
    category: String(raw.category ?? "").trim() || "기타",
    age: String(raw.age ?? "").trim(),
    added: DATE_PATTERN.test(added) ? added : "",
    story: isSafeUrl(story) ? story : "",
    order: Number.isFinite(order) ? order : null,
  });
}

export function rowsToApps(rows) {
  if (rows.length < 2) return [];
  const keys = rows[0].map((title) => HEADER_MAP[title.trim()] ?? null);
  return rows.slice(1)
    .map((cells) => Object.fromEntries(keys.map((key, i) => [key, cells[i] ?? ""]).filter(([key]) => key)))
    .map(normalizeApp)
    .filter(Boolean);
}

function readCache() {
  try {
    const saved = JSON.parse(localStorage.getItem(CACHE_KEY) ?? "null");
    return Array.isArray(saved) ? saved.map(normalizeApp).filter(Boolean) : null;
  } catch (error) {
    console.warn("[sheet] 저장된 목록을 읽지 못했어요.", error);
    return null;
  }
}

function writeCache(apps) {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(apps));
  } catch (error) {
    console.warn("[sheet] 목록을 저장하지 못했어요.", error);
  }
}

async function fetchSheet(url, timeoutMs) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, { signal: controller.signal, cache: "no-store" });
    if (!response.ok) throw new Error(`시트 응답 ${response.status}`);
    return rowsToApps(parseCsv(await response.text()));
  } finally {
    clearTimeout(timer);
  }
}

/**
 * 목록 고르는 순서: 시트(최신) → 폰에 저장된 마지막 목록 → 기본 목록
 * @returns {Promise<{apps: object[], source: "sheet"|"cache"|"default"}>}
 */
export async function loadApps({ sheetUrl, timeoutMs, defaults }) {
  const fallbackDefaults = defaults.map(normalizeApp).filter(Boolean);
  if (!sheetUrl) return { apps: fallbackDefaults, source: "default" };
  try {
    const apps = await fetchSheet(sheetUrl, timeoutMs);
    if (apps.length === 0) throw new Error("시트에 보여 줄 앱이 없어요");
    writeCache(apps);
    return { apps, source: "sheet" };
  } catch (error) {
    console.warn("[sheet] 시트를 불러오지 못해 저장된 목록을 씁니다.", error);
    const cached = readCache();
    return cached?.length ? { apps: cached, source: "cache" } : { apps: fallbackDefaults, source: "default" };
  }
}
