# Agent Pointer

**English** | [한국어](README.ko.md)

A lightweight visual overlay that renders a **mouse pointer, click ripples, focus indicator, and reading-area spotlight** while browser AI agents (Playwright MCP, Selkies, Puppeteer, Selenium, Chrome DevTools MCP) operate a live browser.

![Agent Pointer Demo](assets/demo.gif)

Built from a single zero-dependency core (`src/pointer-core.js`) with three ready-to-use targets:
- **Chrome Extension (`extension/`)** — Works across all Chromium-based automation tools, persists pointer coordinates across different origins (`chrome.storage.session`), and includes a popup UI for ON/OFF and styling.
- **Playwright `--init-script` (`dist/init-script.js`)** — Single-file drop-in for `@playwright/mcp --init-script=...` or `context.addInitScript()`.
- **Agent Skill (`skills/agent-pointer/`)** — Install on the LLM side (`SKILL.md`) to auto-inject into Playwright MCP sessions with zero browser or server config changes.

---

## Features

- **Zero-Prompt Automatic Tracking**: Listens to `mousemove`, `mousedown`, `mouseup`, and `click` events dispatched by Playwright/CDP so the virtual pointer moves smoothly without any changes to your agent.
- **Click Ripple & Press State**: Animated ripple rings expand from the exact click coordinate with auto-localized action badges (`Click` / `Right click` or `클릭` / `우클릭` based on browser language).
- **Input Focus Tracking**: Automatically glides to focused `input`, `textarea`, `select`, or `contenteditable` elements.
- **Reading-Area Spotlight API**: Call `window.__agentPointer?.read(selector, 'Reading...')` to highlight the section the agent is currently inspecting.
- **Persistent Thinking / Status Bubble**: Call `window.__agentPointer?.think('Comparing prices...')` or `status('Checking cart')` to keep an animated thought/task pill next to the pointer even while the agent is reasoning between actions (persists across navigations, auto-flips near viewport edges, includes a 30s safety timeout, and fades out cleanly after 5s of idle time).
- **Shadow DOM Isolation**: Mounted in an open ShadowRoot so page styles never break the overlay and overlay styles never leak into the page.

---

## Quick Start

### Choosing an Installation Method

| Method | Setup Effort | Supported Environments | Pros | Limitations |
| :--- | :--- | :--- | :--- | :--- |
| **1. Chrome Extension** | Medium (browser setup) | Almost all Chromium tools (Playwright, Selkies, Puppeteer, Selenium, Chrome DevTools MCP) | **All features**: cross-origin cursor & bubble persistence (`chrome.storage.session`), ON/OFF & color popup UI, zero-prompt | Requires loading the unpacked extension in Chrome or passing Chromium CLI flags |
| **2. `@playwright/mcp` `--init-script`** | Easy (1 CLI flag) | `@playwright/mcp` | Zero-prompt, automatic on every page without agent involvement | Requires access to MCP server config; same-origin persistence only (`sessionStorage`); no popup UI |
| **3. Agent Skill (`SKILL.md`)** | **Simplest** (1 CLI command) | Skill-compatible AI agents + Playwright MCP (`browser_run_code_unsafe`) | Zero browser/server config; **includes `read()`/`think()`/`status()` rules** (no `GEMINI.md`/`AGENTS.md` edit needed) | Requires `browser_run_code_unsafe` for auto-injection; same-origin persistence only; no popup UI |
| **4. Playwright Code** | Easy (1 line in code) | Custom Playwright scripts | Direct programmatic control via `context.addInitScript()` | For custom Playwright codebases; same-origin persistence only; no popup UI |

> **Recommended setups**
> - **Fastest start**: Install **Agent Skill only (Option 3)** — no browser/server changes and no `GEMINI.md`/`AGENTS.md` prompt edits required.
> - **Best overall experience**: Install **Chrome Extension (Option 1) + Agent Skill (Option 3)** together — the extension handles full-featured tracking across every environment (including cross-origin persistence and popup UI), while the skill automatically skips injection and provides `read()`/`think()`/`status()` guidance with zero manual prompt setup.

---

### Option 1. Chrome Extension (Universal · Full Features)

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

### Option 2. `@playwright/mcp` `--init-script` (MCP Server Config)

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

---

### Option 3. Agent Skill (`SKILL.md` — Zero Browser / Server Setup)

No Chrome Extension or MCP server config needed. Install the skill in your AI agent (Antigravity, Claude Code, Codex, Cursor, etc.):

```bash
npx skills add nhsang3/agent-pointer
```

Or copy `skills/agent-pointer/` into your agent's skills directory.

