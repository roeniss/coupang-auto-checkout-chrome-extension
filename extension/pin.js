/**
 * 결제 비밀번호 보관
 *
 * 디스크에 남거나 다른 기기로 동기화되지 않도록 메모리에만 있는 storage.session에 저장한다.
 * storage.session은 콘텐츠 스크립트에서 직접 읽을 수 없으므로, 백그라운드가 결제 비밀번호 페이지에만 전달한다.
 */

/** 같은 결제에서 비밀번호를 다시 전달하지 않는 시간 */
const REUSE_DELAY = 10 * 60 * 1000;

export async function loadPin() {
  const { pin } = await chrome.storage.session.get("pin");
  return pin ?? null;
}

export async function savePin(pin) {
  await chrome.storage.session.remove("lastUse");
  await chrome.storage.session.set({ pin });
}

export async function removePin() {
  await chrome.storage.session.remove("pin");
}

/**
 * 자동 입력용으로 비밀번호를 꺼냄
 *
 * 비밀번호가 틀리면 비밀번호 창이 다시 열리는데, 그때마다 자동으로 입력하면 오류 횟수가 쌓여 결제가 잠길 수 있다.
 * 그래서 같은 결제에서는 한 번만 전달하고, 비밀번호를 다시 저장하면 초기화한다.
 * @param {string} checkout 결제를 구분하는 값
 */
export async function takePin(checkout) {
  const { lastUse } = await chrome.storage.session.get("lastUse");
  if (lastUse?.checkout === checkout && Date.now() - lastUse.time < REUSE_DELAY) return null;

  const pin = await loadPin();
  if (pin) await chrome.storage.session.set({ lastUse: { checkout, time: Date.now() } });
  return pin;
}
