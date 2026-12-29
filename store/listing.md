# 스토어 등록 내용

Chrome 웹 스토어 기준이며, 다른 스토어는 [아래](#다른-스토어)에 적은 것만 다릅니다.

[개발자 대시보드](https://chrome.google.com/webstore/devconsole)에 그대로 붙여 넣는 용도입니다. 이름과 요약은 `extension/manifest.json`에서 자동으로 채워집니다.

업로드할 파일은 `pnpm run package`로 만듭니다. (`dist/extension.zip`)

## 스토어 등록정보

**설명**

```
쿠팡에서 결제하기를 누르면 나오는 결제 비밀번호 6자리를 대신 입력합니다.

■ 사용 방법
1. 확장 프로그램 아이콘을 눌러 쿠팡 결제 비밀번호를 저장합니다.
2. 평소처럼 결제하기를 누르면 비밀번호 창에 자동으로 입력됩니다.
자동 입력을 끄려면 저장된 비밀번호를 삭제하세요.

■ 결제하기 자동 클릭 (선택, 기본 꺼짐)
켜면 주문/결제 페이지에서 설정한 시간(1~60초) 후에 결제하기를 누릅니다. 그 전에 페이지를 클릭하거나 키를 누르면 취소합니다.

■ 꼭 확인하세요
- 자동 클릭을 켜면 주문/결제 페이지를 여는 것만으로 결제가 진행됩니다.
- 비밀번호를 저장해 두면 결제하기를 누르는 즉시 결제됩니다. 누르기 전에 상품과 금액을 확인하세요.
- 이 브라우저를 쓸 수 있는 사람은 누구나 결제할 수 있습니다. 다른 사람과 함께 쓰는 컴퓨터에서는 사용하지 마세요.

■ 안전장치
- 키패드의 숫자 10개를 모두 확실하게 인식했을 때만 입력합니다.
- 비밀번호가 틀렸을 때 반복 입력으로 결제가 잠기지 않도록, 같은 결제에서는 한 번만 입력합니다.

■ 개인정보
- 비밀번호는 이 기기에만 암호화해서 저장하며, 다른 기기로 동기화하지 않습니다.
- 어떤 정보도 외부로 보내지 않습니다. 서버, 통계, 광고가 없습니다.
- 소스 코드: https://github.com/roeniss/coupang-auto-checkout-chrome-extension

쿠팡과 관련 없는 개인이 만든 비공식 확장 프로그램입니다.
```

| 항목               | 값                                                                       |
| ------------------ | ------------------------------------------------------------------------ |
| 카테고리           | 쇼핑                                                                     |
| 언어               | 한국어                                                                   |
| 스토어 아이콘      | `extension/icons/128.png`                                                |
| 스크린샷           | `store/screenshot-1.png`, `store/screenshot-2.png`                       |
| 작은 프로모션 타일 | `store/promo-440x280.png`                                                |
| 홈페이지 URL       | https://github.com/roeniss/coupang-auto-checkout-chrome-extension        |
| 지원 URL           | https://github.com/roeniss/coupang-auto-checkout-chrome-extension/issues |

## 개인정보 보호

**단일 목적**

```
쿠팡 결제 과정의 입력을 자동화합니다. 결제 비밀번호 창에 저장해 둔 6자리를 입력하고, 사용자가 켠 경우 주문/결제 페이지의 결제하기 버튼을 누릅니다.
```

**storage 권한이 필요한 이유**

```
사용자가 저장한 결제 비밀번호를 암호화해서 이 기기에 보관하고, 같은 결제에서 비밀번호가 반복 입력되지 않도록 마지막 입력 기록을 메모리에 보관하기 위해 사용합니다.
```

**호스트 권한이 필요한 이유**

```
rocketpay.coupang.com의 결제 비밀번호 페이지: 키패드 이미지에서 숫자의 위치를 알아내고 저장된 비밀번호를 입력하기 위해 이 페이지에서만 콘텐츠 스크립트를 실행합니다.
checkout.coupang.com: 비밀번호 창을 연 주문/결제 페이지의 주소로 결제를 구분해, 같은 결제에서 비밀번호를 한 번만 입력하기 위해 사용합니다. 사용자가 결제하기 자동 클릭을 켠 경우에는 이 페이지에서 결제하기 버튼을 찾아 누릅니다.
```

**원격 코드 사용:** 아니요

**수집하는 데이터:** 기기 안에서만 처리하는 정보도 공개해야 하므로 다음을 선택합니다.

- 금융 및 결제 정보, 인증 정보: 결제 비밀번호
- 웹 기록: 마지막으로 자동 입력한 주문/결제 페이지의 주소 (메모리에만 보관)
- 웹사이트 콘텐츠: 키패드 이미지와 입력 상태

아래의 인증 항목 3개(제3자 판매 금지, 목적 외 사용 금지, 신용도 판단 사용 금지)는 모두 해당합니다.

**개인정보처리방침 URL**

```
https://github.com/roeniss/coupang-auto-checkout-chrome-extension/blob/main/PRIVACY.md
```

## 테스트 안내

```
This extension only runs on Coupang's payment PIN page, shown after pressing the pay button with a Korean Coupang account. Entering a correct PIN completes a real purchase, so no test account is provided.

To verify without a purchase, run the automated tests, which load the extension against a mock PIN page:
https://github.com/roeniss/coupang-auto-checkout-chrome-extension
pnpm install && pnpm exec playwright install chromium && pnpm test
```

## 다른 스토어

| 스토어                                                                 | 파일                 | 다른 점                                                                                                                     |
| ---------------------------------------------------------------------- | -------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| [Edge](https://partner.microsoft.com/dashboard/microsoftedge/overview) | `dist/extension.zip` | 로고는 `store/logo-300.png`, 원격 코드 사용은 "아니요"                                                                      |
| [웨일](https://store.whale.naver.com/developers)                       | `dist/extension.zip` | 아이콘, 스크린샷, 상세 설명, 분류, 공개 설정만 입력                                                                         |
| [Firefox](https://addons.mozilla.org/developers/)                      | `dist/firefox.zip`   | 라이선스는 MIT, 심사자 안내에는 위의 테스트 안내를 입력. 코드를 압축하거나 변환하지 않으므로 소스 코드는 따로 제출하지 않음 |
