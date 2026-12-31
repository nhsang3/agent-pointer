'use strict';

const AUTO_HIDE_DEFAULT_MS = 5000;

const DEFAULTS = {
  enabled: true,
  color: '#6366f1',
  showRipple: true,
  showFocus: true,
  showLabel: true,
  autoHideMs: AUTO_HIDE_DEFAULT_MS,
};

const MESSAGES = {
  en: {
    pointerColor: 'Pointer Color',
    showRipple: 'Click ripple effect',
    showFocus: 'Input focus tracking',
    showLabel: 'Status label',
    autoHide: 'Auto-hide when idle',
  },
  ko: {
    pointerColor: '포인터 색상',
    showRipple: '클릭 파동 효과 (Ripple)',
    showFocus: '입력 포커스 추적',
    showLabel: '상태 라벨 표시',
    autoHide: '유휴 시 자동 숨김',
  },
};

function applyI18n() {
  const locale = (navigator.language || '').toLowerCase().startsWith('ko') ? 'ko' : 'en';
  document.documentElement.lang = locale;
  const dict = MESSAGES[locale] || MESSAGES.en;
  for (const el of document.querySelectorAll('[data-i18n]')) {
    const key = el.getAttribute('data-i18n');
    if (key && dict[key]) {
      el.textContent = dict[key];
    }
  }
}

const enabledEl = document.getElementById('enabled');
const showRippleEl = document.getElementById('showRipple');
const showFocusEl = document.getElementById('showFocus');
const showLabelEl = document.getElementById('showLabel');
const autoHideEl = document.getElementById('autoHide');
const headerDotEl = document.getElementById('headerDot');
const swatchEls = Array.from(document.querySelectorAll('.swatch'));

function updateActiveSwatch(color) {
  headerDotEl.style.background = color;
  for (const btn of swatchEls) {
    btn.classList.toggle('active', btn.dataset.color === color);
  }
}

async function init() {
  applyI18n();

  const saved = await chrome.storage.local.get(Object.keys(DEFAULTS));
  const settings = { ...DEFAULTS, ...saved };

  enabledEl.checked = settings.enabled;
  showRippleEl.checked = settings.showRipple;
  showFocusEl.checked = settings.showFocus;
  showLabelEl.checked = settings.showLabel;
  autoHideEl.checked = settings.autoHideMs > 0;
  updateActiveSwatch(settings.color);

  enabledEl.addEventListener('change', () => {
    chrome.storage.local.set({ enabled: enabledEl.checked });
  });
  showRippleEl.addEventListener('change', () => {
    chrome.storage.local.set({ showRipple: showRippleEl.checked });
  });
  showFocusEl.addEventListener('change', () => {
    chrome.storage.local.set({ showFocus: showFocusEl.checked });
  });
  showLabelEl.addEventListener('change', () => {
    chrome.storage.local.set({ showLabel: showLabelEl.checked });
  });
  autoHideEl.addEventListener('change', () => {
    chrome.storage.local.set({ autoHideMs: autoHideEl.checked ? AUTO_HIDE_DEFAULT_MS : 0 });
  });

  for (const btn of swatchEls) {
    btn.addEventListener('click', () => {
      const color = btn.dataset.color;
      updateActiveSwatch(color);
      chrome.storage.local.set({ color });
    });
  }
}

init();
