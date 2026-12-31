# Agent Pointer

[English](README.md) | **한국어**

Playwright MCP, Selkies, Puppeteer, Selenium 등 **브라우저 AI 에이전트가 조작하는 화면에 마우스 포인터·클릭 파동·읽기 영역 하이라이트를 실시간으로 가시화**해 주는 경량 오버레이입니다.

![Agent Pointer Demo](assets/demo.gif)

외부 의존성이 없는 단일 코어(`src/pointer-core.js`)로 세 가지 배포 형태를 모두 지원합니다.
- **Chrome Extension (`extension/`)** — 모든 Chromium 기반 자동화 도구 호환 + 도메인 이동 시에도 좌표 유지(`chrome.storage.session`) + 팝업 ON/OFF·색상 설정
- **Playwright `--init-script` (`dist/init-script.js`)** — `@playwright/mcp`에 파일 1개·옵션 1줄로 즉시 적용
- **Agent Skill (`skills/agent-pointer/`)** — 브라우저·서버 설정 변경 없이 LLM 에이전트 쪽에만 스킬을 설치해 자동 주입

---

## 주요 기능

- **프롬프트 없는 자동 마우스 추적**: Playwright/CDP가 발생시키는 `mousemove`·`mousedown`·`click` 이벤트를 감지해 별도 설정 없이도 포인터가 부드럽게 이동합니다.
- **클릭 파동(Ripple) & 눌림 효과**: 클릭 좌표에서 원형 파동이 퍼지고 브라우저 언어에 맞춘 상태 라벨(`클릭`/`우클릭` 또는 `Click`/`Right click`)이 표시됩니다.
- **입력 포커스 추적**: `input`, `textarea`, `select`, `contenteditable` 포커스 시 해당 입력창으로 포인터가 이동하고 `입력 중`(`Typing`) 라벨을 표시합니다.
- **읽기 영역 스포트라이트 API**: `window.__agentPointer?.read(selector, '읽는 중')` 호출 시 해당 영역에 강조 테두리와 라벨을 띄우고 포인터를 이동합니다.
- **생각·작업 상태 말풍선 (Thinking / Status)**: `window.__agentPointer?.think('가격 비교 중...')` 또는 `status('장바구니 확인 중')`을 호출하면 에이전트가 조작 없이 사고하는 동안에도 포인터 옆에 애니메이션과 함께 상태 텍스트가 유지됩니다(페이지 이동 시 복원, 화면 경계 자동 반전, 30초 안전망 타임아웃 및 5초 유휴 자동 숨김 지원).
- **Shadow DOM 격리**: 페이지 CSS와 충돌하지 않으며, 페이지 이동 시 직전 포인터 좌표를 복원합니다.

---

## 빠른 시작

### 설치 방식 비교

| 방식 | 설치 간편도 | 지원 환경 | 장점 | 제한 사항 |
| :--- | :--- | :--- | :--- | :--- |
| **1. Chrome Extension** | 보통 (브라우저 설정) | 대부분의 Chromium 환경 (Playwright, Selkies, Puppeteer, Selenium, Chrome DevTools MCP 등) | **모든 기능 지원**: 다른 도메인 이동 시에도 좌표·말풍선 유지(`chrome.storage.session`), ON/OFF·색상 팝업 UI, 완전 제로 프롬프트 | 크롬에 확장 프로그램 로드 또는 Chromium 실행 플래그 설정 필요 |
| **2. `@playwright/mcp` `--init-script`** | 쉬움 (옵션 1줄) | `@playwright/mcp` | 에이전트 개입 없이 모든 페이지 자동 주입 | MCP 서버 설정 접근 필요, 동일 도메인만 상태 유지(`sessionStorage`), 팝업 UI 없음 |
| **3. Agent Skill (`SKILL.md`)** | **가장 간편** (명령 1줄) | 스킬 지원 AI 에이전트 + Playwright MCP (`browser_run_code_unsafe`) | 브라우저·서버 설정 불필요, **`read()`/`think()`/`status()` 규칙 내장** (`GEMINI.md`·`AGENTS.md` 수정 불필요) | 자동 주입 시 `browser_run_code_unsafe` 권한 필요, 동일 도메인만 상태 유지, 팝업 UI 없음 |
| **4. Playwright 코드** | 쉬움 (코드 1줄) | 직접 작성한 Playwright 스크립트 | `context.addInitScript()`로 코드에서 직접 제어 | 커스텀 Playwright 코드용, 동일 도메인만 상태 유지, 팝업 UI 없음 |

> **추천 조합**
> - **가장 빠르게 시작하기**: **Agent Skill만 단독 설치 (방법 3)** — 브라우저·서버 설정도, `GEMINI.md`/`AGENTS.md` 프롬프트 복붙도 필요 없습니다.
> - **가장 완벽한 경험 (추천)**: **Chrome Extension (방법 1) + Agent Skill (방법 3) 함께 설치** — 크롬 확장이 모든 환경에서 크로스 오리진 상태 유지·팝업 UI까지 완벽히 담당하고, 스킬은 중복 주입을 자동으로 건너뛰면서 `read()`/`think()`/`status()` 가이드만 제공해 `GEMINI.md` 등을 따로 손댈 필요가 없습니다.

---

### 방법 1. Chrome Extension (범용 · 전체 기능)

Playwright, Selkies, Puppeteer, Selenium, Chrome DevTools MCP 등 어떤 Chromium 환경에서도 동작합니다.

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

### 방법 2. `@playwright/mcp` `--init-script` (MCP 서버 설정)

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

### 방법 3. Agent Skill (`SKILL.md` — 브라우저·서버 설정 불필요)

