import { buildDynamicRules, syncDynamicRules } from './src/rules.js';
import { getState, initializeStorage } from './src/storage.js';

async function syncFromStorage() {
  const state = await getState();
  return syncDynamicRules(state.rules);
}

async function bootstrap() {
  await initializeStorage();
  await syncFromStorage();
}

chrome.runtime.onInstalled.addListener(() => {
  bootstrap().catch((error) => console.error('bootstrap failed', error));
});

chrome.runtime.onStartup.addListener(() => {
  bootstrap().catch((error) => console.error('startup sync failed', error));
});

chrome.storage.onChanged.addListener((changes, areaName) => {
  if (areaName !== 'local' || !changes.rules) {
    return;
  }

  syncFromStorage().catch((error) => console.error('storage sync failed', error));
});

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type !== 'sync-rules') {
    return;
  }

  syncFromStorage()
    .then((rules) => sendResponse({ ok: true, count: rules.length }))
    .catch((error) => sendResponse({ ok: false, message: error.message }));

  return true;
});

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type !== 'preview-dynamic-rules') {
    return;
  }

  getState()
    .then((state) => sendResponse({ ok: true, rules: buildDynamicRules(state.rules) }))
    .catch((error) => sendResponse({ ok: false, message: error.message }));

  return true;
});
