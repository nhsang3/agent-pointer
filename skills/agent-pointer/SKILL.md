---
name: agent-pointer
description: Always activate before operating a live browser via Playwright MCP. Automatically injects and controls the agent-pointer visual browser overlay (mouse cursor, click ripples, focus indicator, reading-area spotlight, and thinking/status bubbles) and enforces visible, safe click and scroll interactions so a human observer can follow every step.
version: 0.1.3
---

# Agent Pointer Skill

Always activate this skill whenever you operate a visible browser (Playwright MCP, Selkies, or similar) so a human observer can see where your cursor is moving, what you are clicking, what section you are reading, and what you are thinking about.

## 1. Auto-Inject (Once per Browser Context)

Before calling `window.__agentPointer` helpers on a new browser session or isolated context, check whether `agent-pointer` is already active (e.g., via the Chrome Extension or `--init-script`). If it is already present, **skip injection**—the snippet compares `window.__agentPointer.version` against this skill's version for informational purposes only (`outdated`), without forcing re-injection or blocking execution.

### Option A: Remote Playwright MCP (`browser_run_code_unsafe`)
Run this once per browser context. It fetches the immutable release tag matching this skill's version (`v0.1.3`), falling back to the latest published GitHub Release if that exact tag is unavailable, and registers it with `context.addInitScript()` so every subsequent navigation in the context gets the overlay automatically:

```js
async (page) => {
  const SKILL_VERSION = '0.1.3';
  const SKILL_TAG = 'v0.1.3';

  const existing = await page.evaluate(() => {
    const ap = window.__agentPointer;
    if (!ap) return null;
    return { version: ap.version || null };
  });
  if (existing) {
    const isOlder = (a, b) => {
      if (!a) return true;
      const pa = a.split('.').map(Number);
      const pb = b.split('.').map(Number);
      for (let i = 0; i < 3; i++) {
        if ((pa[i] || 0) !== (pb[i] || 0)) return (pa[i] || 0) < (pb[i] || 0);
      }
      return false;
    };
    return {
      injected: false,
      reason: 'already-active',
      installedVersion: existing.version,
      skillVersion: SKILL_VERSION,
      outdated: isOlder(existing.version, SKILL_VERSION),
    };
  }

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
  const SKILL_VERSION = '0.1.3';

  const existing = await page.evaluate(() => {
    const ap = window.__agentPointer;
    if (!ap) return null;
    return { version: ap.version || null };
  });
  if (existing) {
    const isOlder = (a, b) => {
      if (!a) return true;
      const pa = a.split('.').map(Number);
      const pb = b.split('.').map(Number);
      for (let i = 0; i < 3; i++) {
        if ((pa[i] || 0) !== (pb[i] || 0)) return (pa[i] || 0) < (pb[i] || 0);
      }
      return false;
    };
    return {
      injected: false,
      reason: 'already-active',
      installedVersion: existing.version,
      skillVersion: SKILL_VERSION,
      outdated: isOlder(existing.version, SKILL_VERSION),
    };
  }

  const scriptPath = '<path-to-this-skill>/assets/init-script.js';
  await page.context().addInitScript({ path: scriptPath });
  await page.addScriptTag({ path: scriptPath });
  return { injected: true, source: 'local-skill-asset' };
}
```

> If `browser_run_code_unsafe` is not enabled in the user's Playwright MCP setup, you cannot auto-inject per context, but if the user has the **Chrome Extension** (or `--init-script`) active, skip injection and call the Section 2 helpers (`read()`, `think()`, `status()`, `clearStatus()`) via standard `browser_evaluate`.

---

## 2. Visual Feedback & Safe Click Rules

Once active (whether via skill injection, the Chrome Extension, or `--init-script`), follow these interaction rules and call helpers via `browser_evaluate` or inside `browser_run_code_unsafe`:

- **Always use optional chaining (`window.__agentPointer?.`)** so page scripts never throw if the overlay is disabled.
- **Click visible links instead of jumping by URL (list → detail)**: When navigating from a list or search result to a detail page, click the link on screen rather than navigating directly to its URL so the human observer can follow the flow.
- **Visible & safe click (`browser_run_code_unsafe`)**: Combine scrolling, visibility verification, and clicking into a single `browser_run_code_unsafe` call:
  1. Scroll the target into view smoothly: `scrollIntoView({ behavior: 'smooth', block: 'center' })`
  2. Wait `600–800ms` so the observer can follow the scroll and pointer
  3. Check `isVisible()` — if the element disappeared or is obscured, **do not click blindly**; immediately return the failure reason and current page state
  4. Execute Playwright `locator.click({ timeout: 5000 })`
  ```js
  async (page) => {
    const loc = page.locator('<selector>').first();
    if (!(await loc.count())) {
      return { ok: false, reason: 'not-found', url: page.url() };
    }
    await loc.evaluate((el) => el.scrollIntoView({ behavior: 'smooth', block: 'center' }));
    await page.waitForTimeout(700);
    if (!(await loc.isVisible())) {
      return { ok: false, reason: 'not-visible', url: page.url() };
    }
    await loc.click({ timeout: 5000 });
    return { ok: true, url: page.url() };
  }
  ```
- **Never use DOM `el.click()`**: Programmatic DOM `.click()` does not emit real mouse coordinates or trigger pointer movement / click ripples. Always use Playwright `locator.click()` (or `browser_click` in environments where `browser_run_code_unsafe` is unavailable).
- **Highlight reading areas**: when inspecting a specific section (article body, price table, summary card), call:
  ```js
  window.__agentPointer?.read('<css-selector>', 'Reading...', { duration: 3200 });
  ```
- **Show thinking / task status**: before pausing to reason or between multi-step actions, show a persistent bubble next to the pointer:
  ```js
  window.__agentPointer?.think('Comparing prices...');
  // or
  window.__agentPointer?.status('Checking delivery options');
  // Auto-transition (or clear with '') once the next page loads:
  window.__agentPointer?.think('Loading detail page...', { onLoad: 'Analyzing details...' });
  window.__agentPointer?.status('Opening checkout...', { onLoad: '' });
  ```
  - **Before page navigation**: use `{ onLoad: '...' }` (or `{ onLoad: '' }` to clear on arrival) so the bubble does not stay stuck on a "Loading..." label after the next page loads, or write a label that covers both navigation and the upcoming analysis step (e.g., `'Opening & analyzing product details...'`).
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
