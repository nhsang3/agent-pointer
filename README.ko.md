# Agent Pointer

[English](README.md) | **한국어**

브라우저 AI 에이전트가 조작하는 화면에 **마우스 포인터·클릭 파동·포커스 표시·읽기 영역 스포트라이트·생각/상태 말풍선**을 실시간으로 가시화해 주는 무의존성 경량 오버레이입니다.

![Agent Pointer Demo](assets/demo.gif)

---

## 주요 기능

- **프롬프트 없는 자동 마우스 추적**: Playwright/CDP가 발생시키는 `mousemove`·`mousedown`·`click` 이벤트를 감지해 별도 설정 없이도 포인터가 부드럽게 이동합니다.
- **클릭 파동 & 입력 포커스 추적**: 클릭 좌표에서 원형 파동과 언어별 라벨(`클릭`/`우클릭`/`입력 중` 또는 영문)을 표시하고, 입력창 포커스 시 자동으로 이동합니다.
- **읽기 영역 스포트라이트 (`read`)**: `window.__agentPointer?.read(selector, '읽는 중')`으로 에이전트가 현재 확인 중인 구역을 강조 표시합니다.
- **생각·작업 상태 말풍선 (`think` / `status`)**: 에이전트가 사고하는 동안에도 포인터 옆에 애니메이션 상태 말풍선을 유지합니다(탭 단위 격리 복원, 페이지 로드 완료 시 `onLoad` 자동 전환/해제, 화면 경계 자동 반전, 30초 안전망 타임아웃, 5초 유휴 자동 숨김).
- **Shadow DOM 격리**: 페이지 CSS와 충돌하지 않으며 오버레이 스타일이 호스트 페이지로 새어 나가지 않습니다.

---

## 빠른 시작

`agent-pointer`는 **Agent Skill**(에이전트 측)과 **Chrome Extension**(브라우저 측) 두 가지로 구성됩니다. 각각 단독으로도 동작하지만, **둘 다 함께 설치하는 것을 권장**합니다.

| 구성 | 제공 기능 | 참고 사항 |
| :--- | :--- | :--- |
| **Agent Skill + Chrome Extension** *(권장)* | **전체 기능**: 포인터·클릭 파동·포커스·크로스 오리진 유지·팝업 UI + `read()` / `think()` / `status()` | `browser_run_code_unsafe`가 꺼진 환경에서도 동작 (스킬은 주입을 건너뛰고 기본 `browser_evaluate`만 사용) |
| **Agent Skill 단독** | 브라우저·서버 설정 없이 명령 1줄로 시작 + `read()` / `think()` / `status()` | 자동 주입 시 `browser_run_code_unsafe` 필요, 동일 도메인만 상태 유지(`sessionStorage`), 팝업 UI 없음 |
| **Chrome Extension 단독** | 프롬프트 없는 자동 추적(포인터·클릭 파동·포커스), 크로스 오리진 유지, 팝업 UI (모든 Chromium 도구 호환) | `read()` / `think()` / `status()`는 에이전트가 직접 호출하지 않으면 표시되지 않음 |

---

### 1. Agent Skill 설치 (에이전트 측)

사용 중인 AI 에이전트(Antigravity, Claude Code, Codex, Cursor 등)에 스킬을 설치합니다.

```bash
npx skills add nhsang3/agent-pointer
```

또는 `skills/agent-pointer/` 폴더를 에이전트의 스킬 디렉터리에 복사합니다.

- **Chrome Extension과 함께 사용 시**: 중복 주입을 자동으로 건너뛰고 에이전트가 `read()` / `think()` / `status()` / `clearStatus()`를 호출하도록 안내합니다.
- **단독 사용 시 (확장 미설치)**: `browser_run_code_unsafe`로 Playwright MCP 컨텍스트당 1회 `context.addInitScript()`를 자동 등록합니다(로컬 환경은 스킬 내장 파일 사용, 원격 환경은 설치된 스킬 버전에 고정된 GitHub Release 태그 / 미배포 시 최신 Release 태그 폴백).

---

