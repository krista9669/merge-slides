import { PDFDocument } from 'pdf-lib';

const STORAGE_KEY = 'pesu_discovered_slides';
const contextsByTab = new Map();

// PESU's materials viewer requests signed PDFs from this host. Capture only
// the PDF URL and page context; never capture cookies or request headers.
chrome.webRequest.onBeforeRequest.addListener(
  (details) => {
    if (details.tabId < 0) return;
    void capturePESUPdf(details);
  },
  { urls: ['https://files.pesuacademy.com/elearning/*'] }
);

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message?.type === 'PAGE_CONTEXT') {
    const tabId = sender.tab?.id;
    if (Number.isInteger(tabId)) {
      contextsByTab.set(tabId, {
        subject: clean(message.context?.subject) || 'PESU Course',
        unit: clean(message.context?.unit),
        className: clean(message.context?.className),
        page: sender.tab?.url || ''
      });
    }
    sendResponse({ ok: true });
    return;
  }

  if (message?.type === 'GET_SLIDES') {
    chrome.storage.local.get(STORAGE_KEY)
      .then(data => sendResponse({ ok: true, slides: data[STORAGE_KEY] || [] }))
      .catch(error => sendResponse({ ok: false, error: error.message }));
    return true;
  }

  if (message?.type === 'DOWNLOAD_SLIDES') {
    (async () => {
      const ids = [];
      for (const slide of message.slides || []) {
        assertPESUSlide(slide);
        const id = await chrome.downloads.download({
          url: slide.url,
          filename: `PESU Slides/${safe(slide.subject)}/${safe(slide.title)}.pdf`,
          conflictAction: 'uniquify',
          saveAs: false
        });
        ids.push(id);
      }
      return ids;
    })().then(ids => sendResponse({ ok: true, ids }))
      .catch(error => sendResponse({ ok: false, error: error.message }));
    return true;
  }

  if (message?.type === 'MERGE_SLIDES') {
    (async () => {
      const output = await PDFDocument.create();
      for (const slide of message.slides || []) {
        assertPESUSlide(slide);
        const response = await fetch(slide.url, { credentials: 'omit', redirect: 'follow' });
        if (!response.ok) throw new Error(`Could not fetch “${slide.title}” (HTTP ${response.status}). Reopen that slide in PESU and scan again to refresh its temporary link.`);
        const contentType = response.headers.get('content-type') || '';
        if (!contentType.toLowerCase().includes('pdf')) {
          throw new Error(`“${slide.title}” did not return a PDF (Content-Type: ${contentType || 'unknown'}). Reopen it in PESU and scan again.`);
        }
        const bytes = await response.arrayBuffer();
        let source;
        try { source = await PDFDocument.load(bytes); }
        catch { throw new Error(`“${slide.title}” is not a readable PDF.`); }
        const pages = await output.copyPages(source, source.getPageIndices());
        pages.forEach(page => output.addPage(page));
      }
      const bytes = await output.save();
      const base64 = uint8ToBase64(bytes);
      const url = `data:application/pdf;base64,${base64}`;
      const filename = safe(message.filename || 'PESU-Merged-Slides') + '.pdf';
      return await chrome.downloads.download({ url, filename, saveAs: true });
    })().then(id => sendResponse({ ok: true, id }))
      .catch(error => sendResponse({ ok: false, error: error.message }));
    return true;
  }
});

async function capturePESUPdf(details) {
  try {
    const url = new URL(details.url);
    if (url.hostname !== 'files.pesuacademy.com') return;
    if (!url.pathname.toLowerCase().endsWith('.pdf')) return;
    if (!url.pathname.startsWith('/elearning/')) return;

    const context = contextsByTab.get(details.tabId) || {};
    const filename = decodeURIComponent(url.pathname.split('/').pop() || 'Lecture PDF');
    const courseCode = url.pathname.split('/').filter(Boolean)[1] || '';
    const title = filename.replace(/\.pdf$/i, '').replace(/^UE\w+_[\w-]+_/, '').replace(/_/g, ' ');
    const id = url.pathname;
    const slide = {
      id,
      url: details.url, // signed URL; stored only in this browser profile
      title: clean(context.className) ? `${context.className} — ${title}` : title,
      subject: context.subject || courseCode || 'PESU Course',
      unit: context.unit || '',
      className: context.className || '',
      courseCode,
      source: 'PESU embedded PDF viewer',
      discoveredAt: Date.now(),
      page: context.page || ''
    };

    const data = await chrome.storage.local.get(STORAGE_KEY);
    const current = data[STORAGE_KEY] || [];
    const map = new Map(current.map(item => [item.id || canonicalPath(item.url), item]));
    map.set(id, { ...map.get(id), ...slide });
    await chrome.storage.local.set({ [STORAGE_KEY]: [...map.values()].slice(-1000) });
    chrome.runtime.sendMessage({ type: 'SLIDES_UPDATED' }).catch(() => {});
  } catch (error) {
    console.warn('PESU Slides Merger: could not save detected PDF', error);
  }
}

function assertPESUSlide(slide) {
  const url = new URL(slide?.url || '');
  if (url.protocol !== 'https:' || url.hostname !== 'files.pesuacademy.com' || !url.pathname.startsWith('/elearning/') || !url.pathname.toLowerCase().endsWith('.pdf')) {
    throw new Error('Only PDFs delivered from PESU Academy’s files.pesuacademy.com/elearning area can be downloaded or merged. Scan the slide again.');
  }
}

function canonicalPath(value) {
  try { const u = new URL(value); return u.pathname; } catch { return value; }
}
function clean(value) { return String(value || '').replace(/\s+/g, ' ').trim().slice(0, 180); }
function safe(value) { return String(value || 'Slides').replace(/[\\/:*?"<>|]/g, '-').replace(/\s+/g, ' ').trim().slice(0, 100) || 'Slides'; }
function uint8ToBase64(bytes) {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  return btoa(binary);
}
