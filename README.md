# Agent Pointer

**English** | [한국어](README.ko.md)

A lightweight, zero-dependency visual overlay that renders a **mouse pointer, click ripples, focus indicator, reading-area spotlight, and thinking/status bubble** while browser AI agents operate a live browser.

![Agent Pointer Demo](assets/demo.gif)

---

## Features

- **Zero-Prompt Automatic Tracking**: Smoothly tracks `mousemove`, `mousedown`, `mouseup`, and `click` events dispatched by Playwright/CDP without changing your agent.
- **Click Ripple & Focus Indicator**: Expanding click ripples with auto-localized badges (`Click` / `Right click` / `Typing` or Korean equivalents) and automatic focus tracking for editable inputs.
- **Reading-Area Spotlight (`read`)**: Highlight the exact section the agent is inspecting with `window.__agentPointer?.read(selector, 'Reading...')`.
- **Thinking & Status Bubble (`think` / `status`)**: Show what the agent is reasoning about next to the pointer (tab-isolated persistence across navigations, optional `onLoad` auto-transition/clear on page load, auto-flips near viewport edges, 30s safety timeout, 5s idle fade-out).
- **Shadow DOM Isolation**: Mounted in an open ShadowRoot so host page CSS never breaks the overlay and overlay styles never leak into the page.

---

## Quick Start

`agent-pointer` has two complementary pieces—**Agent Skill** (LLM side) and **Chrome Extension** (browser side). Each works standalone, **but installing both together is recommended** for the complete experience.

| Setup | What You Get | Notes |
| :--- | :--- | :--- |
| **Agent Skill + Chrome Extension** *(Recommended)* | **All features**: cursor, click ripples, focus, cross-origin persistence, popup UI, plus `read()` / `think()` / `status()` | Works even when `browser_run_code_unsafe` is disabled (skill skips injection and uses standard `browser_evaluate`) |
| **Agent Skill only** | Fastest 1-command start with zero browser/server config + `read()` / `think()` / `status()` | Auto-injection requires `browser_run_code_unsafe`; same-origin state only (`sessionStorage`); no popup UI |
| **Chrome Extension only** | Zero-prompt automatic tracking (cursor, click ripples, focus), cross-origin persistence, popup UI across all Chromium tools | No automatic `read()` / `think()` / `status()` calls unless invoked manually |

---

### 1. Install the Agent Skill (LLM Side)

Install the skill in your AI agent (Antigravity, Claude Code, Codex, Cursor, etc.):

```bash
npx skills add nhsang3/agent-pointer
```

Or copy `skills/agent-pointer/` into your agent's skills directory.

- **With Chrome Extension installed**: automatically skips injection and guides the agent to call `read()`, `think()`, `status()`, and `clearStatus()`.
- **Standalone (no Chrome Extension)**: automatically injects `init-script.js` once per Playwright MCP context via `browser_run_code_unsafe` (`context.addInitScript()`), using either the bundled local asset or the immutable GitHub Release tag matching the installed skill version (with latest-release fallback).

---

### 2. Install the Chrome Extension (Browser Side)

Works with Playwright, Selkies, Puppeteer, Selenium, Chrome DevTools MCP, or any Chromium browser.

#### A. Load manually in Chrome (Selkies / Local)
1. Open `chrome://extensions`
2. Enable **Developer mode** (top right)
3. Click **Load unpacked** and select this repository's `extension/` directory

#### B. Auto-load via Chromium CLI flags (Docker / Selkies)
```bash
chromium \
  --disable-extensions-except=/path/to/agent-pointer/extension \
  --load-extension=/path/to/agent-pointer/extension
```

---

### Advanced / Alternative Setups

Most users only need **Step 1 + Step 2** (or either one standalone). Expand below for server-side `--init-script`, custom Playwright scripts, or manual system prompts.

<details>
<summary><strong><code>@playwright/mcp --init-script</code> (Server / Docker setup without Chrome Extension or <code>unsafe</code>)</strong></summary>

Pass `dist/init-script.js` directly to `@playwright/mcp`:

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

#### Docker Compose example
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
<summary><strong>Playwright Code (<code>context.addInitScript()</code>)</strong></summary>

```js
import { chromium } from 'playwright';

const browser = await chromium.launch({ headless: false });
const context = await browser.newContext();
await context.addInitScript({ path: './dist/init-script.js' });
```

</details>

<details>
<summary><strong>Manual Agent System Prompt (only if you are NOT using the Agent Skill)</strong></summary>

If you installed the **Agent Skill (Option 1)**, these rules are already included—you do **not** need to add them to `GEMINI.md`, `AGENTS.md`, or `CLAUDE.md`.

If you prefer not to use the skill, add this snippet to your system prompt:

