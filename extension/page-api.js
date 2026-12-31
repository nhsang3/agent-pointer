/**
 * MAIN-world bridge for Chrome Extension mode.
 * Exposes the same `window.__agentPointer` API as `dist/init-script.js`.
 */
(function () {
  'use strict';

  if (window.__agentPointer) return;

  const VERSION = '0.1.3';
  const SOURCE = 'extension';
  const EVENT_NAME = 'agent-pointer';
  let seq = 0;

  function toSelector(target) {
    if (!target) return null;
    if (typeof target === 'string') return target;
    if (target.nodeType === 1) {
      const id = `ap-${++seq}-${Date.now()}`;
      target.setAttribute('data-agent-pointer-target', id);
      setTimeout(() => {
        if (target.getAttribute('data-agent-pointer-target') === id) {
          target.removeAttribute('data-agent-pointer-target');
        }
      }, 200);
      return `[data-agent-pointer-target="${id}"]`;
    }
    return null;
  }

  function emit(detail) {
    window.dispatchEvent(new CustomEvent(EVENT_NAME, { detail }));
  }

  const api = {
    moveTo(x, y, label) {
      emit({ action: 'moveTo', x, y, label });
    },
    click(x, y, label) {
      emit({ action: 'click', x, y, label });
    },
    read(target, label, opts = {}) {
      const selector = toSelector(target);
      if (!selector) return false;
      emit({ action: 'read', selector, label, ...opts });
      return true;
    },
    highlight(target, label = '', opts = {}) {
      const selector = toSelector(target);
      if (!selector) return false;
      emit({ action: 'highlight', selector, label, ...opts });
      return true;
    },
    clear() {
      emit({ action: 'clear' });
    },
    think(text, opts = {}) {
      const safeOpts = opts && typeof opts === 'object' ? opts : {};
      emit({
        action: 'think',
        text,
        duration: safeOpts.duration,
        persist: safeOpts.persist,
        onLoad: safeOpts.onLoad,
      });
    },
    status(text, opts = {}) {
      const safeOpts = opts && typeof opts === 'object' ? opts : {};
      emit({
        action: 'status',
        text,
        duration: safeOpts.duration,
        persist: safeOpts.persist,
        onLoad: safeOpts.onLoad,
      });
    },
    clearStatus() {
      emit({ action: 'clearStatus' });
    },
    setOptions(options) {
      emit({ action: 'config', options });
    },
    setEnabled(enabled) {
      emit({ action: 'config', options: { enabled: Boolean(enabled) } });
    },
    setColor(color) {
      emit({ action: 'config', options: { color } });
    },
  };

  Object.defineProperties(api, {
    version: {
      value: VERSION,
      enumerable: true,
      writable: false,
      configurable: false,
    },
    source: {
      value: SOURCE,
      enumerable: true,
      writable: false,
      configurable: false,
    },
  });

  window.__agentPointer = api;
})();
