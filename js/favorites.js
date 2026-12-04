// 즐겨찾기: 사용자 폰(브라우저) 안에만 저장한다. 앱 링크로 구분한다.
const FAV_KEY = "coco-playground-favorites-v1";

export function loadFavorites() {
  try {
    const saved = JSON.parse(localStorage.getItem(FAV_KEY) ?? "[]");
    return new Set(Array.isArray(saved) ? saved.filter((v) => typeof v === "string") : []);
  } catch (error) {
    console.warn("[favorites] 즐겨찾기를 읽지 못했어요.", error);
    return new Set();
  }
}

/** 바뀐 새 즐겨찾기 묶음을 돌려준다 (원래 묶음은 그대로 둔다). */
export function toggleFavorite(favorites, url) {
  const next = new Set(favorites);
  if (next.has(url)) next.delete(url);
  else next.add(url);
  try {
    localStorage.setItem(FAV_KEY, JSON.stringify([...next]));
  } catch (error) {
    console.warn("[favorites] 즐겨찾기를 저장하지 못했어요.", error);
  }
  return next;
}
