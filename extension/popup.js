import { loadPin, removePin, savePin } from "./pin.js";

const form = document.querySelector("form");
const show = document.querySelector("#show");
const status = document.querySelector("#status");
const remove = document.querySelector("#remove");

async function render() {
  const isSaved = (await loadPin()) !== null;
  status.textContent = isSaved
    ? "저장됨 · 자동 입력 켜짐"
    : "저장된 비밀번호 없음 · 자동 입력 꺼짐";
  remove.hidden = !isSaved;
}

function setVisible(isVisible) {
  show.checked = isVisible;
  form.pin.type = isVisible ? "text" : "password";
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  await savePin(form.pin.value);
  form.reset();
  setVisible(false);
  await render();
});

show.addEventListener("change", () => setVisible(show.checked));

remove.addEventListener("click", async () => {
  await removePin();
  await render();
});

const autoPay = document.querySelector("#autopay");
const seconds = document.querySelector("#seconds");

async function saveAutoPay() {
  // 범위를 벗어난 값은 저장하지 않고 직전 값을 유지
  if (!seconds.validity.valid || !seconds.value) return renderAutoPay();
  await chrome.storage.session.remove("lastAutoPay");
  await chrome.storage.local.set({
    autoPay: { enabled: autoPay.checked, seconds: seconds.valueAsNumber },
  });
}

async function renderAutoPay() {
  const { autoPay: settings } = await chrome.storage.local.get("autoPay");
  autoPay.checked = settings?.enabled ?? false;
  seconds.value = settings?.seconds ?? 5;
}

autoPay.addEventListener("change", saveAutoPay);
seconds.addEventListener("change", saveAutoPay);

render();
renderAutoPay();
