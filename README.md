# Agent Pointer

Playwright MCP, Selkies, Puppeteer, Selenium 등 **브라우저 AI 에이전트가 조작하는 화면에 마우스 포인터·클릭 파동·읽기 영역 하이라이트를 실시간으로 가시화**해 주는 경량 오버레이입니다.

하나의 코어(`src/pointer-core.js`)로 두 가지 배포 형태를 모두 지원합니다.
- **Chrome Extension (`extension/`)**: 모든 Chromium 기반 자동화 도구 호환 + 도메인 이동 시에도 좌표 유지(`chrome.storage.session`) + 팝업 ON/OFF·색상 설정
- **Playwright `--init-script` (`dist/init-script.js`)**: `@playwright/mcp`에 파일 1개·옵션 1줄로 즉시 적용

---

## 주요 기능

- **자동 마우스 추적**: Playwright/CDP가 발생시키는 `mousemove`·`mousedown`·`click` 이벤트를 감지해 별도 코드 없이도 부드럽게 포인터가 이동합니다.
- **클릭 파동(Ripple) & 눌림 효과**: 클릭 좌표에서 원형 파동이 퍼지고 상태 라벨(`클릭`, `우클릭`)이 표시됩니다.
- **입력 포커스 추적**: `input`, `textarea`, `contenteditable` 포커스 시 해당 입력창으로 포인터가 이동하고 `입력 중` 라벨을 표시합니다.
- **읽기 영역 스포트라이트 API**: `window.__agentPointer.read(selector, '읽는 중')` 호출 시 해당 영역에 강조 테두리와 라벨을 띄우고 포인터를 이동합니다.
- **Shadow DOM 격리**: 페이지 CSS와 충돌하지 않으며, 페이지 이동 시 직전 포인터 좌표를 복원합니다.

---

## 사용 방법

### 방법 1. Chrome Extension (범용 · 추천)

Playwright, Selkies, Puppeteer, Chrome DevTools MCP 등 어떤 브라우저 환경에서도 동작합니다.

#### A. 크롬 UI에서 직접 로드 (Selkies / 로컬 크롬)
1. 크롬 주소창에 `chrome://extensions` 입력
2. 우측 상단 **개발자 모드(Developer mode)** 활성화
3. **압축해제된 확장 프로그램을 로드합니다(Load unpacked)** 클릭 → 이 리포지토리의 `extension/` 폴더 선택

#### B. Chromium 실행 인자로 자동 로드 (Docker / Selkies)
```bash
chromium \
  --disable-extensions-except=/path/to/agent-pointer/extension \
  --load-extension=/path/to/agent-pointer/extension
```

---

### 방법 2. `@playwright/mcp` `--init-script` (가장 간단)

`@playwright/mcp` 실행 인자에 `dist/init-script.js` 한 줄만 추가하면 됩니다.

```json
{
  "mcpServers": {
    "playwright": {
      "command": "npx",
      "args": [
        "@playwright/mcp@latest",
        "--init-script=/path/to/agent-pointer/dist/init-script.js"
      ]
    }
  }
}
```

#### Docker Compose 예시
```yaml
services:
  playwright-mcp:
    image: mcr.microsoft.com/playwright/mcp
    volumes:
      - ./agent-pointer/dist/init-script.js:/config/agent-pointer.js:ro
    command:
      - "--init-script=/config/agent-pointer.js"
```

---

### 방법 3. Playwright 코드에서 직접 주입

```js
import { chromium } from 'playwright';

const browser = await chromium.launch({ headless: false });
const context = await browser.newContext();
await context.addInitScript({ path: './dist/init-script.js' });
```

---

## 에이전트용 API (`window.__agentPointer`)

Chrome Extension과 `--init-script` **양쪽 모두 동일한 API**를 제공합니다. 클릭·호버·입력은 자동 추적되며, 에이전트가 "현재 읽고 있는 영역"까지 보여주고 싶을 때만 아래 메서드를 호출하면 됩니다.

```js
// 특정 영역을 읽고 있음을 표시 (하이라이트 박스 + 포인터 이동 + 라벨)
window.__agentPointer.read('main article', '본문 읽는 중', {
  duration: 3200, // ms (0이면 clear() 전까지 유지)
  scroll: false,  // true면 해당 요소로 부드럽게 스크롤
});

// 요소 강조 (기본 라벨 없음)
window.__agentPointer.highlight('#price-summary', '가격 확인');

// 임의 좌표로 포인터 이동 / 클릭 이펙트
window.__agentPointer.moveTo(420, 300, '탐색 중');
window.__agentPointer.click(420, 300, '클릭');

// 스포트라이트 제거
window.__agentPointer.clear();

// 표시 ON/OFF 및 색상 변경
window.__agentPointer.setEnabled(false);
window.__agentPointer.setColor('#10b981');
```

---

## 개발 및 빌드

외부 런타임 의존성이 없는 순수 JavaScript 프로젝트입니다.

```bash
# src/pointer-core.js 수정 후 extension/pointer-core.js 와 dist/init-script.js 갱신
npm run build

# 빌드 + 전체 JS 문법 검사
npm run check
```

## 프로젝트 구조

```text
agent-pointer/
├── src/
│   └── pointer-core.js      # Shadow DOM 오버레이·애니메이션·이벤트 추적 핵심 로직
├── extension/               # Chrome Extension (Manifest V3) — 그대로 로드 가능
│   ├── manifest.json
│   ├── background.js        # cross-origin 좌표 저장용 session storage 권한 설정
│   ├── pointer-core.js      # 빌드 시 src/pointer-core.js 에서 복사
│   ├── content.js           # ISOLATED 월드: 설정 동기화 & 코어 마운트
│   ├── page-api.js          # MAIN 월드: window.__agentPointer 브리지
│   ├── popup.html / .css / .js
│   └── icons/
├── dist/
│   └── init-script.js       # @playwright/mcp --init-script 용 단일 파일
└── scripts/
    └── build.mjs            # 듀얼 타겟 빌드 스크립트
```

## License

MIT
