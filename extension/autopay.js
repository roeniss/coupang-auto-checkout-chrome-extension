/**
 * 쿠팡 주문/결제 페이지. 옵션을 켠 경우에만, 설정한 시간이 지나면 결제하기를 누른다.
 * 되돌릴 수 없는 동작이므로 그 전에 페이지를 클릭하거나 키를 누르면 취소한다.
 */
async function autoPay() {
  const { autoPay: settings } = await chrome.storage.local.get("autoPay");
  if (!settings?.enabled) return;

  const controller = new AbortController();
  const { signal } = controller;
  let banner;
  const cancel = (reason) => {
    if (signal.aborted) return;
    controller.abort();
    // 누르는 도중에 모양이 바뀌면 누르던 자리가 달라지므로 조금 뒤에 표시
    setTimeout(() => banner?.show(reason, false), 300);
  };

  // 버튼이 나타나기 전이라도 페이지를 만졌다면 누르지 않음
  for (const type of ["pointerdown", "keydown"]) {
    addEventListener(type, (event) => event.isTrusted && cancel("자동 결제를 취소했습니다."), {
      capture: true,
      signal,
    });
  }
  const onChanged = (changes) => changes.autoPay && cancel("자동 결제를 취소했습니다.");
  chrome.storage.local.onChanged.addListener(onChanged);
  signal.addEventListener("abort", () => chrome.storage.local.onChanged.removeListener(onChanged));

  while (!findPayButton()) {
    await wait(200);
    if (signal.aborted) return;
  }

  banner = createBanner(() => cancel("자동 결제를 취소했습니다."));
  let remaining = settings.seconds;
  while (remaining > 0) {
    banner.show(`${remaining}초 후 결제하기를 누릅니다.`, true);
    await wait(1000);
    if (signal.aborted) return;
    // 다른 탭을 보는 동안에는 결제하지 않고, 돌아오면 처음부터 다시 셈
    remaining = document.hidden ? settings.seconds : remaining - 1;
  }

  // 결제에 실패해 새로고침한 경우 등에 반복해서 누르지 않도록, 결제마다 한 번만 허용
  const isAllowed = await chrome.runtime.sendMessage({ type: "claim-autopay" });
  if (signal.aborted) return;
  const button = findPayButton();
  if (!isAllowed) return cancel("이 결제에서는 이미 한 번 눌렀습니다. 직접 눌러 주세요.");
  if (!button) return cancel("결제하기 버튼을 누를 수 없어 취소했습니다.");

  controller.abort();
  banner.remove();
  button.click();
}

/** @returns {HTMLButtonElement | undefined} 화면에 있고 누를 수 있는 결제하기 버튼 */
function findPayButton() {
  return [...document.querySelectorAll("#purchase button")].find(
    (button) =>
      !button.disabled &&
      button.getClientRects().length > 0 &&
      button.textContent.replace(/\s/g, "") === "결제하기",
  );
}

/** 페이지의 스타일에 영향받지 않도록 shadow DOM에 표시 */
function createBanner(onCancel) {
  const host = document.createElement("div");
  host.id = "autopay-banner";
  const root = host.attachShadow({ mode: "open" });
  root.innerHTML = `
    <style>
      div { position: fixed; top: 16px; left: 50%; transform: translateX(-50%); z-index: 2147483647;
        display: flex; align-items: center; gap: 12px; padding: 12px 16px; border-radius: 8px;
        background: #222; color: #fff; font: 15px/1.4 system-ui, sans-serif; white-space: nowrap;
        box-shadow: 0 4px 16px #0006; }
      button { padding: 6px 14px; font: inherit; cursor: pointer; }
    </style>
    <div role="alert"><span></span><button type="button">취소</button></div>`;
  const text = root.querySelector("span");
  const button = root.querySelector("button");
  button.addEventListener("click", onCancel);
  document.body.append(host);

  return {
    show(message, isCancellable) {
      text.textContent = message;
      button.hidden = !isCancellable;
    },
    remove: () => host.remove(),
  };
}

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

autoPay();
