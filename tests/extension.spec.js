import { chromium, expect, test as base } from "@playwright/test";
import { readFileSync } from "node:fs";
import path from "node:path";

/**
 * 실제 결제가 일어나지 않도록 쿠팡 주소로 가는 요청을 모두 가로채서 가짜 키패드를 보여줌.
 * 구조와 숫자 이미지는 2026-12-27 쿠팡 주문/결제 화면의 비밀번호 창에서 가져온 것.
 */
const CHECKOUT_URL = "https://checkout.coupang.com/direct/checkout/1";
const PIN_URL = "https://rocketpay.coupang.com/rocketpay/pay/authentication";
const PIN = "310587";

const SPRITE = readFileSync(path.resolve("tests/fixtures/keypad.png")).toString("base64");
/** SPRITE에 숫자가 놓인 순서 */
const SPRITE_DIGITS = "7920145836";

const EXTENSION = path.resolve("extension");

const launch = (userDataDir) =>
  chromium.launchPersistentContext(userDataDir, {
    channel: "chromium",
    args: [`--disable-extensions-except=${EXTENSION}`, `--load-extension=${EXTENSION}`],
  });

const test = base.extend({
  context: async ({}, use) => {
    const context = await launch("");
    await use(context);
    await context.close();
  },
  extensionUrl: async ({ context }, use) => {
    await use(await getExtensionUrl(context));
  },
});

async function getExtensionUrl(context) {
  const worker = context.serviceWorkers()[0] ?? (await context.waitForEvent("serviceworker"));
  return new URL("/", worker.url()).href;
}

function pinPage(layout, error) {
  const keys = Array.from(layout, (_, i) => {
    const position = `${-(i % 4) * 25}px ${-Math.floor(i / 4) * 26}px`;
    return `<li><a href="#" class="pad-key" data-key="${i}"><span style="background-position: ${position}"></span></a></li>`;
  }).join("");

  return `<!doctype html>
    <style>.pad-key > span { display: inline-block; width: 17px; height: 26px; }</style>
    <div class="pw-error">${error}</div>
    <div class="pad-cnt-wrap">${'<span class="pad-cnt"></span>'.repeat(6)}</div>
    <div class="pad"><ul>${keys}</ul></div>
    <script>
      const layout = "${layout}";
      window.entered = "";
      document.querySelector(".pad").addEventListener("click", (e) => {
        e.preventDefault();
        const key = e.target.closest(".pad-key");
        if (!key) return;
        document.querySelectorAll(".pad-cnt")[window.entered.length]?.classList.add("on");
        window.entered += layout[key.dataset.key];
      });

      const sprite = document.createElement("canvas");
      sprite.width = 104;
      sprite.height = 78;
      const img = new Image();
      img.onload = () => {
        Array.from(layout).forEach((digit, to) => {
          const from = "${SPRITE_DIGITS}".indexOf(digit);
          if (from < 0) return;
          sprite.getContext("2d").drawImage(
            img,
            (from % 4) * 25, Math.floor(from / 4) * 26, 17, 26,
            (to % 4) * 25, Math.floor(to / 4) * 26, 17, 26,
          );
        });
        for (const span of document.querySelectorAll(".pad-key > span")) {
          span.style.backgroundImage = "url(" + sprite.toDataURL() + ")";
        }
        document.body.dataset.ready = "true";
      };
      img.src = "data:image/png;base64,${SPRITE}";
    </script>`;
}

async function openPinPage(page, options = {}) {
  const { url = CHECKOUT_URL, layout = SPRITE_DIGITS, isHidden = false, error = "" } = options;
  await page.context().route(/^https:\/\/[^/]*coupang\.com\//, (route) => {
    const isPinPage = route.request().url() === PIN_URL;
    const style = isHidden ? "display: none" : "";
    return route.fulfill({
      contentType: "text/html; charset=utf-8",
      body: isPinPage
        ? pinPage(layout, error)
        : `<iframe src="${PIN_URL}" width="400" height="600" style="${style}">`,
    });
  });
  await page.goto(url);
  return await getPinFrame(page);
}

