// 오프라인에서도 열리도록 화면 파일과 아이콘 그림을 저장해 둔다.
// 화면 파일이나 그림을 고치면 VERSION 숫자를 올려 주세요.
// 그림을 바꿔도 VERSION 을 올리면 폰에 저장된 예전 그림이 지워지고 새 그림을 받는다.
const VERSION = "v11";
const SHELL_CACHE = `coco-playground-shell-${VERSION}`;
const IMAGE_CACHE = `coco-playground-images-${VERSION}`;
const SHELL_FILES = [
  "./", "index.html", "styles.css", "config.js", "apps-default.js",
  "js/app.js", "js/sheet.js", "js/icons.js", "js/favorites.js", "js/outside.js", "js/install.js",
  "manifest.webmanifest", "icons/coco.png", "icons/app-192.png", "images/bg-playground.webp",
];

// 깃허브 페이지는 파일을 브라우저에 10분 동안 저장해 두라고 알려 준다.
// 그대로 두면 새로 배포해도 예전 파일을 받으므로, 놀이터 파일은 항상 서버에 새로 확인한다.
const fresh = (request) => (request.mode === "navigate"
  ? new Request(request.url, { cache: "no-cache" })
  : new Request(request, { cache: "no-cache" }));

self.addEventListener("install", (event) => {
  const requests = SHELL_FILES.map((file) => new Request(file, { cache: "reload" }));
  event.waitUntil(caches.open(SHELL_CACHE).then((cache) => cache.addAll(requests)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys
        .filter((key) => key.startsWith("coco-playground-") && key !== SHELL_CACHE && key !== IMAGE_CACHE)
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
  const sameOrigin = isSameOrigin(new URL(request.url));
  const response = await fetch(sameOrigin ? fresh(request) : request);
  if (response.ok || response.type === "opaque") cache.put(request, response.clone());
  return response;
}

// 화면 파일: 새 것을 먼저 받고, 안 되면 저장된 것
async function networkFirst(request) {
  const cache = await caches.open(SHELL_CACHE);
  try {
    const response = await fetch(fresh(request));
    if (response.ok) cache.put(request, response.clone());
    return response;
  } catch (error) {
    const hit = await cache.match(request, { ignoreSearch: true });
    if (hit) return hit;
    throw error;
  }
}

// 이 놀이터는 주소 맨 앞(/)에 있어서, 같은 주소 아래의 다른 앱(/math1/ 등)까지 이 일꾼이 볼 수 있다.
// 그래서 놀이터 자기 파일과, 놀이터 화면이 부른 그림만 다루고 나머지는 손대지 않는다.
const HUB_FILES = new Set(["", "index.html", "styles.css", "config.js", "apps-default.js", "manifest.webmanifest"]);
const HUB_FOLDERS = ["js/", "icons/", "images/"];
const SCOPE_PATH = new URL(self.registration.scope).pathname;

function hubRelative(url) {
  if (!isSameOrigin(url) || !url.pathname.startsWith(SCOPE_PATH)) return null;
  return url.pathname.slice(SCOPE_PATH.length);
}

const isHubFile = (url) => {
  const rel = hubRelative(url);
  return rel !== null && (HUB_FILES.has(rel) || HUB_FOLDERS.some((folder) => rel.startsWith(folder)));
};

const isFromHubPage = (request) => {
  if (!request.referrer) return false;
  return isHubFile(new URL(request.referrer));
};

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (isHubFile(url)) {
    event.respondWith(isImage(request) ? cacheFirst(request) : networkFirst(request));
  } else if (!isSameOrigin(url) && isImage(request) && isFromHubPage(request)) {
    event.respondWith(cacheFirst(request)); // 3D 이모지 그림
  }
});
