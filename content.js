(() => {
  if (window.__pesuSlidesMergerLoaded) return;
  window.__pesuSlidesMergerLoaded = true;

  const clean = value => String(value || '').replace(/\s+/g, ' ').trim();

  function readContext() {
    const text = clean(document.body?.innerText || '');
    const courseMatch = text.match(/\b(UE\w{5,})\s*:\s*([^\n]{3,100})/i);
    const subject = courseMatch ? clean(courseMatch[2]) : clean(document.title) || 'PESU Course';
    const crumbs = [...document.querySelectorAll('a, li, [class*="breadcrumb"], h1, h2, h3')]
      .map(el => clean(el.innerText || el.textContent))
      .filter(value => value && value.length < 140);
    const unit = crumbs.find(value => /^Unit\s*\d+/i.test(value)) || '';
    const className = crumbs.find(value => value.length > 2 && value.length < 90 && !/^Unit\s*\d+/i.test(value) && value !== subject && !/^(My Courses|Course Units|Slides|Notes|Assignments)$/i.test(value)) || '';
    return { subject, unit, className };
  }

  function publishContext() {
    chrome.runtime.sendMessage({ type: 'PAGE_CONTEXT', context: readContext() }).catch(() => {});
  }

  function scanAnchors() {
    publishContext();
    // Keep the ordinary-link fallback for any PESU pages that expose direct PDFs.
    const context = readContext();
    const found = [...document.querySelectorAll('a[href]')].filter(anchor => {
      try {
        const url = new URL(anchor.href, location.href);
        return url.hostname === 'files.pesuacademy.com' && url.pathname.startsWith('/elearning/') && url.pathname.toLowerCase().endsWith('.pdf');
      } catch { return false; }
    });
    if (!found.length) return;
    chrome.runtime.sendMessage({
      type: 'PAGE_CONTEXT',
      context: { ...context, className: context.className || clean(found[0].innerText) }
    }).catch(() => {});
  }

  scanAnchors();
  const observer = new MutationObserver(() => {
    clearTimeout(window.__pesuContextTimer);
    window.__pesuContextTimer = setTimeout(scanAnchors, 600);
  });
  observer.observe(document.documentElement, { childList: true, subtree: true });
  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (message?.type === 'SCAN_NOW') {
      scanAnchors();
      sendResponse({ ok: true, context: readContext() });
    }
  });
})();
