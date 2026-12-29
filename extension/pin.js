/**
 * 결제 비밀번호 보관
 *
 * 브라우저를 다시 켜도 유지되도록 이 기기에 저장한다. (다른 기기로 동기화하지 않음)
 * 비밀번호는 AES-GCM으로 암호화해 storage.local에, 키는 내보낼 수 없는 CryptoKey로 IndexedDB에 따로 둔다.
 * 파일에서 비밀번호가 그대로 보이지 않게 하는 용도이며, 이 브라우저를 쓸 수 있는 사람까지 막지는 못한다.
 */

/** 같은 결제에서 비밀번호를 다시 전달하지 않는 시간 */
const REUSE_DELAY = 10 * 60 * 1000;

export async function savePin(pin) {
  await chrome.storage.session.remove("lastUse");

  // 저장하는 도중에 팝업이 닫혀도 전에 저장한 비밀번호를 풀 수 있도록 키는 바꾸지 않음
  const key = (await loadKey()) ?? (await createKey());
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const data = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    key,
    new TextEncoder().encode(pin),
  );
  await chrome.storage.local.set({ pin: { iv: [...iv], data: [...new Uint8Array(data)] } });
}

/** @returns {Promise<string | null>} 저장된 적이 없거나 복호화할 수 없으면 null */
export async function loadPin() {
  const { pin } = await chrome.storage.local.get("pin");
  const key = await loadKey();
  if (!pin?.data || !key) return null;

  try {
    const iv = new Uint8Array(pin.iv);
    const data = new Uint8Array(pin.data);
    return new TextDecoder().decode(
      await crypto.subtle.decrypt({ name: "AES-GCM", iv }, key, data),
    );
  } catch {
    return null;
  }
}

export async function removePin() {
  await chrome.storage.local.remove("pin");
  await useKeyStore("readwrite", (store) => store.delete("pin"));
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

/**
 * 결제하기 자동 클릭을 결제마다 한 번만 허용
 * @param {string} checkout 결제를 구분하는 값
 */
export async function claimAutoPay(checkout) {
  const { lastAutoPay } = await chrome.storage.session.get("lastAutoPay");
  if (lastAutoPay?.checkout === checkout && Date.now() - lastAutoPay.time < REUSE_DELAY) {
    return false;
  }
  await chrome.storage.session.set({ lastAutoPay: { checkout, time: Date.now() } });
  return true;
}

function loadKey() {
  return useKeyStore("readonly", (store) => store.get("pin"));
}

async function createKey() {
  const algorithm = { name: "AES-GCM", length: 256 };
  const key = await crypto.subtle.generateKey(algorithm, false, ["encrypt", "decrypt"]);
  await useKeyStore("readwrite", (store) => store.put(key, "pin"));
  return key;
}

/**
 * @param {IDBTransactionMode} mode
 * @param {(store: IDBObjectStore) => IDBRequest} run
 */
function useKeyStore(mode, run) {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open("pin", 1);
    open.onupgradeneeded = () => open.result.createObjectStore("keys");
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      const transaction = db.transaction("keys", mode);
      const request = run(transaction.objectStore("keys"));
      transaction.oncomplete = () => resolve(request.result);
      transaction.onabort = () => reject(transaction.error);
      db.close(); // 진행 중인 트랜잭션이 끝난 뒤에 닫힘
    };
  });
}
