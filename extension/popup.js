'use strict';

const DEFAULTS = {
  enabled: true,
  color: '#6366f1',
  showRipple: true,
  showFocus: true,
  showLabel: true,
};

const enabledEl = document.getElementById('enabled');
const showRippleEl = document.getElementById('showRipple');
const showFocusEl = document.getElementById('showFocus');
const showLabelEl = document.getElementById('showLabel');
const headerDotEl = document.getElementById('headerDot');
const swatchEls = Array.from(document.querySelectorAll('.swatch'));

function updateActiveSwatch(color) {
  headerDotEl.style.background = color;
  for (const btn of swatchEls) {
    btn.classList.toggle('active', btn.dataset.color === color);
  }
}

async function init() {
  const saved = await chrome.storage.local.get(Object.keys(DEFAULTS));
  const settings = { ...DEFAULTS, ...saved };

  enabledEl.checked = settings.enabled;
  showRippleEl.checked = settings.showRipple;
  showFocusEl.checked = settings.showFocus;
  showLabelEl.checked = settings.showLabel;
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

  for (const btn of swatchEls) {
    btn.addEventListener('click', () => {
      const color = btn.dataset.color;
      updateActiveSwatch(color);
      chrome.storage.local.set({ color });
    });
  }
}

init();
