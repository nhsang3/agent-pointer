(function () {
  'use strict';

  if (typeof window.__createAgentPointer !== 'function') return;

  const SESSION_POS_KEY = '__agent_pointer_pos__';
  const SESSION_STATUS_KEY = '__agent_pointer_status__';
  const SETTINGS_KEYS = ['enabled', 'color', 'showRipple', 'showFocus', 'showLabel', 'locale', 'autoHideMs', 'statusTimeoutMs'];

  function tabPosKey(tabId) {
    return `ap:tab:${tabId}:pos`;
  }

  function tabStatusKey(tabId) {
    return `ap:tab:${tabId}:status`;
  }

  const tabIdPromise = new Promise((resolve) => {
    try {
      if (!chrome?.runtime?.sendMessage) {
        resolve(null);
        return;
      }
      chrome.runtime.sendMessage({ type: 'agent-pointer:getTabId' }, (res) => {
        if (chrome.runtime.lastError) {
          resolve(null);
          return;
        }
        resolve(typeof res?.tabId === 'number' ? res.tabId : null);
      });
    } catch (_) {
      resolve(null);
    }
  });

  function readWindowSession(key) {
    try {
      const raw = window.sessionStorage.getItem(key);
      if (raw) return JSON.parse(raw);
    } catch (_) {}
    return null;
  }

  function writeWindowSession(key, value) {
    try {
      if (!value) {
        window.sessionStorage.removeItem(key);
      } else {
        window.sessionStorage.setItem(key, JSON.stringify(value));
      }
    } catch (_) {}
  }

  const extensionStorage = {
    async getPosition() {
      const tabId = await tabIdPromise;
      if (tabId !== null && chrome?.storage?.session) {
        try {
          const key = tabPosKey(tabId);
          const data = await chrome.storage.session.get(key);
          const pos = data?.[key];
          if (typeof pos?.x === 'number' && typeof pos?.y === 'number') return pos;
          return null;
        } catch (_) {}
      }
      const fallback = readWindowSession(SESSION_POS_KEY);
      if (typeof fallback?.x === 'number' && typeof fallback?.y === 'number') return fallback;
      return null;
    },
    savePosition(pos) {
      tabIdPromise.then((tabId) => {
        if (tabId !== null && chrome?.storage?.session) {
          const key = tabPosKey(tabId);
          chrome.storage.session.set({ [key]: pos }).catch(() => {
            writeWindowSession(SESSION_POS_KEY, pos);
          });
          return;
        }
        writeWindowSession(SESSION_POS_KEY, pos);
      }).catch(() => {
        writeWindowSession(SESSION_POS_KEY, pos);
      });
    },
    async getStatus() {
      const tabId = await tabIdPromise;
      if (tabId !== null && chrome?.storage?.session) {
        try {
          const key = tabStatusKey(tabId);
          const data = await chrome.storage.session.get(key);
          const status = data?.[key];
          if (status && typeof status.text === 'string') return status;
          return null;
        } catch (_) {}
      }
      const fallback = readWindowSession(SESSION_STATUS_KEY);
      if (fallback && typeof fallback.text === 'string') return fallback;
      return null;
    },
    saveStatus(status) {
      tabIdPromise.then((tabId) => {
        if (tabId !== null && chrome?.storage?.session) {
          const key = tabStatusKey(tabId);
          const op = status
            ? chrome.storage.session.set({ [key]: status })
            : chrome.storage.session.remove(key);
          op.catch(() => {
            writeWindowSession(SESSION_STATUS_KEY, status);
          });
          return;
        }
        writeWindowSession(SESSION_STATUS_KEY, status);
      }).catch(() => {
        writeWindowSession(SESSION_STATUS_KEY, status);
      });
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
