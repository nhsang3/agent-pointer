# Agent Pointer

[English](README.md) | **한국어**

브라우저 AI 에이전트가 조작하는 화면에 **마우스 포인터·클릭 파동·포커스 표시·읽기 영역 스포트라이트·생각/상태 말풍선**을 실시간으로 가시화해 주는 무의존성 경량 오버레이입니다.

![Agent Pointer Demo](assets/demo.gif)

---

## 주요 기능

- **프롬프트 없는 자동 마우스 추적**: Playwright/CDP가 발생시키는 `mousemove`·`mousedown`·`click` 이벤트를 감지해 별도 설정 없이도 포인터가 부드럽게 이동합니다.
- **클릭 파동 & 입력 포커스 추적**: 클릭 좌표에서 원형 파동과 언어별 라벨(`클릭`/`우클릭`/`입력 중` 또는 영문)을 표시하고, 입력창 포커스 시 자동으로 이동합니다.
- **읽기 영역 스포트라이트 (`read`)**: `window.__agentPointer?.read(selector, '읽는 중')`으로 에이전트가 현재 확인 중인 구역을 강조 표시합니다.
- **생각·작업 상태 말풍선 (`think` / `status`)**: 에이전트가 사고하는 동안에도 포인터 옆에 애니메이션 상태 말풍선을 유지합니다(페이지 이동 시 복원, 화면 경계 자동 반전, 30초 안전망 타임아웃, 5초 유휴 자동 숨김).
- **Shadow DOM 격리**: 페이지 CSS와 충돌하지 않으며 오버레이 스타일이 호스트 페이지로 새어 나가지 않습니다.

---

## 빠른 시작

| 방식 | 설치 간편도 | 지원 환경 | 장점 | 제한 사항 |
| :--- | :--- | :--- | :--- | :--- |
| **1. Agent Skill (`SKILL.md`)** | **가장 간편** (명령 1줄) | 스킬 지원 AI 에이전트 + Playwright MCP | 브라우저·서버 설정 불필요, **`read()`/`think()`/`status()` 규칙 내장** (`GEMINI.md`·`AGENTS.md` 수정 불필요) | 자동 주입 시 `browser_run_code_unsafe` 필요, 동일 도메인만 상태 유지(`sessionStorage`), 팝업 UI 없음 |
| **2. Chrome Extension** | 브라우저 설정 | 대부분의 Chromium 환경 (Playwright, Selkies, Puppeteer, Selenium, Chrome DevTools MCP 등) | **모든 기능 지원**: 다른 도메인 이동 시에도 좌표·말풍선 유지(`chrome.storage.session`), ON/OFF·색상 팝업 UI, `unsafe` 권한 불필요 | 크롬에 확장 프로그램 로드 또는 Chromium 실행 플래그 설정 필요 |

> **추천 조합**
> - **가장 빠르게 시작하기**: **Agent Skill만 단독 설치 (방법 1)** — 브라우저·서버 설정도, `GEMINI.md`/`AGENTS.md` 프롬프트 수정도 필요 없습니다.
> - **가장 완벽한 경험 (추천)**: **Agent Skill (방법 1) + Chrome Extension (방법 2) 함께 설치** — 크롬 확장이 모든 환경에서 크로스 오리진 상태 유지·팝업 UI를 담당하고(`browser_run_code_unsafe`가 꺼진 환경 포함), 스킬은 중복 주입을 자동으로 건너뛰며 기본 `browser_evaluate`로 `read()`/`think()`/`status()` 가이드만 수행합니다.

---

### 방법 1. Agent Skill (`SKILL.md` — 가장 간편)

사용 중인 AI 에이전트(Antigravity, Claude Code, Codex, Cursor 등)에 스킬을 설치합니다.

```bash
npx skills add nhsang3/agent-pointer
```

또는 `skills/agent-pointer/` 폴더를 에이전트의 스킬 디렉터리에 복사합니다.

- 브라우저에 `agent-pointer`가 **아직 없는 경우**, 에이전트가 `browser_run_code_unsafe`로 컨텍스트당 1회 `context.addInitScript()`를 자동 등록합니다(로컬 환경은 스킬 내장 파일 사용, 원격 Playwright MCP는 설치된 스킬 버전에 고정된 GitHub Release 태그 / 미배포 시 최신 Release 태그 폴백).
- **Chrome Extension**(또는 `--init-script`)이 **이미 활성화된 경우**, 스킬은 주입을 건너뛰고 `read()` / `think()` / `status()` / `clearStatus()` 가이드 역할만 수행합니다.

---

### 방법 2. Chrome Extension (전체 기능 · 범용)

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

일반 사용자는 위 **방법 1** 또는 **방법 1 + 방법 2**만으로 충분합니다. 서버 설정(`--init-script`), 직접 작성한 Playwright 코드, 수동 프롬프트 설정이 필요한 경우 아래를 펼쳐 참고하세요.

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
## 시각 포인터 피드백 (agent-pointer)
- 브라우저 화면에서 요소를 클릭하기 전에는 대상 요소를 화면 중앙으로 부드럽게 스크롤(`scrollIntoView({ behavior: 'smooth', block: 'center' })`)하고 약 0.3~0.5초 대기한 뒤 클릭해 사람이 포인터 이동을 인지할 수 있게 한다.
- 본문·가격표·요약 영역 등 특정 구역을 읽거나 확인할 때는 필요 시 아래 호출로 읽는 위치를 표시한다:
  `window.__agentPointer?.read('<css-selector>', '읽는 중')`
- 현재 진행 중인 작업이나 다음 행동을 고민하는 동안에는 포인터 옆에 상태를 표시한다:
  `window.__agentPointer?.think('가격 비교 중...')` 또는 `window.__agentPointer?.status('배송 옵션 확인 중')`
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
  duration: 3200, // ms (0이면 clear() 전까지 유지)
  scroll: false,  // true면 해당 요소로 부드럽게 스크롤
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
window.__agentPointer?.clearStatus();                           // 상태 말풍선 즉시 해제

// 스포트라이트 제거
window.__agentPointer?.clear();

// 표시 ON/OFF, 색상, 기본 라벨 언어('auto' | 'en' | 'ko'), 타임아웃 변경
window.__agentPointer?.setEnabled(false);
window.__agentPointer?.setColor('#10b981');
window.__agentPointer?.setOptions({ locale: 'auto', autoHideMs: 5000, statusTimeoutMs: 30000 });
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
│   ├── background.js               # cross-origin 좌표 저장용 session storage 권한 설정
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