async function getPinFrame(page) {
  await page.frameLocator("iframe").locator("body[data-ready]").waitFor({ state: "attached" });
  return page.frame({ url: PIN_URL });
}

async function savePin(page, extensionUrl) {
  await page.goto(`${extensionUrl}popup.html`);
  await page.locator("[name=pin]").fill(PIN);
  await page.locator("[name=pin]").press("Enter");
  // 저장이 끝나면 입력칸이 비워짐
  await expect(page.locator("[name=pin]")).toHaveValue("");
  await expect(page.locator("#status")).toContainText("켜짐");
}

const getEntered = (frame) => frame.evaluate(() => window.entered);

async function expectEntered(frame) {
  await expect.poll(() => getEntered(frame)).toBe(PIN);
}

async function expectNotEntered(frame) {
  // 자동 입력이 시작되고도 남을 시간
  await frame.waitForTimeout(1500);
  expect(await getEntered(frame)).toBe("");
}

for (const layout of [SPRITE_DIGITS, "0123456789", "4860213975"]) {
  test(`비밀번호 창이 열리면 입력 - ${layout}`, async ({ page, extensionUrl }) => {
    await savePin(page, extensionUrl);
    await expectEntered(await openPinPage(page, { layout }));
  });
}

test("비밀번호 창이 보이기 전에는 입력하지 않음", async ({ page, extensionUrl }) => {
  await savePin(page, extensionUrl);
  const frame = await openPinPage(page, { isHidden: true });
  await expectNotEntered(frame);

  await page.locator("iframe").evaluate((iframe) => (iframe.style.display = "block"));
  await expectEntered(frame);
});

test("같은 결제에서는 한 번만 입력", async ({ page, extensionUrl }) => {
  await savePin(page, extensionUrl);
  await expectEntered(await openPinPage(page));

  await page.reload();
  await expectNotEntered(await getPinFrame(page));

  // 다른 결제에서는 입력
  await expectEntered(await openPinPage(page, { url: `${CHECKOUT_URL}2` }));
});

test("비밀번호를 다시 저장하면 같은 결제에서도 입력", async ({ page, extensionUrl }) => {
  await savePin(page, extensionUrl);
  await expectEntered(await openPinPage(page));

  await savePin(page, extensionUrl);
  await expectEntered(await openPinPage(page));
});

test("다시 저장하는 도중에 팝업이 닫혀도 저장된 비밀번호를 유지", async ({
  page,
  extensionUrl,
}) => {
  await savePin(page, extensionUrl);
  await page.locator("[name=pin]").fill(PIN);
  await page.locator("[name=pin]").press("Enter");
  await page.goto("about:blank");

  await page.goto(`${extensionUrl}popup.html`);
  await expect(page.locator("#status")).toContainText("켜짐");
});

test("브라우저를 다시 켜도 입력", async ({}, testInfo) => {
  const userDataDir = testInfo.outputPath("profile");
  const before = await launch(userDataDir);
  await savePin(await before.newPage(), await getExtensionUrl(before));
  await before.close();

  const after = await launch(userDataDir);
  await expectEntered(await openPinPage(await after.newPage()));
  await after.close();
});

test("비밀번호를 암호화해서 저장", async ({ page, extensionUrl }) => {
  await savePin(page, extensionUrl);
  const { stored, exported } = await page.evaluate(async () => {
    const { pin } = await chrome.storage.local.get("pin");
    const key = await new Promise((resolve) => {
      const open = indexedDB.open("pin");
      open.onsuccess = () => {
        const request = open.result.transaction("keys").objectStore("keys").get("pin");
        request.onsuccess = () => resolve(request.result);
      };
    });
    return {
      stored: { text: String.fromCharCode(...pin.data), algorithm: key.algorithm },
      exported: await crypto.subtle.exportKey("raw", key).catch((error) => error.name),
    };
  });
  expect(stored.text).not.toContain(PIN);
  expect(stored.algorithm).toEqual({ name: "AES-GCM", length: 256 });
  expect(exported).toBe("InvalidAccessError");
});