### 2. Chrome Extension 설치 (브라우저 측)

Playwright, Selkies, Puppeteer, Selenium, Chrome DevTools MCP 등 대부분의 Chromium 환경에서 동작합니다.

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

### 고급 / 기타 설치 옵션

일반 사용자는 위 **1단계 + 2단계**(또는 둘 중 하나 단독 설치)만으로 충분합니다. 서버 설정(`--init-script`), 직접 작성한 Playwright 코드, 수동 프롬프트 설정이 필요한 경우 아래를 펼쳐 참고하세요.

<details>
<summary><strong><code>@playwright/mcp --init-script</code> (확장 설치나 <code>unsafe</code> 없이 MCP 서버에 직접 적용)</strong></summary>

`@playwright/mcp` 실행 인자에 `dist/init-script.js` 한 줄을 추가합니다.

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

</details>

<details>
<summary><strong>Playwright 코드에서 직접 주입 (<code>context.addInitScript()</code>)</strong></summary>

```js
import { chromium } from 'playwright';

const browser = await chromium.launch({ headless: false });
const context = await browser.newContext();
await context.addInitScript({ path: './dist/init-script.js' });
```

</details>

<details>
<summary><strong>수동 에이전트 시스템 프롬프트 (Agent Skill을 사용하지 않는 경우만)</strong></summary>

**Agent Skill (방법 1)**을 설치했다면 아래 규칙이 `SKILL.md`에 이미 포함되어 있으므로 `GEMINI.md`, `AGENTS.md`, `CLAUDE.md`에 별도로 추가할 필요가 없습니다.

스킬을 쓰지 않는 경우 아래 규칙을 시스템 프롬프트에 추가해 활용할 수 있습니다.

```markdown
## 시각 포인터 피드백 및 안전 클릭 (agent-pointer)
- 목록→상세 이동 시 URL로 직접 이동하지 않고 화면의 링크를 클릭해 사람이 탐색 흐름을 따라갈 수 있게 한다.
- 브라우저 화면에서 요소를 클릭하기 전에는 `browser_run_code_unsafe` 1회 호출로 대상 요소를 화면 중앙으로 부드럽게 스크롤(`scrollIntoView({ behavior: 'smooth', block: 'center' })`) → `600~800ms` 대기 → `isVisible()` 확인(요소가 사라지거나 가려지면 임의 클릭 없이 즉시 실패 사유·현재 상태 반환) → Playwright `locator.click({ timeout: 5000 })`을 실행한다.
- DOM `el.click()`은 마우스 좌표와 클릭 파동이 발생하지 않으므로 금지하며, 반드시 Playwright `locator.click()`(또는 `browser_run_code_unsafe` 미지원 환경에서는 `browser_click`)을 사용한다.
- 본문·가격표·요약 영역 등 특정 구역을 읽거나 확인할 때는 필요 시 아래 호출로 읽는 위치를 표시한다:
  `window.__agentPointer?.read('<css-selector>', '읽는 중')`
- 현재 진행 중인 작업이나 다음 행동을 고민하는 동안에는 포인터 옆에 상태를 표시한다:
  `window.__agentPointer?.think('가격 비교 중...')` 또는 `window.__agentPointer?.status('배송 옵션 확인 중')`
- 페이지 이동 직전에는 `{ onLoad: '...' }`(로드 완료 시 자동 전환, `''` 전달 시 즉시 해제)를 사용하거나, 이동과 다음 분석 단계를 함께 아우르는 문구(예: `'상세 페이지 이동 및 내용 분석 중...'`)를 사용해 로드 완료 후에도 '불러오는 중...' 문구가 남지 않게 한다.
- 브라우저 작업을 마치면 즉시 `window.__agentPointer?.clearStatus()`를 호출해 말풍선을 해제한다(호출을 놓쳐도 기본 30초 안전망 타임아웃 후 자동 해제됨).
- 오버레이가 꺼져 있어도 오류가 나지 않도록 항상 옵셔널 체이닝(`window.__agentPointer?.`)을 사용한다.
```

</details>

---

## JavaScript API (`window.__agentPointer`)

