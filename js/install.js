// 홈 화면에 추가(PWA) 안내
// - 안드로이드 크롬: 브라우저가 주는 설치 창을 버튼으로 연다
// - 아이폰 사파리: 설치 창이 없어서 "공유 → 홈 화면에 추가" 방법을 보여 준다
const DISMISS_KEY = "coco-playground-install-dismissed-v1";

const isStandalone = () =>
  window.matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
const isIos = () => /iphone|ipad|ipod/i.test(navigator.userAgent)
  || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

function wasDismissed() {
  try {
    return localStorage.getItem(DISMISS_KEY) === "1";
  } catch {
    return false;
  }
}

function rememberDismiss() {
  try {
    localStorage.setItem(DISMISS_KEY, "1");
  } catch (error) {
    console.warn("[install] 닫기 기록을 저장하지 못했어요.", error);
  }
}

/** @param {{bar: HTMLElement, button: HTMLElement, close: HTMLElement, iosGuide: HTMLDialogElement}} els */
export function setupInstall({ bar, button, close, iosGuide }, inApp) {
  if (isStandalone() || inApp) return;
  let deferredPrompt = null;
  const show = () => { if (!wasDismissed()) bar.hidden = false; };
  const hide = () => { bar.hidden = true; };

  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    deferredPrompt = event;
    show();
  });
  window.addEventListener("appinstalled", hide);
  if (isIos()) show();

  button.addEventListener("click", async () => {
    if (deferredPrompt) {
      deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      deferredPrompt = null;
      if (outcome === "accepted") hide();
      return;
    }
    iosGuide.showModal();
  });
  close.addEventListener("click", () => { rememberDismiss(); hide(); });
}