- **How it works**: On a new Playwright MCP session, the agent checks `window.__agentPointer` and—if not already installed—registers `init-script.js` once per context via `browser_run_code_unsafe` (`context.addInitScript()`), using either the bundled local asset or the immutable GitHub Release tag matching the installed skill version (with latest-release fallback).
- **Also includes**: Built-in `read()`, `think()`, `status()`, and `clearStatus()` guidance (so you can use it alongside the Chrome Extension or `--init-script` too).
- **Limitations**: Requires `browser_run_code_unsafe` for context-wide auto-injection, persists state within the same origin only (`sessionStorage`), and has no popup UI.

---

### Option 4. Playwright Code

```js
import { chromium } from 'playwright';

const browser = await chromium.launch({ headless: false });
const context = await browser.newContext();
await context.addInitScript({ path: './dist/init-script.js' });
```

---

## Optional: Agent System Prompt

> **Note**: If you installed the **Agent Skill (Option 3)**, these instructions are already built into `SKILL.md`—you do **not** need to add them to `GEMINI.md`, `AGENTS.md`, or `CLAUDE.md`.

`agent-pointer` works out of the box for clicks, hovers, and typing without changing your agent's prompt.
However, if you are not using the Agent Skill, adding the short snippet below to your system prompt (`GEMINI.md`, `AGENTS.md`, `CLAUDE.md`, or global rules) makes actions much easier for a human observer to follow—and enables reading-area highlights.

```markdown
## Visual Pointer Feedback (agent-pointer)
- Before clicking an element on a visible browser stream, scroll it into view (`scrollIntoView({ behavior: 'smooth', block: 'center' })`) and pause briefly (~300–500ms) so the human observer can follow the pointer.
- When reading or inspecting a specific section (e.g., price summary, article body, table), optionally highlight it via:
  `window.__agentPointer?.read('<css-selector>', 'Reading...')`
- Show what you are currently doing or thinking about next (especially before pausing to reason) via:
  `window.__agentPointer?.think('Comparing prices...')` or `window.__agentPointer?.status('Checking delivery options')`.
- Call `window.__agentPointer?.clearStatus()` as soon as browser work finishes so the bubble clears immediately (a 30s safety timeout also clears stale bubbles automatically).
- Always use optional chaining (`window.__agentPointer?.`) so scripts never fail when the overlay is disabled.
```

---

## JavaScript API (`window.__agentPointer`)

Both the **Chrome Extension** and **`--init-script`** expose the exact same `window.__agentPointer` API in the page's main world:

```js
// Highlight an area the agent is reading (spotlight box + pointer glide + label)
window.__agentPointer?.read('main article', 'Reading article', {
  duration: 3200, // ms (0 = keep until clear() is called)
  scroll: false,  // true = smoothly scroll target into view
});

// Highlight an element with an optional label
window.__agentPointer?.highlight('#price-summary', 'Checking price');

// Move pointer or trigger a visual click ripple at viewport coordinates
window.__agentPointer?.moveTo(420, 300, 'Inspecting');
window.__agentPointer?.click(420, 300, 'Click');

// Show a persistent thinking/status pill next to the pointer (survives page navigation, 30s safety timeout by default)
window.__agentPointer?.think('Comparing prices...');            // animated thinking dots
window.__agentPointer?.status('Checking shipping options');     // pulsing status dot
window.__agentPointer?.think('Long analysis...', { duration: 0 }); // keep until clearStatus()
window.__agentPointer?.clearStatus();                           // hide persistent status immediately

// Clear the active spotlight box
window.__agentPointer?.clear();

// Toggle visibility, accent color, locale ('auto' | 'en' | 'ko'), or timeouts at runtime
window.__agentPointer?.setEnabled(false);
window.__agentPointer?.setColor('#10b981');
window.__agentPointer?.setOptions({ locale: 'en', autoHideMs: 5000, statusTimeoutMs: 30000 });
```

---

## Development & Build

Pure vanilla JavaScript with zero runtime dependencies.

```bash
# Sync src/pointer-core.js -> extension/pointer-core.js & dist/init-script.js
npm run build

# Build and run syntax checks across all JS files
npm run check
```

## Project Structure

```text
agent-pointer/
├── src/
│   └── pointer-core.js      # Shadow DOM overlay, animation, and event tracking core
├── extension/               # Chrome Extension (Manifest V3) — loadable as-is
│   ├── manifest.json
│   ├── background.js        # Enables chrome.storage.session for cross-origin persistence
│   ├── pointer-core.js      # Copied from src/pointer-core.js during build
│   ├── content.js           # ISOLATED world: syncs settings & mounts core
│   ├── page-api.js          # MAIN world: exposes window.__agentPointer bridge
│   ├── popup.html / .css / .js
│   └── icons/
├── dist/
│   └── init-script.js       # Single-file bundle for @playwright/mcp --init-script
└── scripts/
    └── build.mjs            # Dual-target build script
```

## License

MIT
