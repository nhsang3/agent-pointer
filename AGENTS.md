# Agent Instructions (`agent-pointer`)

## Project Overview
`agent-pointer` is a zero-dependency vanilla JavaScript overlay that visualizes AI browser agent activity (mouse pointer movement, click ripples, input focus, and reading-area spotlights) in live browser streams such as Playwright MCP, Selkies, Puppeteer, Selenium, and Chrome DevTools MCP.

### Core Design Principles
- **Zero runtime dependencies**: Pure browser JavaScript and Node.js built-ins only (no bundler or npm runtime packages).
- **Shadow DOM isolation**: All overlay UI is rendered inside a ShadowRoot so host page CSS never conflicts with the overlay.
- **Zero-prompt by default**: Mouse, click, and input focus tracking must work automatically from DOM events without requiring agent prompt changes.
- **Optional explicit API**: `window.__agentPointer` exposes optional helpers (e.g., `read()`, `highlight()`, `moveTo()`) bridged across `MAIN` and `ISOLATED` worlds in the Chrome Extension.

## Source of Truth & Generated Files
- **Edit `src/pointer-core.js`** for all core overlay, animation, and tracking logic.
- **Do NOT edit generated files directly**:
  - `extension/pointer-core.js` — copied from `src/pointer-core.js` by `scripts/build.mjs`
  - `dist/init-script.js` — bundled from `src/pointer-core.js` by `scripts/build.mjs`
  - `skills/agent-pointer/assets/init-script.js` — copied from `dist/init-script.js` by `scripts/build.mjs`
- Extension-specific glue lives in `extension/` (`manifest.json`, `background.js`, `content.js`, `page-api.js`, `popup.html`, `popup.css`, `popup.js`).

## Build & Verification
After any code change, run:
```bash
npm run check
```
This runs `node scripts/build.mjs` to regenerate `extension/pointer-core.js` and `dist/init-script.js`, then syntax-checks all scripts with `node --check`. Always include updated build artifacts when committing changes to `src/pointer-core.js`.

## Documentation
- `README.md` is the default English documentation; `README.ko.md` is the Korean mirror.
- Keep both files in sync whenever features, `window.__agentPointer` APIs, CLI flags, or usage instructions change.
