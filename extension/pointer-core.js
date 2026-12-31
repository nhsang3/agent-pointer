/**
 * Agent Pointer Core
 * Zero-dependency visual mouse pointer, click ripple, focus tracker,
 * and reading-area spotlight overlay for browser AI agents.
 */
(function (globalScope) {
  'use strict';

  const VERSION = '0.1.3';
  const HOST_ID = '__agent-pointer-host__';
  const EVENT_NAME = 'agent-pointer';
  const STORAGE_KEY = '__agent_pointer_pos__';
  const STATUS_STORAGE_KEY = '__agent_pointer_status__';
  const MAX_RESTORE_STATUS_AGE_MS = 120000; // 2 min max staleness across navigations

  const DEFAULT_OPTIONS = {
    enabled: true,
    color: '#6366f1',
    showRipple: true,
    showFocus: true,
    showLabel: true,
    locale: 'auto', // 'auto' | 'en' | 'ko'
    autoHideMs: 5000, // 0 = never auto-hide
    statusTimeoutMs: 30000, // safety-net fallback timeout for think()/status() (0 = no timeout)
  };

  const LABELS = {
    en: {
      click: 'Click',
      rightClick: 'Right click',
      typing: 'Typing',
      reading: 'Reading',
    },
    ko: {
      click: '클릭',
      rightClick: '우클릭',
      typing: '입력 중',
      reading: '읽는 중',
    },
  };

  function resolveLocale(locale) {
    if (locale === 'ko' || locale === 'en') return locale;
    const lang = (typeof navigator !== 'undefined' && navigator.language)
      ? navigator.language.toLowerCase()
      : 'en';
    return lang.startsWith('ko') ? 'ko' : 'en';
  }

  function hexToRgba(hex, alpha) {
    const clean = String(hex || '#6366f1').replace('#', '').trim();
    const full = clean.length === 3
      ? clean.split('').map((c) => c + c).join('')
      : clean.padEnd(6, '0').slice(0, 6);
    const num = parseInt(full, 16);
    if (Number.isNaN(num)) return `rgba(99, 102, 241, ${alpha})`;
    const r = (num >> 16) & 255;
    const g = (num >> 8) & 255;
    const b = num & 255;
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }

  function isEditableElement(el) {
    if (!el || el.nodeType !== 1) return false;
    const tag = el.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
    return el.isContentEditable === true;
  }

  function resolveElement(target) {
    if (!target) return null;
    if (typeof target === 'string') {
      try {
        return document.querySelector(target);
      } catch (_) {
        return null;
      }
    }
    if (target.nodeType === 1) return target;
    return null;
  }

  function createDefaultStorage() {
    return {
      async getPosition() {
        try {
          const raw = sessionStorage.getItem(STORAGE_KEY);
          if (!raw) return null;
          const parsed = JSON.parse(raw);
          if (typeof parsed?.x === 'number' && typeof parsed?.y === 'number') {
            return parsed;
          }
        } catch (_) {}
        return null;
      },
      savePosition(pos) {
        try {
          sessionStorage.setItem(STORAGE_KEY, JSON.stringify(pos));
        } catch (_) {}
      },
      async getStatus() {
        try {
          const raw = sessionStorage.getItem(STATUS_STORAGE_KEY);
          if (!raw) return null;
          const parsed = JSON.parse(raw);
          if (parsed && typeof parsed.text === 'string') {
            return parsed;
          }
        } catch (_) {}
        return null;
      },
      saveStatus(status) {
        try {
          if (!status) {
            sessionStorage.removeItem(STATUS_STORAGE_KEY);
          } else {
            sessionStorage.setItem(STATUS_STORAGE_KEY, JSON.stringify(status));
          }
        } catch (_) {}
      },
    };
  }

  function createAgentPointer(initialOptions = {}, storageAdapter = null) {
    // Only mount in top-level window to avoid duplicate cursors in iframes
    if (window.top !== window.self) {
      return null;
    }

    // Prevent duplicate mounting (e.g., if both extension & init-script are loaded)
    if (document.getElementById(HOST_ID)) {
      return null;
    }

    const source = typeof initialOptions.source === 'string' && initialOptions.source
      ? initialOptions.source
      : 'init-script';

    const state = {
      ...DEFAULT_OPTIONS,
      ...initialOptions,
      x: -100,
      y: -100,
      visible: false,
      pressed: false,
      lastMoveTs: 0,
      lastSaveTs: 0,
      labelTimer: null,
      statusTimer: null,
      spotlightTimer: null,
      spotlightInstantTimer: null,
      idleTimer: null,
      scrollRafId: null,
      spotlightTarget: null,
      spotlightFollowPointer: false,
      persistentStatus: null, // { text, mode: 'think' | 'status' }
    };

    const storage = storageAdapter || createDefaultStorage();

    let host = null;
    let shadow = null;
    let pointerEl = null;
    let svgPathEl = null;
    let badgeEl = null;
    let badgeTextEl = null;
    let spotlightEl = null;
    let spotlightTagEl = null;
    let rippleLayerEl = null;
    let mounted = false;

    function buildStyles() {
      const accent = state.color;
      const accentSoft = hexToRgba(accent, 0.14);
      const accentRing = hexToRgba(accent, 0.55);

      return `
        :host {
          all: initial;
          position: fixed !important;
          inset: 0 !important;
          width: 100vw !important;
          height: 100vh !important;
          pointer-events: none !important;
          z-index: 2147483647 !important;
          overflow: hidden !important;
          font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Noto Sans KR", sans-serif !important;
        }

        .ap-root {
          position: fixed;
          inset: 0;
          pointer-events: none;
          --ap-accent: ${accent};
          --ap-accent-soft: ${accentSoft};
          --ap-accent-ring: ${accentRing};
        }

        .ap-root.ap-disabled {
          display: none !important;
        }

        .ap-pointer {
          position: fixed;
          top: 0;
          left: 0;
          pointer-events: none;
          will-change: transform, opacity;
          opacity: 0;
          transform: translate3d(-100px, -100px, 0);
          transition: transform 110ms cubic-bezier(0.22, 1, 0.36, 1), opacity 180ms ease;
        }

        .ap-pointer.ap-visible {
          opacity: 1;
        }

        .ap-pointer.ap-fast {
          transition: transform 45ms linear, opacity 180ms ease;
        }

        .ap-pointer.ap-instant {
          transition: opacity 180ms ease;
        }

        .ap-cursor-svg {
          display: block;
          width: 28px;
          height: 28px;
          transform-origin: 3px 3px;
          transition: transform 110ms ease;
          filter: drop-shadow(0 2px 5px rgba(0, 0, 0, 0.38));
        }

        .ap-pointer.ap-pressed .ap-cursor-svg {
          transform: scale(0.84);
        }

        .ap-badge {
          position: absolute;
          left: 22px;
          top: 20px;
          display: inline-flex;
          align-items: center;
          gap: 6px;
          max-width: 240px;
          padding: 4px 9px;
          border-radius: 999px;
          background: rgba(15, 23, 42, 0.9);
          color: #f8fafc;
          font-size: 11.5px;
          font-weight: 600;
          line-height: 1.3;
          white-space: nowrap;
          border: 1px solid rgba(255, 255, 255, 0.16);
          box-shadow: 0 4px 14px rgba(0, 0, 0, 0.28);
          opacity: 0;
          transform: translateY(3px);
          transition: opacity 150ms ease, transform 150ms ease, border-color 150ms ease;
        }

        .ap-badge.ap-flip-x {
          left: auto;
          right: 6px;
        }

        .ap-badge.ap-flip-y {
          top: auto;
          bottom: 6px;
        }

        .ap-badge.ap-show {
          opacity: 1;
          transform: translateY(0);
        }

        .ap-badge.ap-thinking,
        .ap-badge.ap-working {
          border-color: var(--ap-accent-ring);
        }

        .ap-badge-text {
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }

        .ap-badge-dots {
          display: none;
          align-items: center;
          gap: 3px;
          flex-shrink: 0;
        }

        .ap-badge.ap-thinking .ap-badge-dots {
          display: inline-flex;
        }

        .ap-badge-dots span {
          width: 4px;
          height: 4px;
          border-radius: 50%;
          background: var(--ap-accent);
          animation: ap-dot-bounce 1.2s infinite ease-in-out;
        }

        .ap-badge-dots span:nth-child(2) {
          animation-delay: 0.18s;
        }

        .ap-badge-dots span:nth-child(3) {
          animation-delay: 0.36s;
        }

        .ap-badge-pulse {
          display: none;
          width: 6px;
          height: 6px;
          border-radius: 50%;
          background: var(--ap-accent);
          flex-shrink: 0;
          animation: ap-status-pulse 1.5s infinite ease-in-out;
        }

        .ap-badge.ap-working .ap-badge-pulse {
          display: inline-block;
        }

        @keyframes ap-dot-bounce {
          0%, 80%, 100% {
            transform: translateY(0);
            opacity: 0.4;
          }
          40% {
            transform: translateY(-2.5px);
            opacity: 1;
          }
        }

        @keyframes ap-status-pulse {
          0%, 100% {
            transform: scale(0.85);
            opacity: 0.55;
          }
          50% {
            transform: scale(1.15);
            opacity: 1;
          }
        }

        .ap-ripple {
          position: fixed;
          top: 0;
          left: 0;
          width: 16px;
          height: 16px;
          margin-left: -8px;
          margin-top: -8px;
          border-radius: 50%;
          border: 2.5px solid var(--ap-accent);
          background: var(--ap-accent-soft);
          pointer-events: none;
          animation: ap-ripple-anim 650ms cubic-bezier(0.16, 1, 0.3, 1) forwards;
        }

        @keyframes ap-ripple-anim {
          0% {
            transform: scale(0.5);
            opacity: 0.95;
          }
          100% {
            transform: scale(3.6);
            opacity: 0;
          }
        }

        .ap-spotlight {
          position: fixed;
          top: 0;
          left: 0;
          width: 0;
          height: 0;
          border-radius: 8px;
          border: 2px solid var(--ap-accent);
          background: var(--ap-accent-soft);
          box-shadow: 0 0 0 3px var(--ap-accent-ring), 0 6px 20px rgba(0, 0, 0, 0.14);
          pointer-events: none;
          opacity: 0;
          transition:
            transform 220ms cubic-bezier(0.22, 1, 0.36, 1),
            width 220ms cubic-bezier(0.22, 1, 0.36, 1),
            height 220ms cubic-bezier(0.22, 1, 0.36, 1),
            opacity 180ms ease;
        }

        .ap-spotlight.ap-show {
          opacity: 1;
        }

        .ap-spotlight.ap-spotlight-instant {
          transition: opacity 180ms ease;
        }

        .ap-spotlight-tag {
          position: absolute;
          left: -2px;
          top: -24px;
          padding: 2px 8px;
          border-radius: 6px 6px 6px 0;
          background: var(--ap-accent);
          color: #ffffff;
          font-size: 11px;
          font-weight: 600;
          line-height: 1.4;
          white-space: nowrap;
          box-shadow: 0 2px 8px rgba(0, 0, 0, 0.22);
        }

        .ap-spotlight-tag:empty {
          display: none;
        }
      `;
    }

    function applyAccentColor() {
      if (!shadow) return;
      const root = shadow.querySelector('.ap-root');
      if (root) {
        root.style.setProperty('--ap-accent', state.color);
        root.style.setProperty('--ap-accent-soft', hexToRgba(state.color, 0.14));
        root.style.setProperty('--ap-accent-ring', hexToRgba(state.color, 0.55));
      }
      if (svgPathEl) {
        svgPathEl.setAttribute('fill', state.color);
      }
    }

    function applyEnabled() {
      if (!shadow) return;
      const root = shadow.querySelector('.ap-root');
      if (root) {
        root.classList.toggle('ap-disabled', !state.enabled);
      }
    }

    function mountDOM() {
      if (mounted) return true;
      const container = document.documentElement;
      if (!container) return false;
      if (document.getElementById(HOST_ID)) return false;

      host = document.createElement('div');
      host.id = HOST_ID;
      host.setAttribute('aria-hidden', 'true');
      shadow = host.attachShadow({ mode: 'open' });

      const styleEl = document.createElement('style');
      styleEl.textContent = buildStyles();

      const root = document.createElement('div');
      root.className = 'ap-root' + (state.enabled ? '' : ' ap-disabled');

      rippleLayerEl = document.createElement('div');
      rippleLayerEl.className = 'ap-ripples';

      spotlightEl = document.createElement('div');
      spotlightEl.className = 'ap-spotlight';
      spotlightTagEl = document.createElement('div');
      spotlightTagEl.className = 'ap-spotlight-tag';
      spotlightEl.appendChild(spotlightTagEl);

      pointerEl = document.createElement('div');
      pointerEl.className = 'ap-pointer';
      pointerEl.innerHTML = `
        <svg class="ap-cursor-svg" viewBox="0 0 28 28" fill="none" xmlns="http://www.w3.org/2000/svg">
          <path class="ap-cursor-path" d="M4.5 3.5L22.5 11.2L14.6 13.9L11.9 21.8L4.5 3.5Z"
            fill="${state.color}" stroke="#FFFFFF" stroke-width="2" stroke-linejoin="round"/>
        </svg>
        <div class="ap-badge">
          <span class="ap-badge-dots" aria-hidden="true"><span></span><span></span><span></span></span>
          <span class="ap-badge-pulse" aria-hidden="true"></span>
          <span class="ap-badge-text"></span>
        </div>
      `;

      svgPathEl = pointerEl.querySelector('.ap-cursor-path');
      badgeEl = pointerEl.querySelector('.ap-badge');
      badgeTextEl = pointerEl.querySelector('.ap-badge-text');

      root.appendChild(spotlightEl);
      root.appendChild(rippleLayerEl);
      root.appendChild(pointerEl);
      shadow.appendChild(styleEl);
      shadow.appendChild(root);

      container.appendChild(host);
      mounted = true;

      // Restore previous position and active status if available
      Promise.resolve(storage.getPosition()).then((pos) => {
        if (pos && !state.visible) {
          movePointer(pos.x, pos.y, { instant: true, save: false });
        }
      }).catch(() => {});

      if (typeof storage.getStatus === 'function') {
        Promise.resolve(storage.getStatus()).then((saved) => {
          if (!saved || !saved.text || state.persistentStatus) return;
          const age = Date.now() - (saved.savedAt || 0);
          let duration = 0;
          if (saved.duration > 0) {
            const remaining = saved.duration - age;
            if (remaining <= 0) return;
            duration = remaining;
          } else if (age >= MAX_RESTORE_STATUS_AGE_MS) {
            return;
          }

          const mode = saved.mode || 'status';
          const hasOnLoad = typeof saved.onLoad === 'string';
          if (!hasOnLoad) {
            setStatus(saved.text, mode, { duration, persist: false });
            return;
          }

          const applyOnLoad = () => {
            const nextText = saved.onLoad.trim();
            if (!nextText) {
              clearStatus();
            } else {
              // Persist transitioned status without onLoad so subsequent navigations do not repeat it
              setStatus(nextText, mode, { duration, persist: true });
            }
          };

          if (document.readyState === 'loading') {
            setStatus(saved.text, mode, { duration, persist: false });
            const restoredToken = state.persistentStatus;
            document.addEventListener('DOMContentLoaded', () => {
              if (state.persistentStatus !== restoredToken) return;
              applyOnLoad();
            }, { once: true });
          } else {
            applyOnLoad();
          }
        }).catch(() => {});
      }

      return true;
    }

    function ensureMounted() {
      if (mounted && host && host.isConnected) return true;
      if (mounted && host && !host.isConnected && document.documentElement) {
        document.documentElement.appendChild(host);
        return true;
      }
      return mountDOM();
    }

    function getLabel(key) {
      const dict = LABELS[resolveLocale(state.locale)] || LABELS.en;
      return dict[key] || LABELS.en[key] || '';
    }

    function scheduleAutoHide() {
      if (state.idleTimer) {
        clearTimeout(state.idleTimer);
        state.idleTimer = null;
      }
      if (state.autoHideMs > 0 && !state.persistentStatus && !state.spotlightTarget) {
        state.idleTimer = setTimeout(() => {
          if (!state.persistentStatus && !state.spotlightTarget && pointerEl) {
            pointerEl.classList.remove('ap-visible');
          }
        }, state.autoHideMs);
      }
    }

    function updateBadgePlacement(x, y) {
      if (!badgeEl) return;
      badgeEl.classList.toggle('ap-flip-x', x > window.innerWidth - 260);
      badgeEl.classList.toggle('ap-flip-y', y > window.innerHeight - 64);
    }

    function renderBadge(text, mode = 'action') {
      if (!badgeEl || !badgeTextEl) return;
      badgeEl.classList.remove('ap-thinking', 'ap-working');
      if (mode === 'think') {
        badgeEl.classList.add('ap-thinking');
      } else if (mode === 'status') {
        badgeEl.classList.add('ap-working');
      }
      badgeTextEl.textContent = text;
      updateBadgePlacement(state.x, state.y);
      badgeEl.classList.add('ap-show');
    }

    function showBadge(text, durationMs = 1600) {
      if (!ensureMounted() || !state.enabled || !state.showLabel || !text) return;
      renderBadge(text, 'action');
      if (state.labelTimer) clearTimeout(state.labelTimer);
      if (durationMs > 0) {
        state.labelTimer = setTimeout(() => {
          state.labelTimer = null;
          if (state.persistentStatus && state.enabled && state.showLabel) {
            renderBadge(state.persistentStatus.text, state.persistentStatus.mode);
          } else if (badgeEl) {
            badgeEl.classList.remove('ap-show', 'ap-thinking', 'ap-working');
          }
        }, durationMs);
      }
    }

    function setStatus(text, mode = 'status', opts = {}) {
      const normalized = typeof text === 'string' ? text.trim() : '';
      if (!normalized) {
        clearStatus();
        return;
      }
      if (!ensureMounted()) return;

      const duration = typeof opts.duration === 'number' ? opts.duration : state.statusTimeoutMs;
      state.persistentStatus = { text: normalized, mode };

      if (state.idleTimer) {
        clearTimeout(state.idleTimer);
        state.idleTimer = null;
      }
      if (state.labelTimer) {
        clearTimeout(state.labelTimer);
        state.labelTimer = null;
      }
      if (state.statusTimer) {
        clearTimeout(state.statusTimer);
        state.statusTimer = null;
      }

      // Ensure pointer is visible even if no mouse event occurred yet
      if (state.enabled && !state.visible) {
        const cx = Math.round(window.innerWidth * 0.5);
        const cy = Math.round(window.innerHeight * 0.45);
        movePointer(cx, cy, { instant: true, save: false });
      }

      if (state.enabled && state.showLabel) {
        renderBadge(normalized, mode);
      }

      if (opts.persist !== false && typeof storage.saveStatus === 'function') {
        try {
          const payload = { text: normalized, mode, duration, savedAt: Date.now() };
          if (typeof opts.onLoad === 'string') {
            payload.onLoad = opts.onLoad;
          }
          storage.saveStatus(payload);
        } catch (_) {}
      }

      if (duration > 0) {
        state.statusTimer = setTimeout(() => {
          clearStatus();
        }, duration);
      }
    }

    function clearStatus() {
      state.persistentStatus = null;
      if (state.statusTimer) {
        clearTimeout(state.statusTimer);
        state.statusTimer = null;
      }
      if (!state.labelTimer && badgeEl) {
        badgeEl.classList.remove('ap-show', 'ap-thinking', 'ap-working');
      }
      if (typeof storage.saveStatus === 'function') {
        try {
          storage.saveStatus(null);
        } catch (_) {}
      }
      scheduleAutoHide();
    }

    function spawnRipple(x, y) {
      if (!ensureMounted() || !state.enabled || !state.showRipple) return;
      const ripple = document.createElement('div');
      ripple.className = 'ap-ripple';
      ripple.style.left = `${x}px`;
      ripple.style.top = `${y}px`;
      rippleLayerEl.appendChild(ripple);
      setTimeout(() => ripple.remove(), 700);
    }

    function movePointer(x, y, opts = {}) {
      if (!ensureMounted() || !state.enabled) return;
      if (typeof x !== 'number' || typeof y !== 'number' || Number.isNaN(x) || Number.isNaN(y)) return;

      const now = performance.now();
      const dx = x - state.x;
      const dy = y - state.y;
      const dist = Math.hypot(dx, dy);
      const dt = now - state.lastMoveTs;

      state.x = x;
      state.y = y;
      state.visible = true;
      state.lastMoveTs = now;

      pointerEl.classList.remove('ap-fast', 'ap-instant');
      if (opts.instant) {
        pointerEl.classList.add('ap-instant');
      } else if (!opts.smooth && dt < 45 && dist < 80) {
        // Continuous manual mouse movement -> snappy tracking
        pointerEl.classList.add('ap-fast');
      }

      pointerEl.style.transform = `translate3d(${Math.round(x)}px, ${Math.round(y)}px, 0)`;
      pointerEl.classList.add('ap-visible');
      updateBadgePlacement(x, y);

      if (opts.label) {
        showBadge(opts.label, opts.labelDuration ?? 1800);
      }

      if (opts.save !== false && now - state.lastSaveTs > 150) {
        state.lastSaveTs = now;
        try {
          storage.savePosition({ x: Math.round(x), y: Math.round(y) });
        } catch (_) {}
      }

      scheduleAutoHide();
    }

    function updateSpotlightRect(el) {
      if (!el || !spotlightEl || !el.isConnected) return false;
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 && rect.height === 0) return false;

      const pad = 4;
      const x = Math.max(0, rect.left - pad);
      const y = Math.max(0, rect.top - pad);
      const w = Math.min(window.innerWidth - x, rect.width + pad * 2);
      const h = Math.min(window.innerHeight - y, rect.height + pad * 2);

      spotlightEl.style.transform = `translate3d(${Math.round(x)}px, ${Math.round(y)}px, 0)`;
      spotlightEl.style.width = `${Math.round(w)}px`;
      spotlightEl.style.height = `${Math.round(h)}px`;
      return rect;
    }

    function isElementOffscreen(rect) {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const margin = 24;
      if (rect.bottom <= margin || rect.top >= vh - margin || rect.right <= margin || rect.left >= vw - margin) {
        return true;
      }
      if (rect.top < 0) return true;
      if (rect.height <= vh - margin * 2 && rect.bottom > vh) return true;
      return false;
    }

    function getSpotlightPointerCoords(rect) {
      const cx = Math.min(window.innerWidth - 16, Math.max(16, rect.left + rect.width * 0.5));
      const cy = Math.min(window.innerHeight - 16, Math.max(16, rect.top + Math.min(rect.height * 0.5, 40)));
      return { cx, cy };
    }

    function setSpotlightInstant(instant, autoReleaseMs = 0) {
      if (state.spotlightInstantTimer) {
        clearTimeout(state.spotlightInstantTimer);
        state.spotlightInstantTimer = null;
      }
      if (!spotlightEl) return;
      if (instant) {
        spotlightEl.classList.add('ap-spotlight-instant');
        if (autoReleaseMs > 0) {
          state.spotlightInstantTimer = setTimeout(() => {
            state.spotlightInstantTimer = null;
            if (spotlightEl && state.scrollRafId === null) {
              spotlightEl.classList.remove('ap-spotlight-instant');
            }
          }, autoReleaseMs);
        }
      } else {
        spotlightEl.classList.remove('ap-spotlight-instant');
      }
    }

    function cancelSmoothScroll() {
      if (state.scrollRafId !== null) {
        cancelAnimationFrame(state.scrollRafId);
        state.scrollRafId = null;
      }
      setSpotlightInstant(false);
    }

    function findScrollContainer(el) {
      let cur = el.parentElement;
      while (cur && cur !== document.body && cur !== document.documentElement) {
        const style = window.getComputedStyle(cur);
        const oy = style.overflowY;
        if ((oy === 'auto' || oy === 'scroll' || oy === 'overlay') && cur.scrollHeight > cur.clientHeight + 2) {
          return cur;
        }
        cur = cur.parentElement;
      }
      return null;
    }

    function smoothScrollToElement(el, duration = 160) {
      cancelSmoothScroll();
      const container = findScrollContainer(el);
      const rect = el.getBoundingClientRect();

      let startTop;
      let targetTop;
      let maxTop;
      const TOP_MARGIN = 48;

      if (container) {
        const cRect = container.getBoundingClientRect();
        startTop = container.scrollTop;
        maxTop = Math.max(0, container.scrollHeight - container.clientHeight);
        const offset = rect.height > container.clientHeight - TOP_MARGIN
          ? TOP_MARGIN
          : (container.clientHeight - rect.height) / 2;
        targetTop = startTop + (rect.top - cRect.top) - offset;
      } else {
        startTop = window.scrollY || document.documentElement.scrollTop || 0;
        const docHeight = Math.max(document.documentElement.scrollHeight, document.body?.scrollHeight || 0);
        maxTop = Math.max(0, docHeight - window.innerHeight);
        const offset = rect.height > window.innerHeight - TOP_MARGIN
          ? TOP_MARGIN
          : (window.innerHeight - rect.height) / 2;
        targetTop = startTop + rect.top - offset;
      }

      targetTop = Math.max(0, Math.min(maxTop, targetTop));
      const delta = targetTop - startTop;
      if (Math.abs(delta) < 2) return;

      const applyTop = (top) => {
        if (container) {
          container.scrollTop = top;
        } else {
          window.scrollTo({ top, behavior: 'instant' });
        }
      };

      const ms = typeof duration === 'number' && duration >= 0 ? duration : 160;
      if (ms === 0) {
        applyTop(targetTop);
        return;
      }

      setSpotlightInstant(true);
      const startTs = performance.now();
      const step = (now) => {
        const t = Math.min(1, (now - startTs) / ms);
        const eased = 1 - Math.pow(1 - t, 3); // easeOutCubic
        applyTop(startTop + delta * eased);

        if (state.spotlightTarget === el) {
          const r = updateSpotlightRect(el);
          if (r && state.spotlightFollowPointer) {
            const { cx, cy } = getSpotlightPointerCoords(r);
            movePointer(cx, cy, { smooth: false });
          }
        }

        if (t < 1) {
          state.scrollRafId = requestAnimationFrame(step);
        } else {
          state.scrollRafId = null;
          setSpotlightInstant(false);
        }
      };
      state.scrollRafId = requestAnimationFrame(step);
    }

    function highlightElement(target, label = '', opts = {}) {
      if (!ensureMounted() || !state.enabled) return false;
      const el = resolveElement(target);
      if (!el) return false;

      const initialRect = el.getBoundingClientRect();
      if (initialRect.width === 0 && initialRect.height === 0) return false;

      const scrollMode = opts.scroll === undefined ? 'auto' : opts.scroll;
      const shouldScroll = scrollMode === true || (scrollMode === 'auto' && isElementOffscreen(initialRect));

      state.spotlightTarget = el;
      state.spotlightFollowPointer = opts.movePointer !== false;
      spotlightTagEl.textContent = label || '';
      spotlightEl.classList.add('ap-show');

      if (shouldScroll) {
        smoothScrollToElement(el, opts.scrollDuration ?? 160);
      }

      const rect = updateSpotlightRect(el);
      if (!rect) return false;

      if (state.spotlightFollowPointer) {
        const { cx, cy } = getSpotlightPointerCoords(rect);
        movePointer(cx, cy, { smooth: true, label: label || undefined, labelDuration: opts.duration ?? 2500 });
      }

      if (state.spotlightTimer) clearTimeout(state.spotlightTimer);
      const duration = opts.duration ?? 3200;
      if (duration > 0) {
        state.spotlightTimer = setTimeout(() => {
          clearSpotlight();
        }, duration);
      }
      return true;
    }

    function clearSpotlight() {
      cancelSmoothScroll();
      state.spotlightTarget = null;
      state.spotlightFollowPointer = false;
      if (state.spotlightTimer) {
        clearTimeout(state.spotlightTimer);
        state.spotlightTimer = null;
      }
      if (spotlightEl) {
        spotlightEl.classList.remove('ap-show');
      }
      scheduleAutoHide();
    }

    function setOptions(next = {}) {
      if (typeof next.enabled === 'boolean') {
        state.enabled = next.enabled;
        applyEnabled();
      }
      if (typeof next.color === 'string' && next.color) {
        state.color = next.color;
        applyAccentColor();
      }
      if (typeof next.showRipple === 'boolean') {
        state.showRipple = next.showRipple;
      }
      if (typeof next.showFocus === 'boolean') {
        state.showFocus = next.showFocus;
      }
      if (typeof next.showLabel === 'boolean') {
        state.showLabel = next.showLabel;
        if (!state.showLabel && badgeEl) {
          badgeEl.classList.remove('ap-show', 'ap-thinking', 'ap-working');
        } else if (state.showLabel && state.enabled && state.persistentStatus && !state.labelTimer) {
          renderBadge(state.persistentStatus.text, state.persistentStatus.mode);
        }
      }
      if (typeof next.locale === 'string' && next.locale) {
        state.locale = next.locale;
      }
      if (typeof next.autoHideMs === 'number') {
        state.autoHideMs = next.autoHideMs;
        if (state.autoHideMs === 0 && state.visible && state.enabled && pointerEl) {
          pointerEl.classList.add('ap-visible');
        }
        scheduleAutoHide();
      }
      if (typeof next.statusTimeoutMs === 'number') {
        state.statusTimeoutMs = next.statusTimeoutMs;
      }
    }

    // --- Event Listeners (capture phase so page handlers cannot block them) ---
    window.addEventListener('mousemove', (e) => {
      state.spotlightFollowPointer = false;
      movePointer(e.clientX, e.clientY);
    }, true);

    window.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'mouse' || !e.pointerType) {
        state.spotlightFollowPointer = false;
        movePointer(e.clientX, e.clientY);
      }
    }, true);

    window.addEventListener('mousedown', (e) => {
      state.spotlightFollowPointer = false;
      state.pressed = true;
      movePointer(e.clientX, e.clientY, { smooth: true });
      if (pointerEl) pointerEl.classList.add('ap-pressed');
      spawnRipple(e.clientX, e.clientY);
      if (e.button === 2) {
        showBadge(getLabel('rightClick'), 900);
      } else {
        showBadge(getLabel('click'), 900);
      }
    }, true);

    window.addEventListener('mouseup', () => {
      state.pressed = false;
      if (pointerEl) pointerEl.classList.remove('ap-pressed');
    }, true);

    window.addEventListener('focusin', (e) => {
      if (!state.showFocus || !state.enabled) return;
      const el = e.target;
      if (!isEditableElement(el)) return;
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 && rect.height === 0) return;
      const tx = Math.min(window.innerWidth - 20, rect.left + Math.min(rect.width - 12, 24));
      const ty = Math.min(window.innerHeight - 20, rect.top + rect.height / 2);
      movePointer(tx, ty, { smooth: true, label: getLabel('typing'), labelDuration: 1500 });
    }, true);

    window.addEventListener('wheel', cancelSmoothScroll, { passive: true, capture: true });
    window.addEventListener('touchstart', cancelSmoothScroll, { passive: true, capture: true });

    window.addEventListener('scroll', () => {
      if (state.spotlightTarget) {
        setSpotlightInstant(true, state.scrollRafId === null ? 120 : 0);
        const rect = updateSpotlightRect(state.spotlightTarget);
        if (rect && state.spotlightFollowPointer) {
          const { cx, cy } = getSpotlightPointerCoords(rect);
          movePointer(cx, cy, { smooth: false });
        }
      }
    }, true);

    // CustomEvent bridge for cross-world (MAIN <-> ISOLATED) communication
    window.addEventListener(EVENT_NAME, (e) => {
      const detail = e?.detail;
      if (!detail || typeof detail !== 'object') return;
      switch (detail.action) {
        case 'moveTo':
          movePointer(detail.x, detail.y, { smooth: true, label: detail.label });
          break;
        case 'click':
          movePointer(detail.x, detail.y, { smooth: true, label: detail.label || getLabel('click') });
          spawnRipple(detail.x, detail.y);
          break;
        case 'read':
          highlightElement(detail.selector, detail.label || getLabel('reading'), {
            duration: detail.duration ?? 3200,
            scroll: detail.scroll,
            scrollDuration: detail.scrollDuration,
            movePointer: detail.movePointer !== false,
          });
          break;
        case 'highlight':
          highlightElement(detail.selector, detail.label || '', {
            duration: detail.duration ?? 3200,
            scroll: detail.scroll,
            scrollDuration: detail.scrollDuration,
            movePointer: detail.movePointer !== false,
          });
          break;
        case 'clear':
          clearSpotlight();
          break;
        case 'think':
          setStatus(detail.text, 'think', {
            duration: typeof detail.duration === 'number' ? detail.duration : undefined,
            persist: detail.persist !== false,
            onLoad: typeof detail.onLoad === 'string' ? detail.onLoad : undefined,
          });
          break;
        case 'status':
          setStatus(detail.text, 'status', {
            duration: typeof detail.duration === 'number' ? detail.duration : undefined,
            persist: detail.persist !== false,
            onLoad: typeof detail.onLoad === 'string' ? detail.onLoad : undefined,
          });
          break;
        case 'clearStatus':
          clearStatus();
          break;
        case 'config':
          setOptions(detail.options || {});
          break;
        default:
          break;
      }
    });

    // Mount as soon as documentElement is available
    if (document.documentElement) {
      mountDOM();
    } else {
      const observer = new MutationObserver(() => {
        if (document.documentElement) {
          observer.disconnect();
          mountDOM();
        }
      });
      observer.observe(document, { childList: true });
    }

    document.addEventListener('DOMContentLoaded', () => {
      ensureMounted();
    }, { once: true });

    const api = {
      moveTo(x, y, label) {
        movePointer(x, y, { smooth: true, label });
      },
      click(x, y, label) {
        movePointer(x, y, { smooth: true, label: label || getLabel('click') });
        spawnRipple(x, y);
      },
      read(target, label, opts = {}) {
        return highlightElement(target, label || getLabel('reading'), opts);
      },
      highlight(target, label = '', opts = {}) {
        return highlightElement(target, label, opts);
      },
      clear() {
        clearSpotlight();
      },
      think(text, opts = {}) {
        setStatus(text, 'think', opts);
      },
      status(text, opts = {}) {
        setStatus(text, 'status', opts);
      },
      clearStatus() {
        clearStatus();
      },
      setOptions,
      setEnabled(enabled) {
        setOptions({ enabled: Boolean(enabled) });
      },
      setColor(color) {
        setOptions({ color });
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
        value: source,
        enumerable: true,
        writable: false,
        configurable: false,
      },
    });

    return api;
  }

  globalScope.__createAgentPointer = createAgentPointer;
})(typeof window !== 'undefined' ? window : globalThis);
