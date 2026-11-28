(() => {
  if (window.__pesuSlidesMergerLoaded) return;
  window.__pesuSlidesMergerLoaded = true;

  const STORAGE_KEY = 'pesu_discovered_slides';
  const clean = (s) => (s || '').replace(/\s+/g, ' ').trim();
  const isPdf = (url, text) => /\.pdf(?:$|[?#])/i.test(url) || (/slide|lecture|notes|material|unit|module/i.test(text) && /\.(pdf|ashx|aspx)(?:$|[?#])/i.test(url));
  const inferSubject = () => {
    const crumbs = [...document.querySelectorAll('h1,h2,[class*=breadcrumb] a,[class*=course]')]
      .map(e => clean(e.textContent)).filter(Boolean);
    return crumbs.find(s => s.length > 2 && s.length < 90) || clean(document.title) || 'Uncategorised';
  };
  const scan = async () => {
    const found = [];
    for (const a of document.querySelectorAll('a[href]')) {
      const href = new URL(a.getAttribute('href'), location.href).href;
      const text = clean(a.innerText || a.textContent || a.getAttribute('title'));
      if (!isPdf(href, text)) continue;
      if (!/^https:\/\/(www\.)?pesuacademy\.com\//i.test(href)) continue;
      found.push({
        id: btoa(unescape(encodeURIComponent(href))).replace(/=+$/,''),
        url: href,
        title: text || decodeURIComponent(href.split('/').pop().split('?')[0]) || 'Lecture PDF',
        subject: inferSubject(),
        page: location.href,
        discoveredAt: Date.now()
      });
    }
    if (!found.length) return;
    const current = await chrome.storage.local.get(STORAGE_KEY);
    const map = new Map((current[STORAGE_KEY] || []).map(x => [x.url, x]));
    for (const item of found) map.set(item.url, { ...map.get(item.url), ...item });
    await chrome.storage.local.set({ [STORAGE_KEY]: [...map.values()].slice(-1000) });
    chrome.runtime.sendMessage({ type: 'SLIDES_UPDATED', count: found.length }).catch(() => {});
  };

  scan();
  const observer = new MutationObserver(() => {
    clearTimeout(window.__pesuScanTimer);
    window.__pesuScanTimer = setTimeout(scan, 700);
  });
  observer.observe(document.documentElement, { childList: true, subtree: true });
  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (message?.type === 'SCAN_NOW') {
      scan().then(() => sendResponse({ ok: true })).catch(e => sendResponse({ ok: false, error: e.message }));
      return true;
    }
  });
})();
