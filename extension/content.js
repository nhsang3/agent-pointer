(function () {
  'use strict';

  if (typeof window.__createAgentPointer !== 'function') return;

  const POS_KEY = 'agentPointerLastPos';
  const STATUS_KEY = 'agentPointerStatus';
  const SETTINGS_KEYS = ['enabled', 'color', 'showRipple', 'showFocus', 'showLabel', 'locale', 'autoHideMs', 'statusTimeoutMs'];

  const extensionStorage = {
    async getPosition() {
      try {
        if (chrome?.storage?.session) {
          const data = await chrome.storage.session.get(POS_KEY);
          const pos = data?.[POS_KEY];
          if (typeof pos?.x === 'number' && typeof pos?.y === 'number') return pos;
        }
      } catch (_) {}
      try {
        const raw = sessionStorage.getItem('__agent_pointer_pos__');
        if (raw) return JSON.parse(raw);
      } catch (_) {}
      return null;
    },
    savePosition(pos) {
      try {
        if (chrome?.storage?.session) {
          chrome.storage.session.set({ [POS_KEY]: pos }).catch(() => {});
        }
      } catch (_) {}
      try {
        sessionStorage.setItem('__agent_pointer_pos__', JSON.stringify(pos));
      } catch (_) {}
    },
    async getStatus() {
      try {
        if (chrome?.storage?.session) {
          const data = await chrome.storage.session.get(STATUS_KEY);
          const status = data?.[STATUS_KEY];
          if (status && typeof status.text === 'string') return status;
        }
      } catch (_) {}
      try {
        const raw = sessionStorage.getItem('__agent_pointer_status__');
        if (raw) return JSON.parse(raw);
      } catch (_) {}
      return null;
    },
    saveStatus(status) {
      try {
        if (chrome?.storage?.session) {
          if (!status) {
            chrome.storage.session.remove(STATUS_KEY).catch(() => {});
          } else {
            chrome.storage.session.set({ [STATUS_KEY]: status }).catch(() => {});
          }
        }
      } catch (_) {}
      try {
        if (!status) {
          sessionStorage.removeItem('__agent_pointer_status__');
        } else {
          sessionStorage.setItem('__agent_pointer_status__', JSON.stringify(status));
        }
      } catch (_) {}
    },
  };

  const api = window.__createAgentPointer({ source: 'extension' }, extensionStorage);
  if (!api) return;

  // Load saved user settings
  if (chrome?.storage?.local) {
    chrome.storage.local.get(SETTINGS_KEYS).then((saved) => {
      if (saved && Object.keys(saved).length > 0) {
        api.setOptions(saved);
      }
    }).catch(() => {});

    // Live-sync settings changed from popup across all tabs
    chrome.storage.onChanged.addListener((changes, areaName) => {
      if (areaName !== 'local') return;
      const patch = {};
      for (const key of SETTINGS_KEYS) {
        if (changes[key]) {
          patch[key] = changes[key].newValue;
        }
      }
      if (Object.keys(patch).length > 0) {
        api.setOptions(patch);
      }
    });
  }
})();