test("오류 안내가 떠 있으면 입력하지 않음", async ({ page, extensionUrl }) => {
  await savePin(page, extensionUrl);
  await expectNotEntered(await openPinPage(page, { error: "비밀번호가 일치하지 않습니다." }));
});

test("저장된 비밀번호가 없으면 입력하지 않음", async ({ page }) => {
  await expectNotEntered(await openPinPage(page));
});

test("삭제하면 입력하지 않음", async ({ page, extensionUrl }) => {
  await savePin(page, extensionUrl);
  await page.locator("#remove").click();
  await expect(page.locator("#status")).toContainText("꺼짐");
  await expectNotEntered(await openPinPage(page));
});

test("인식하지 못한 숫자가 있으면 입력하지 않음", async ({ page, extensionUrl }) => {
  await savePin(page, extensionUrl);
  // 비밀번호에 없는 9의 자리를 빈칸으로 둠
  await expectNotEntered(await openPinPage(page, { layout: "7_20145836" }));
});

test("비밀번호 페이지가 아니면 비밀번호를 전달하지 않음", async ({ page, extensionUrl }) => {
  await savePin(page, extensionUrl);
  const pin = await page.evaluate(() => chrome.runtime.sendMessage({ type: "take-pin" }));
  expect(pin).toBeNull();
});

/** 구조는 2026-12-29 쿠팡 주문/결제 화면의 결제하기 버튼에서 가져온 것 */
async function openCheckoutPage(page, url = CHECKOUT_URL) {
  await page.context().route(/^https:\/\/[^/]*coupang\.com\//, (route) =>
    route.fulfill({
      contentType: "text/html; charset=utf-8",
      body: `<!doctype html><meta charset="utf-8"><h1 style="margin-top: 120px">주문/결제</h1>
        <div id="purchase"><button type="submit"><span>결제하기</span></button></div>
        <script>
          window.clicks = 0;
          document.querySelector("#purchase button").onclick = () => window.clicks++;
        </script>`,
    }),
  );
  await page.goto(url);
}

async function enableAutoPay(page, extensionUrl, seconds = 2) {
  await page.goto(`${extensionUrl}popup.html`);
  await page.locator("#seconds").fill(String(seconds));
  await page.locator("#seconds").blur();
  await page.locator("#autopay").check();
  await expect
    .poll(() => page.evaluate(async () => (await chrome.storage.local.get("autoPay")).autoPay))
    .toEqual({ enabled: true, seconds });
}

const getClicks = (page) => page.evaluate(() => window.clicks);

async function expectNotClicked(page) {
  await page.waitForTimeout(3500);
  expect(await getClicks(page)).toBe(0);
}

test("자동 클릭은 기본으로 꺼져 있음", async ({ page }) => {
  await openCheckoutPage(page);
  await expectNotClicked(page);
});

test("설정한 시간이 지나면 결제하기를 한 번 누름", async ({ page, extensionUrl }) => {
  await enableAutoPay(page, extensionUrl);
  await openCheckoutPage(page);
  await expect(page.locator("#autopay-banner")).toContainText("초 후");
  expect(await getClicks(page)).toBe(0);
  await expect.poll(() => getClicks(page)).toBe(1);

  // 같은 결제에서는 다시 누르지 않음
  await page.reload();
  await expectNotClicked(page);
  await expect(page.locator("#autopay-banner")).toContainText("이미 한 번");

  // 다른 결제에서는 누름
  await openCheckoutPage(page, `${CHECKOUT_URL}2`);
  await expect.poll(() => getClicks(page)).toBe(1);
});

for (const [name, cancel] of [
  ["취소 버튼", (page) => page.getByRole("button", { name: "취소" }).click()],
  ["페이지 클릭", (page) => page.locator("h1").click()],
  ["키 입력", (page) => page.keyboard.press("Escape")],
]) {
  test(`${name}으로 자동 클릭 취소`, async ({ page, extensionUrl }) => {
    await enableAutoPay(page, extensionUrl);
    await openCheckoutPage(page);
    await expect(page.locator("#autopay-banner")).toContainText("초 후");
    await cancel(page);
    await expect(page.locator("#autopay-banner")).toContainText("취소했습니다");
    await expectNotClicked(page);
  });
}
