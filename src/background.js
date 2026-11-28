// Stores a merge job locally for the dedicated merge tab.
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg?.type === 'PSM_START_MERGE') {
    const jobId = `psm_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    chrome.storage.session.set({
      [jobId]: { job: msg.job, sourceTabId: sender.tab?.id }
    })
      .then(() => chrome.tabs.create({ url: chrome.runtime.getURL(`merge.html#${jobId}`) }))
      .then(() => sendResponse({ ok: true }))
      .catch(error => sendResponse({ ok: false, error: String(error?.message || error) }));
    return true;
  }

  if (msg?.type === 'PSM_PROGRESS' && typeof msg.jobId === 'string') {
    chrome.storage.session.get(msg.jobId).then(async stored => {
      const sourceTabId = stored[msg.jobId]?.sourceTabId;
      if (Number.isInteger(sourceTabId)) {
        await chrome.tabs.sendMessage(sourceTabId, {
          type: 'PSM_PROGRESS', status: msg.status, progress: msg.progress
        });
      }
      sendResponse({ ok: true });
    }).catch(error => sendResponse({ ok: false, error: String(error?.message || error) }));
    return true;
  }
});
