// Stores a merge job locally for the dedicated merge tab.
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg?.type !== 'PSM_START_MERGE') return;
  const jobId = `psm_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  chrome.storage.session.set({ [jobId]: msg.job })
    .then(() => chrome.tabs.create({ url: chrome.runtime.getURL(`merge.html#${jobId}`) }))
    .then(() => sendResponse({ ok: true }))
    .catch(error => sendResponse({ ok: false, error: String(error?.message || error) }));
  return true;
});
