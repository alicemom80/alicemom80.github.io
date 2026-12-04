// 오프라인에서도 열리도록 화면 파일과 아이콘 그림을 저장해 둔다.
// 화면 파일을 고치면 VERSION 숫자를 올려 주세요.
const VERSION = "v2";
const SHELL_CACHE = `coco-playground-shell-${VERSION}`;
const IMAGE_CACHE = "coco-playground-images-v1";
const SHELL_FILES = [
  "./", "index.html", "styles.css", "config.js", "apps-default.js",
  "js/app.js", "js/sheet.js", "js/icons.js", "js/favorites.js", "js/outside.js", "js/install.js",
  "manifest.webmanifest", "icons/coco.png", "icons/app-192.png", "images/bg-playground.webp",
];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(SHELL_CACHE).then((cache) => cache.addAll(SHELL_FILES)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys
        .filter((key) => key.startsWith("coco-playground-shell-") && key !== SHELL_CACHE)
        .map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

const isImage = (request) => request.destination === "image";
const isSameOrigin = (url) => url.origin === self.location.origin;

// 그림: 저장된 것을 먼저 쓴다 (한 번 받으면 다시 안 받음)
async function cacheFirst(request) {
  const cache = await caches.open(IMAGE_CACHE);
  const hit = await cache.match(request);
  if (hit) return hit;
  const response = await fetch(request);
  if (response.ok || response.type === "opaque") cache.put(request, response.clone());
  return response;
}

// 화면 파일: 새 것을 먼저 받고, 안 되면 저장된 것
async function networkFirst(request) {
  const cache = await caches.open(SHELL_CACHE);
  try {
    const response = await fetch(request);
    if (response.ok) cache.put(request, response.clone());
    return response;
  } catch (error) {
    const hit = await cache.match(request, { ignoreSearch: true });
    if (hit) return hit;
    throw error;
  }
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (isImage(request)) event.respondWith(cacheFirst(request));
  else if (isSameOrigin(url)) event.respondWith(networkFirst(request));
});