크롬 확장 설치나 MCP 서버 옵션 변경 없이, 사용 중인 AI 에이전트(Antigravity, Claude Code, Codex, Cursor 등)에 스킬만 설치해 사용할 수 있습니다.

```bash
npx skills add nhsang3/agent-pointer
```

또는 `skills/agent-pointer/` 폴더를 에이전트의 스킬 디렉터리에 복사합니다.

- **동작 방식**: 새 Playwright MCP 세션에서 `window.__agentPointer` 존재 여부를 먼저 확인하고, 없을 때만 `browser_run_code_unsafe`로 컨텍스트당 1회 `context.addInitScript()`를 등록합니다. 로컬 환경에서는 스킬 내장 `assets/init-script.js`를 사용하고, 원격 Playwright MCP에서는 설치된 스킬 버전에 고정된 GitHub Release 태그(미배포 시 최신 Release 태그 폴백)에서 스크립트를 받아옵니다.
- **함께 포함**: `read()` / `think()` / `status()` / `clearStatus()` 호출 가이드가 포함되어 있어, 크롬 확장이나 `--init-script` 사용자도 프롬프트 가이드용으로 함께 활용할 수 있습니다.
- **제한 사항**: 컨텍스트 자동 주입에는 `browser_run_code_unsafe` 권한이 필요하며, 동일 도메인 내에서만 상태가 유지되고(`sessionStorage`) 팝업 UI는 제공되지 않습니다.

---

### 방법 4. Playwright 코드에서 직접 주입

```js
import { chromium } from 'playwright';

const browser = await chromium.launch({ headless: false });
const context = await browser.newContext();
await context.addInitScript({ path: './dist/init-script.js' });
```

---

## 선택 사항: 에이전트 시스템 프롬프트

> **참고**: **Agent Skill (방법 3)**을 설치했다면 아래 규칙이 `SKILL.md`에 이미 포함되어 있으므로 `GEMINI.md`, `AGENTS.md`, `CLAUDE.md`에 별도로 추가할 필요가 없습니다.

`agent-pointer`는 별도 프롬프트 없이도 클릭·호버·입력 동작을 자동으로 시각화합니다.
스킬을 사용하지 않는 경우, 아래의 짧은 규칙을 에이전트 프롬프트(`GEMINI.md`, `AGENTS.md`, `CLAUDE.md`, Global Rules 등)에 추가하면 사람이 화면을 훨씬 편하게 따라갈 수 있고 **현재 읽고 있는 영역 하이라이트**까지 활용할 수 있습니다.

```markdown
## 시각 포인터 피드백 (agent-pointer)
- 브라우저 화면에서 요소를 클릭하기 전에는 대상 요소를 화면 중앙으로 부드럽게 스크롤(`scrollIntoView({ behavior: 'smooth', block: 'center' })`)하고 약 0.3~0.5초 대기한 뒤 클릭해 사람이 포인터 이동을 인지할 수 있게 한다.
- 본문·가격표·요약 영역 등 특정 구역을 읽거나 확인할 때는 필요 시 아래 호출로 읽는 위치를 표시한다:
  `window.__agentPointer?.read('<css-selector>', '읽는 중')`
- 현재 진행 중인 작업이나 다음 행동을 고민하는 동안에는 포인터 옆에 상태를 표시한다:
  `window.__agentPointer?.think('가격 비교 중...')` 또는 `window.__agentPointer?.status('배송 옵션 확인 중')`
- 브라우저 작업을 마치면 즉시 `window.__agentPointer?.clearStatus()`를 호출해 말풍선을 해제한다(호출을 놓쳐도 기본 30초 안전망 타임아웃 후 자동 해제됨).
- 오버레이가 꺼져 있어도 오류가 나지 않도록 항상 옵셔널 체이닝(`window.__agentPointer?.`)을 사용한다.
```

---

## JavaScript API (`window.__agentPointer`)

Chrome Extension과 `--init-script` **양쪽 모두 동일한 `window.__agentPointer` API**를 제공합니다.

```js
// 특정 영역을 읽고 있음을 표시 (하이라이트 박스 + 포인터 이동 + 라벨)
window.__agentPointer?.read('main article', '본문 읽는 중', {
  duration: 3200, // ms (0이면 clear() 전까지 유지)
  scroll: false,  // true면 해당 요소로 부드럽게 스크롤
});

// 요소 강조 (선택적 라벨)
window.__agentPointer?.highlight('#price-summary', '가격 확인');

// 임의 좌표로 포인터 이동 / 클릭 이펙트
window.__agentPointer?.moveTo(420, 300, '탐색 중');
window.__agentPointer?.click(420, 300, '클릭');

// 포인터 옆에 지속되는 생각·작업 상태 말풍선 표시 (페이지 이동 시 유지, 기본 30초 안전망 타임아웃)
window.__agentPointer?.think('가격 비교 중...');          // 점 애니메이션과 함께 생각 중 표시
window.__agentPointer?.status('배송 옵션 확인 중');       // 진행 중 상태 표시
window.__agentPointer?.think('긴 분석 중...', { duration: 0 }); // clearStatus() 전까지 무기한 유지
window.__agentPointer?.clearStatus();                     // 상태 말풍선 즉시 해제

// 스포트라이트 제거
window.__agentPointer?.clear();

// 표시 ON/OFF, 색상, 기본 라벨 언어('auto' | 'en' | 'ko'), 타임아웃 변경
window.__agentPointer?.setEnabled(false);
window.__agentPointer?.setColor('#10b981');
window.__agentPointer?.setOptions({ locale: 'auto', autoHideMs: 5000, statusTimeoutMs: 30000 });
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
