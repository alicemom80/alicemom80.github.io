// 아이콘 칸 값을 그림 주소로 바꾼다.
// - https 주소: 그대로
// - 그림 파일 이름(math1.png): icons 폴더 안 그림
// - 이모지(🦁): Microsoft Fluent Emoji 3D 그림 (MIT 라이선스)
const FLUENT_BASE = "https://cdn.jsdelivr.net/npm/@lobehub/fluent-emoji-3d@1/assets/";
const FILE_PATTERN = /^[\w.-]+\.(png|webp|jpe?g|svg)$/i;
const VARIATION_SELECTOR = "fe0f";

const toCodepoints = (emoji) => [...emoji].map((ch) => ch.codePointAt(0).toString(16)).join("-");

/** 차례대로 시도할 그림 주소 목록. 모두 실패하면 글자(이모지)로 보여 준다. */
export function iconSources(icon) {
  if (/^https:\/\//i.test(icon)) return [icon];
  if (FILE_PATTERN.test(icon)) return [`icons/${icon}`];
  const full = toCodepoints(icon);
  const plain = full.split("-").filter((cp) => cp !== VARIATION_SELECTOR).join("-");
  return [...new Set([full, plain])].map((cp) => `${FLUENT_BASE}${cp}.webp`);
}

export const isEmojiIcon = (icon) => !/^https:\/\//i.test(icon) && !FILE_PATTERN.test(icon);

/** 아이콘 그림 요소를 만든다. 그림이 안 열리면 다음 주소, 끝까지 안 되면 이모지 글자. */
export function createIcon(icon, alt = "") {
  const box = document.createElement("span");
  box.className = "icon";
  const img = document.createElement("img");
  img.alt = alt;
  img.loading = "lazy";
  img.decoding = "async";
  const sources = iconSources(icon);
  let index = 0;
  img.addEventListener("error", () => {
    index += 1;
    if (index < sources.length) {
      img.src = sources[index];
      return;
    }
    img.remove();
    box.textContent = isEmojiIcon(icon) ? icon : "🎈";
    box.classList.add("icon--text");
  });
  img.src = sources[0];
  box.append(img);
  return box;
}