**Chrome Extension**, **Agent Skill**, **`--init-script`** 모두 동일한 `window.__agentPointer` API를 제공합니다.

```js
// 특정 영역을 읽고 있음을 표시 (하이라이트 박스 + 포인터 이동 + 라벨)
window.__agentPointer?.read('main article', '본문 읽는 중', {
  duration: 3200,  // ms (0이면 clear() 전까지 유지)
  scroll: 'auto',  // 'auto' (화면 밖일 때만 부드럽게 스크롤) | true (항상) | false (안 함)
});

// 요소 강조 (선택적 라벨)
window.__agentPointer?.highlight('#price-summary', '가격 확인');

// 임의 좌표로 포인터 이동 / 클릭 이펙트
window.__agentPointer?.moveTo(420, 300, '탐색 중');
window.__agentPointer?.click(420, 300, '클릭');

// 포인터 옆에 지속되는 생각·작업 상태 말풍선 표시 (기본 30초 안전망 타임아웃)
window.__agentPointer?.think('가격 비교 중...');                // 점 애니메이션과 함께 생각 중 표시
window.__agentPointer?.status('배송 옵션 확인 중');             // 진행 중 상태 표시
window.__agentPointer?.think('긴 분석 중...', { duration: 0 }); // clearStatus() 전까지 무기한 유지
window.__agentPointer?.think('상세 페이지 불러오는 중...', {
  onLoad: '상세 페이지 분석 중...',                             // 다음 페이지 DOMContentLoaded 시 자동 전환 (''이면 즉시 해제)
});
window.__agentPointer?.clearStatus();                           // 상태 말풍선 즉시 해제

// 스포트라이트 제거
window.__agentPointer?.clear();

// 표시 ON/OFF, 색상, 기본 라벨 언어('auto' | 'en' | 'ko'), 타임아웃 변경
window.__agentPointer?.setEnabled(false);
window.__agentPointer?.setColor('#10b981');
window.__agentPointer?.setOptions({ locale: 'auto', autoHideMs: 5000, statusTimeoutMs: 30000 });

// 읽기 전용 런타임 메타데이터
window.__agentPointer?.version; // 예: '0.1.3'
window.__agentPointer?.source;  // 'extension' | 'init-script'
```

---

## 개발 및 프로젝트 구조

외부 런타임 의존성이 없는 순수 JavaScript 프로젝트입니다. `src/pointer-core.js`를 수정한 뒤 `npm run check`를 실행하면 모든 배포 파일이 자동으로 동기화됩니다.

```bash
# src/pointer-core.js -> extension/, dist/, skills/agent-pointer/assets/ 동기화
npm run build

# 빌드 + 전체 JS 문법 검사
npm run check
```

<details>
<summary><strong>프로젝트 구조 보기</strong></summary>

```text
agent-pointer/
├── src/
│   └── pointer-core.js             # Shadow DOM 오버레이·애니메이션·이벤트 추적 핵심 로직
├── extension/                      # Chrome Extension (Manifest V3) — 그대로 로드 가능
│   ├── manifest.json
│   ├── background.js               # 탭 단위(tabId) chrome.storage.session 격리 및 정리
│   ├── pointer-core.js             # 빌드 시 src/pointer-core.js 에서 복사
│   ├── content.js                  # ISOLATED 월드: 설정 동기화 & 코어 마운트
│   ├── page-api.js                 # MAIN 월드: window.__agentPointer 브리지
│   ├── popup.html / .css / .js
│   └── icons/
├── skills/
│   └── agent-pointer/
│       ├── SKILL.md                # Agent Skill (자동 주입 + 시각 피드백 규칙)
│       └── assets/
│           └── init-script.js      # 빌드 시 dist/init-script.js 에서 복사
├── dist/
│   └── init-script.js              # @playwright/mcp --init-script 용 단일 파일
├── assets/
│   └── demo.gif                    # README 동작 데모 GIF
└── scripts/
    └── build.mjs                   # 멀티 타겟 빌드 및 스킬 버전 동기화 스크립트
```

</details>

## License

MIT
