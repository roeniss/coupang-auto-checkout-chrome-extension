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

render();
