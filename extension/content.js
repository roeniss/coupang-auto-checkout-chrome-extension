/**
 * 쿠팡 결제 비밀번호 페이지. 주문/결제 페이지 안의 iframe으로 열린다.
 * 마지막 숫자를 누르면 바로 결제되므로, 비밀번호 창이 실제로 화면에 보일 때만 입력한다.
 */
async function fillPin() {
  await waitUntilLoaded();
  await waitUntilOnScreen(document.querySelector(".pad"));
  if (!isPinEmpty() || hasError()) return;

  const keys = await readKeypad();
  if (!keys) return;

  // 백그라운드는 같은 결제에서 비밀번호를 한 번만 전달하므로, 누를 준비가 끝난 뒤에 요청
  const pin = await chrome.runtime.sendMessage({ type: "take-pin" });
  if (!pin) return;

  for (const digit of pin) {
    keys[digit].click();
    await wait(50);
  }
}

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** 버튼의 이벤트 리스너가 등록되기 전에 누르지 않도록 대기 */
async function waitUntilLoaded() {
  while (document.readyState !== "complete" || !document.querySelector(".pad .pad-key")) {
    await wait(100);
  }
}

/** iframe이 숨겨져 있거나 다른 탭을 보고 있으면 보일 때까지 대기 */
function waitUntilOnScreen(element) {
  return new Promise((resolve) => {
    const observer = new IntersectionObserver((entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      observer.disconnect();
      resolve();
    });
    observer.observe(element);
  });
}

/** 입력된 자리에는 .pad-cnt에 클래스가 추가됨 */
function isPinEmpty() {
  const dots = [...document.querySelectorAll(".pad-cnt")];
  return dots.length === 6 && dots.every((dot) => dot.className.trim() === "pad-cnt");
}

/** 비밀번호가 틀렸다는 등의 안내가 떠 있는지 */
function hasError() {
  return [...document.querySelectorAll(".pw-error")].some((element) => element.textContent.trim());
}

/**
 * 키패드는 숫자 10개가 섞인 이미지 한 장을 버튼마다 background-position으로 나눠 보여주는 구조
 * @returns {Promise<HTMLElement[] | null>} 숫자 순서(0~9)로 정렬된 버튼, 하나라도 인식하지 못하면 null
 */
async function readKeypad() {
  const buttons = [...document.querySelectorAll(".pad .pad-key")];
  const styles = buttons.map((button) => getComputedStyle(button.querySelector("span")));
  const src = styles[0].backgroundImage.match(/^url\("(.+)"\)$/)?.[1];
  if (!src) return null;

  const image = new Image();
  image.src = src;
  await image.decode();

  const canvas = document.createElement("canvas");
  canvas.width = image.naturalWidth;
  canvas.height = image.naturalHeight;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  context.drawImage(image, 0, 0);

  const glyphs = styles.map((style) => {
    const [x, y] = style.backgroundPosition.split(" ").map(parseFloat);
    const width = Math.round(parseFloat(style.width));
    const height = Math.round(parseFloat(style.height));
    const { data } = context.getImageData(-x, -y, width, height);
    return { alpha: data.filter((_, i) => i % 4 === 3), width, height };
  });

  const digits = recognizeKeypad(glyphs);
  if (!digits) return null;

  const keys = [];
  digits.forEach((digit, i) => (keys[digit] = buttons[i]));
  return keys;
}

fillPin();
