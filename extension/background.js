import { claimAutoPay, takePin } from "./pin.js";

const PIN_PAGE = "https://rocketpay.coupang.com/rocketpay/pay/authentication";

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === "claim-autopay") {
    if (!sender.tab || !sender.url?.startsWith("https://checkout.coupang.com/")) {
      sendResponse(false);
      return;
    }
    claimAutoPay(stripQuery(sender.url)).then(sendResponse);
    return true;
  }

  if (message.type !== "take-pin") return;

  // 결제 비밀번호 페이지에서 요청한 경우에만 전달
  if (!sender.tab || stripQuery(sender.url) !== PIN_PAGE) {
    sendResponse(null);
    return;
  }

  // 주문/결제 페이지 주소에는 결제마다 다른 번호가 들어 있음. 다른 페이지에서 열렸으면 주소를 알 수 없어 탭으로 구분
  const checkout = stripQuery(sender.tab.url) ?? `tab:${sender.tab.id}`;
  takePin(checkout).then(sendResponse);
  return true;
});

function stripQuery(url) {
  return url?.split(/[?#]/)[0];
}
