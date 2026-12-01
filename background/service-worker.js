importScripts('/shared/key-codes.js', '/shared/presets.js');

const { STORAGE_KEY, getDefaultConfig, normalizeHostname, resolveSiteState } = self.PadPlayPresets;

async function ensureInitialized() {
  try {
    const stored = await chrome.storage.local.get(STORAGE_KEY);
    if (!stored[STORAGE_KEY]) {
      await chrome.storage.local.set({ [STORAGE_KEY]: getDefaultConfig() });
    }
  } catch (err) {
    console.error('PadPlay init storage error:', err);
  }
}

async function updateBadgeForTab(tab) {
  if (!tab || typeof tab.id !== 'number') return;
  try {
    const url = tab.url || '';
    if (!url.startsWith('http://') && !url.startsWith('https://')) {
      await chrome.action.setBadgeText({ tabId: tab.id, text: '' });
      return;
    }

    const stored = await chrome.storage.local.get(STORAGE_KEY);
    const config = stored[STORAGE_KEY] || getDefaultConfig();
    const host = normalizeHostname(url);
    const state = resolveSiteState(config, host);

    await chrome.action.setBadgeText({
      tabId: tab.id,
      text: state.enabled ? 'ON' : 'OFF'
    });
    await chrome.action.setBadgeBackgroundColor({
      tabId: tab.id,
      color: state.enabled ? '#10B981' : '#6B7280'
    });
  } catch (err) {
    console.error('PadPlay updateBadgeForTab error:', err);
  }
}

async function updateActiveTabBadge() {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (tab) {
      await updateBadgeForTab(tab);
    }
  } catch (err) {
    console.error('PadPlay updateActiveTabBadge error:', err);
  }
}

chrome.runtime.onInstalled.addListener(async () => {
  await ensureInitialized();
  await updateActiveTabBadge();
});

chrome.runtime.onStartup.addListener(async () => {
  await ensureInitialized();
  await updateActiveTabBadge();
});

chrome.tabs.onActivated.addListener(async ({ tabId }) => {
  try {
    const tab = await chrome.tabs.get(tabId);
    await updateBadgeForTab(tab);
  } catch (err) {
    console.error('PadPlay tabs.onActivated error:', err);
  }
});

chrome.tabs.onUpdated.addListener(async (tabId, changeInfo, tab) => {
  if (changeInfo.status === 'complete' || changeInfo.url) {
    await updateBadgeForTab(tab);
  }
});

chrome.storage.onChanged.addListener(async (changes, areaName) => {
  if (areaName === 'local' && changes[STORAGE_KEY]) {
    await updateActiveTabBadge();
  }
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  (async () => {
    try {
      if (message?.type === 'GET_TAB_SITE_HOST') {
        const tabUrl = sender?.tab?.url || '';
        const host = normalizeHostname(tabUrl);
        sendResponse({ hostname: host });
        return;
      }

      if (message?.type === 'OPEN_OPTIONS') {
        await chrome.runtime.openOptionsPage();
        sendResponse({ ok: true });
        return;
      }

      if (message?.type === 'REFRESH_BADGE') {
        await updateActiveTabBadge();
        sendResponse({ ok: true });
        return;
      }

      sendResponse({ error: 'Unknown message type' });
    } catch (err) {
      console.error('PadPlay message handler error:', err);
      sendResponse({ error: err.message });
    }
  })();
  return true;
});
