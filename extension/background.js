'use strict';

// Allow content scripts to access chrome.storage.session so pointer coordinates
// persist smoothly across cross-origin page navigations.
function enableSessionStorageForContentScripts() {
  if (chrome?.storage?.session?.setAccessLevel) {
    chrome.storage.session.setAccessLevel({
      accessLevel: 'TRUSTED_AND_UNTRUSTED_CONTEXTS',
    }).catch(() => {});
  }
}

chrome.runtime.onInstalled.addListener(enableSessionStorageForContentScripts);
chrome.runtime.onStartup.addListener(enableSessionStorageForContentScripts);
enableSessionStorageForContentScripts();
