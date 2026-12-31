---
name: agent-pointer
description: Automatically injects and controls the agent-pointer visual browser overlay (mouse cursor, click ripples, focus indicator, reading-area spotlight, and thinking/status bubbles) when operating a live browser via Playwright MCP without installing the Chrome Extension or configuring --init-script.
version: 0.1.0
---

# Agent Pointer Skill

Use this skill whenever you operate a visible browser (Playwright MCP, Selkies, or similar) so a human observer can see where your cursor is moving, what you are clicking, what section you are reading, and what you are thinking about.

## 1. Auto-Inject (Once per Browser Context)

Before calling `window.__agentPointer` helpers on a new browser session or isolated context, check whether `agent-pointer` is already active (e.g., via the Chrome Extension or `--init-script`). If it is already present, **skip injection**.

### Option A: Remote Playwright MCP (`browser_run_code_unsafe`)
Run this once per browser context. It fetches the immutable release tag matching this skill's version (`v0.1.0`), falling back to the latest published GitHub Release if that exact tag is unavailable, and registers it with `context.addInitScript()` so every subsequent navigation in the context gets the overlay automatically:

```js
async (page) => {
  const ready = await page.evaluate(() => Boolean(window.__agentPointer));
  if (ready) return { injected: false, reason: 'already-active' };

  const SKILL_TAG = 'v0.1.0';
  const cdnUrl = (tag) => `https://cdn.jsdelivr.net/gh/nhsang3/agent-pointer@${tag}/dist/init-script.js`;

  let res = await page.request.get(cdnUrl(SKILL_TAG));
  let resolvedTag = SKILL_TAG;
  if (!res.ok()) {
    const rel = await page.request.get('https://api.github.com/repos/nhsang3/agent-pointer/releases/latest');
    if (!rel.ok()) throw new Error('No published agent-pointer release found');
    const { tag_name } = await rel.json();
    resolvedTag = tag_name;
    res = await page.request.get(cdnUrl(resolvedTag));
  }
  if (!res.ok()) {
    throw new Error(`Failed to fetch init-script.js (${resolvedTag}): ${res.status()}`);
  }

  const script = await res.text();
  await page.context().addInitScript({ content: script });
  await page.addScriptTag({ content: script });
  return { injected: true, tag: resolvedTag };
}
```

### Option B: Local Playwright Server (Zero Network)
If the Playwright process can read local files from this skill's directory, register the bundled `assets/init-script.js` directly instead of fetching from CDN:

```js
async (page) => {
  const ready = await page.evaluate(() => Boolean(window.__agentPointer));
  if (ready) return { injected: false, reason: 'already-active' };

  const scriptPath = '<path-to-this-skill>/assets/init-script.js';
  await page.context().addInitScript({ path: scriptPath });
  await page.addScriptTag({ path: scriptPath });
  return { injected: true, source: 'local-skill-asset' };
}
```

> If `browser_run_code_unsafe` is not enabled in the user's Playwright MCP setup, you cannot auto-inject per context, but if the user has the **Chrome Extension** (or `--init-script`) active, skip injection and call the Section 2 helpers (`read()`, `think()`, `status()`, `clearStatus()`) via standard `browser_evaluate`.

---

## 2. Visual Feedback Rules

Once active (whether via skill injection, the Chrome Extension, or `--init-script`), you can call these helpers via `browser_evaluate` or inside `browser_run_code_unsafe`:

- **Always use optional chaining (`window.__agentPointer?.`)** so page scripts never throw if the overlay is disabled.
- **Smoothly scroll before clicking**: scroll target elements into view (`scrollIntoView({ behavior: 'smooth', block: 'center' })`) and pause briefly (~300–600ms) so the observer can track the pointer.
- **Highlight reading areas**: when inspecting a specific section (article body, price table, summary card), call:
  ```js
  window.__agentPointer?.read('<css-selector>', 'Reading...', { duration: 3200 });
  ```
- **Show thinking / task status**: before pausing to reason or between multi-step actions, show a persistent bubble next to the pointer:
  ```js
  window.__agentPointer?.think('Comparing prices...');
  // or
  window.__agentPointer?.status('Checking delivery options');
  ```
- **Clear status when done**: always call `window.__agentPointer?.clearStatus()` before replying to the user so no stale bubble stays on screen.
- **Optional styling / locale**:
  ```js
  window.__agentPointer?.setOptions({ color: '#6366f1', locale: 'en' }); // 'auto' | 'en' | 'ko'
  ```

---

## 3. Limitations of Skill-Only Injection

- **Same-origin persistence only**: uses `sessionStorage`, so pointer coordinates and status bubbles reset when navigating to a different origin (use the Chrome Extension for cross-origin `chrome.storage.session` persistence).
- **No popup UI**: configure color/locale via `window.__agentPointer?.setOptions(...)`.
- **Requires one bootstrap call per context**: new browser contexts need the step 1 injection once.