```markdown
## Visual Pointer Feedback & Safe Clicks (agent-pointer)
- For list → detail navigation, click the visible link on screen instead of jumping directly to the URL so the human observer can follow the flow.
- Before clicking an element on a visible browser stream, use a single `browser_run_code_unsafe` call to scroll it into view (`scrollIntoView({ behavior: 'smooth', block: 'center' })`), pause `600–800ms`, verify `isVisible()` (if disappeared or obscured, stop without blind clicking and return the failure reason + current state), and click via Playwright `locator.click({ timeout: 5000 })`.
- Never use DOM `el.click()` (it produces no mouse coordinates or click ripples). Always use Playwright `locator.click()`, or `browser_click` when `browser_run_code_unsafe` is unavailable.
- When reading or inspecting a specific section (e.g., price summary, article body, table), optionally highlight it via:
  `window.__agentPointer?.read('<css-selector>', 'Reading...')`
- Show what you are currently doing or thinking about next (especially before pausing to reason) via:
  `window.__agentPointer?.think('Comparing prices...')` or `window.__agentPointer?.status('Checking delivery options')`.
- Right before navigating to a new page, either pass `{ onLoad: '...' }` (or `{ onLoad: '' }` to clear on load) or use a label that covers both navigation and the next analysis step so the bubble does not get stuck on a "Loading..." message.
- Call `window.__agentPointer?.clearStatus()` as soon as browser work finishes so the bubble clears immediately (a 30s safety timeout also clears stale bubbles automatically).
- Always use optional chaining (`window.__agentPointer?.`) so scripts never fail when the overlay is disabled.
```

</details>

---

## JavaScript API (`window.__agentPointer`)

All installation targets (**Chrome Extension**, **Agent Skill**, and **`--init-script`**) expose the exact same `window.__agentPointer` API in the page's main world:

```js
// Highlight an area the agent is reading (spotlight box + pointer glide + label)
window.__agentPointer?.read('main article', 'Reading article', {
  duration: 3200,  // ms (0 = keep until clear() is called)
  scroll: 'auto',  // 'auto' (scroll if offscreen) | true (always) | false (never)
});

// Highlight an element with an optional label
window.__agentPointer?.highlight('#price-summary', 'Checking price');

// Move pointer or trigger a visual click ripple at viewport coordinates
window.__agentPointer?.moveTo(420, 300, 'Inspecting');
window.__agentPointer?.click(420, 300, 'Click');

// Show a persistent thinking/status pill next to the pointer (30s safety timeout by default)
window.__agentPointer?.think('Comparing prices...');                // animated thinking dots
window.__agentPointer?.status('Checking shipping options');         // pulsing status dot
window.__agentPointer?.think('Long analysis...', { duration: 0 });  // keep until clearStatus()
window.__agentPointer?.think('Loading detail page...', {
  onLoad: 'Analyzing details...',                                   // auto-switch on next page DOMContentLoaded ('' clears immediately)
});
window.__agentPointer?.clearStatus();                               // hide persistent status immediately

// Clear the active spotlight box
window.__agentPointer?.clear();

// Toggle visibility, accent color, locale ('auto' | 'en' | 'ko'), or timeouts at runtime
window.__agentPointer?.setEnabled(false);
window.__agentPointer?.setColor('#10b981');
window.__agentPointer?.setOptions({ locale: 'en', autoHideMs: 5000, statusTimeoutMs: 30000 });

// Read-only runtime metadata
window.__agentPointer?.version; // e.g. '0.1.3'
window.__agentPointer?.source;  // 'extension' | 'init-script'
```

---

## Development & Project Structure

Pure vanilla JavaScript with zero runtime dependencies. Edit `src/pointer-core.js` and run `npm run check` to sync all generated targets.

```bash
# Sync src/pointer-core.js -> extension/, dist/, and skills/agent-pointer/assets/
npm run build

# Build and run syntax checks across all JS files
npm run check
```

<details>
<summary><strong>Project Structure</strong></summary>

```text
agent-pointer/
├── src/
│   └── pointer-core.js             # Shadow DOM overlay, animation, and event tracking core
├── extension/                      # Chrome Extension (Manifest V3) — loadable as-is
│   ├── manifest.json
│   ├── background.js               # Enables per-tab chrome.storage.session isolation & cleanup
│   ├── pointer-core.js             # Generated from src/pointer-core.js
│   ├── content.js                  # ISOLATED world: syncs settings & mounts core
│   ├── page-api.js                 # MAIN world: exposes window.__agentPointer bridge
│   ├── popup.html / .css / .js
│   └── icons/
├── skills/
│   └── agent-pointer/
│       ├── SKILL.md                # Agent Skill (auto-inject + visual feedback rules)
│       └── assets/
│           └── init-script.js      # Generated from dist/init-script.js
├── dist/
│   └── init-script.js              # Single-file bundle for @playwright/mcp --init-script
├── assets/
│   └── demo.gif                    # Animated README demo
└── scripts/
    └── build.mjs                   # Multi-target build & skill version sync script
```

</details>

## License

MIT
