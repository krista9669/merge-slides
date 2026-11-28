import { PDFDocument } from 'pdf-lib';

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message?.type === 'DOWNLOAD_SLIDES') {
    (async () => {
      const results = [];
      for (const slide of message.slides || []) {
        const id = await chrome.downloads.download({ url: slide.url, filename: `PESU Slides/${safe(slide.subject)}/${safe(slide.title)}.pdf`, conflictAction: 'uniquify', saveAs: false });
        results.push(id);
      }
      return results;
    })().then(ids => sendResponse({ ok: true, ids })).catch(error => sendResponse({ ok: false, error: error.message }));
    return true;
  }

  if (message?.type === 'MERGE_SLIDES') {
    (async () => {
      const output = await PDFDocument.create();
      for (const slide of message.slides || []) {
        const response = await fetch(slide.url, { credentials: 'include', redirect: 'follow' });
        if (!response.ok) throw new Error(`Could not fetch “${slide.title}” (HTTP ${response.status}). Open PESU Academy and sign in again.`);
        const bytes = await response.arrayBuffer();
        let source;
        try { source = await PDFDocument.load(bytes); }
        catch { throw new Error(`“${slide.title}” did not return a readable PDF. It may be a login page or unsupported document.`); }
        const pages = await output.copyPages(source, source.getPageIndices());
        pages.forEach(page => output.addPage(page));
      }
      const bytes = await output.save();
      const base64 = uint8ToBase64(bytes);
      const url = `data:application/pdf;base64,${base64}`;
      const filename = safe(message.filename || 'PESU-Merged-Slides') + '.pdf';
      return await chrome.downloads.download({ url, filename, saveAs: true });
    })().then(id => sendResponse({ ok: true, id })).catch(error => sendResponse({ ok: false, error: error.message }));
    return true;
  }
});

function safe(value) {
  return String(value || 'Slides').replace(/[\\/:*?"<>|]/g, '-').replace(/\s+/g, ' ').trim().slice(0, 100) || 'Slides';
}

function uint8ToBase64(bytes) {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}
