import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';

(async () => {
  const $ = id => document.getElementById(id);
  const setStatus = (message, error = false) => {
    $('status').textContent = message;
    $('status').style.color = error ? '#b42318' : '#42556e';
  };
  const setProgress = value => { $('fill').style.width = `${Math.round(value * 100)}%`; };
  const jobId = location.hash.slice(1);
  const stored = await chrome.storage.session.get(jobId);
  const job = stored[jobId];
  if (!job) { $('sub').textContent = ''; setStatus('This merge job expired. Return to PESU Academy and start again.', true); return; }

  $('sub').textContent = [job.course, job.unit].filter(Boolean).join(' · ') + ` — ${job.classes.length} classes`;
  document.title = `Merging · ${job.fileName}`;
  const rows = job.classes.map(item => {
    const li = document.createElement('li');
    li.append(document.createTextNode(item.title));
    const state = document.createElement('span'); state.className = 'state';
    state.textContent = item.links.length ? 'Waiting' : 'No slides found';
    if (!item.links.length) state.classList.add('bad');
    li.append(state); $('list').append(li); return { li, state };
  });

  const total = job.classes.reduce((sum, item) => sum + item.links.length, 0);
  let completed = 0;
  const parts = [];
  const nonPdf = [];
  for (let i = 0; i < job.classes.length; i++) {
    const item = job.classes[i]; const files = [];
    if (!item.links.length) { parts.push({ title: item.title, index: i + 1, files }); continue; }
    rows[i].state.textContent = 'Downloading…';
    for (const url of item.links) {
      completed++; setStatus(`Downloading ${completed} of ${total}: ${item.title}`);
      try {
        const response = await fetch(url, { credentials: 'include', redirect: 'follow' });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const bytes = new Uint8Array(await response.arrayBuffer());
        if (bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46) files.push(bytes);
        else nonPdf.push({ classIndex: i, url });
      } catch (error) {
        console.warn('[PESU Slides Merger]', item.title, error);
        rows[i].state.textContent = 'Download failed'; rows[i].state.classList.add('bad');
      }
      setProgress((completed / Math.max(total, 1)) * 0.68);
    }
    if (files.length) { rows[i].state.textContent = `${files.length} PDF${files.length === 1 ? '' : 's'}`; rows[i].state.classList.add('ok'); }
    parts.push({ title: item.title, index: i + 1, files });
  }

  for (const item of nonPdf) {
    const link = document.createElement('a'); link.href = item.url; link.target = '_blank';
    link.rel = 'noreferrer'; link.textContent = 'Open non-PDF file separately';
    rows[item.classIndex].li.append(link);
  }

  if (!parts.some(part => part.files.length)) {
    setStatus('No PDFs could be downloaded. Check that your PESU session is active and try again.', true);
    await chrome.storage.session.remove(jobId); return;
  }

  setStatus('Combining PDF pages…');
  const output = await PDFDocument.create();
  output.setTitle(`${job.course} ${job.unit} slides`);
  output.setCreator('PESU Slides Merger');
  const fonts = {
    regular: await output.embedFont(StandardFonts.Helvetica),
    bold: await output.embedFont(StandardFonts.HelveticaBold)
  };
  const failed = [];
  const pdfCount = parts.reduce((sum, part) => sum + part.files.length, 0);
  let merged = 0;

  for (const part of parts) {
    let dividerAdded = false;
    for (const bytes of part.files) {
      try {
        const source = await PDFDocument.load(bytes, { ignoreEncryption: true });
        const indices = source.getPageIndices();
        if (job.divider && !dividerAdded && indices.length) {
          const first = source.getPage(0).getSize();
          addTitlePage(output, fonts, [first.width, first.height], { course: job.course, unit: job.unit, index: part.index, title: part.title });
          dividerAdded = true;
        }
        const pages = await output.copyPages(source, indices); pages.forEach(page => output.addPage(page));
      } catch (error) { failed.push({ title: part.title, error: String(error?.message || error) }); }
      merged++; setProgress(0.68 + (merged / Math.max(pdfCount, 1)) * 0.32);
    }
  }

  if (!output.getPageCount()) { setStatus('The downloaded files could not be merged into a readable PDF.', true); return; }
  const blob = new Blob([await output.save()], { type: 'application/pdf' });
  const objectUrl = URL.createObjectURL(blob);
  const download = $('download'); download.href = objectUrl; download.download = job.fileName;
  const size = blob.size >= 1048576 ? `${(blob.size / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(blob.size / 1024))} KB`;
  $('meta').textContent = `${job.fileName} · ${output.getPageCount()} pages · ${size}`;
  $('done').hidden = false; download.click();
  const skipped = failed.length + nonPdf.length;
  setStatus(skipped ? `Finished with ${skipped} skipped item(s). Review the class list.` : 'Done! Your combined PDF has downloaded.');
  document.title = `Done · ${job.fileName}`;
  await chrome.storage.session.remove(jobId);

  function addTitlePage(doc, embeddedFonts, size, info) {
    const [width, height] = size; const page = doc.addPage([width, height]);
    page.drawRectangle({ x: 0, y: height - height * 0.018, width, height: height * 0.018, color: rgb(0.08, 0.31, 0.58) });
    const margin = width * 0.09; const small = Math.max(10, Math.round(height * 0.026)); const large = Math.max(18, Math.round(height * 0.06));
    const ascii = value => String(value || '').normalize('NFKD').replace(/[–—]/g, '-').replace(/[^\x20-\x7E]/g, '').trim();
    page.drawText(ascii([info.course, info.unit].filter(Boolean).join('  |  ')), { x: margin, y: height * 0.72, size: small, font: embeddedFonts.regular, color: rgb(0.35, 0.42, 0.5) });
    page.drawText(`Class ${info.index}`, { x: margin, y: height * 0.61, size: small * 1.2, font: embeddedFonts.bold, color: rgb(0.08, 0.31, 0.58) });
    const title = ascii(info.title) || 'Untitled class';
    const words = title.split(/\s+/); const lines = []; let line = '';
    for (const word of words) { const next = line ? `${line} ${word}` : word; if (embeddedFonts.bold.widthOfTextAtSize(next, large) <= width - margin * 2 || !line) line = next; else { lines.push(line); line = word; } }
    if (line) lines.push(line);
    lines.slice(0, 4).forEach((text, index) => page.drawText(text, { x: margin, y: height * 0.5 - index * large * 1.25, size: large, font: embeddedFonts.bold, color: rgb(0.12, 0.18, 0.25) }));
  }
})();
