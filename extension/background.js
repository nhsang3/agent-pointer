'use strict';

const LEGACY_SESSION_KEYS = ['agentPointerLastPos', 'agentPointerStatus'];

function tabPosKey(tabId) {
  return `ap:tab:${tabId}:pos`;
}

function tabStatusKey(tabId) {
  return `ap:tab:${tabId}:status`;
}

// Allow content scripts to access chrome.storage.session so pointer coordinates
// and status persist smoothly across cross-origin navigations within the same tab.
function enableSessionStorageForContentScripts() {
  if (chrome?.storage?.session?.setAccessLevel) {
    chrome.storage.session.setAccessLevel({
      accessLevel: 'TRUSTED_AND_UNTRUSTED_CONTEXTS',
    }).catch(() => {});
  }
}

function cleanupLegacySessionKeys() {
  if (chrome?.storage?.session?.remove) {
    chrome.storage.session.remove(LEGACY_SESSION_KEYS).catch(() => {});
  }
}

function initSessionStorage() {
  enableSessionStorageForContentScripts();
  cleanupLegacySessionKeys();
}

chrome.runtime.onInstalled.addListener(initSessionStorage);
chrome.runtime.onStartup.addListener(initSessionStorage);
enableSessionStorageForContentScripts();

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message?.type === 'agent-pointer:getTabId') {
    const tabId = typeof sender?.tab?.id === 'number' ? sender.tab.id : null;
    sendResponse({ tabId });
  }
});

if (chrome?.tabs?.onRemoved) {
  chrome.tabs.onRemoved.addListener((tabId) => {
    if (typeof tabId !== 'number') return;
    if (chrome?.storage?.session?.remove) {
      chrome.storage.session.remove([tabPosKey(tabId), tabStatusKey(tabId)]).catch(() => {});
    }
  });
}
