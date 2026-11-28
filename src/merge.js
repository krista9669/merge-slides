import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';

(() => {
  const $ = id => document.getElementById(id);
  const setStatus = (message, error = false) => {
    $('status').textContent = message;
    $('status').style.color = error ? '#b42318' : '#42556e';
  };
  const setProgress = value => { $('fill').style.width = `${Math.round(value * 100)}%`; };
  const jobId = location.hash.slice(1);

  function reportProgress(status, progress) {
    chrome.runtime.sendMessage({ type: 'PSM_PROGRESS', jobId, status, progress }).catch(() => {});
  }

  function addFailure(row, message) {
    row.state.textContent = 'Failed';
    row.state.classList.add('bad');
    const detail = document.createElement('small');
    detail.className = 'failure-detail';
    detail.textContent = message;
    row.li.append(detail);
  }

  async function run() {
    const stored = await chrome.storage.session.get(jobId);
    const job = stored[jobId]?.job || stored[jobId];
    if (!job) {
      $('sub').textContent = '';
      setStatus('This merge job expired. Return to PESU Academy and start again.', true);
      return;
    }

    $('sub').textContent = [job.course, job.unit].filter(Boolean).join(' · ') + ` — ${job.classes.length} classes`;
    document.title = `Merging · ${job.fileName}`;
    const rows = job.classes.map(item => {
      const li = document.createElement('li');
      li.append(document.createTextNode(item.title));
      const state = document.createElement('span');
      state.className = 'state';
      state.textContent = item.error ? 'Extraction failed' : item.links.length ? 'Waiting' : 'No slides found';
      if (item.error || !item.links.length) state.classList.add('bad');
      li.append(state);
      $('list').append(li);
      const row = { li, state };
      if (item.error) addFailure(row, item.error);
      return row;
    });

    const uniqueLinks = new Set();
    const parts = job.classes.map((item, index) => ({
      title: item.title,
      index: index + 1,
      links: item.links.filter(link => {
        if (uniqueLinks.has(link)) return false;
        uniqueLinks.add(link);
        return true;
      }),
      files: []
    }));
    const total = parts.reduce((sum, part) => sum + part.links.length, 0);
    if (!total) {
      setStatus('No slide PDFs could be extracted. Review the class errors above, check your PESU session, and retry.', true);
      await chrome.storage.session.remove(jobId);
      return;
    }

    let completed = 0;
    const failures = [];
    for (let partIndex = 0; partIndex < parts.length; partIndex++) {
      const part = parts[partIndex];
      const original = job.classes[partIndex];
      if (!part.links.length) continue;
      rows[partIndex].state.textContent = 'Downloading…';
      for (let slideIndex = 0; slideIndex < part.links.length; slideIndex++) {
        completed++;
        const status = `Downloading ${completed} of ${total}: ${part.title}, slide ${slideIndex + 1}`;
        setStatus(status);
        reportProgress(status, (completed / total) * 0.65);
        try {
          const response = await fetch(part.links[slideIndex], { credentials: 'include', redirect: 'follow' });
          if (!response.ok) {
            const retryHint = [401, 403, 404].includes(response.status)
              ? ' The temporary document URL may have expired; reopen the material in PESU and retry.'
              : '';
            throw new Error(`HTTP ${response.status}.${retryHint}`);
          }
          const bytes = new Uint8Array(await response.arrayBuffer());
          if (!(bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46)) {
            throw new Error('The response was not a PDF. Reopen the material in PESU and retry in case its document URL expired.');
          }
          part.files.push({ bytes, slideNumber: slideIndex + 1 });
        } catch (error) {
          const message = `${part.title}, slide ${slideIndex + 1}: ${String(error?.message || error)}`;
          failures.push(message);
          addFailure(rows[partIndex], message);
        }
        setProgress((completed / Math.max(total, 1)) * 0.65);
      }
      const successful = part.files.length;
      if (successful) {
        rows[partIndex].state.textContent = `${successful} PDF${successful === 1 ? '' : 's'} downloaded`;
        rows[partIndex].state.classList.add('ok');
      } else {
        rows[partIndex].state.textContent = 'Download failed';
        rows[partIndex].state.classList.add('bad');
      }
      if (original.error && !part.files.length) rows[partIndex].state.classList.add('bad');
    }

    const pdfCount = parts.reduce((sum, part) => sum + part.files.length, 0);
    if (!pdfCount) {
      setStatus('No PDFs could be downloaded. Check that your PESU session is active, reopen the materials, and retry.', true);
      await chrome.storage.session.remove(jobId);
      return;
    }

    setStatus('Combining PDF pages…');
    reportProgress('Combining PDF pages…', 0.68);
    const output = await PDFDocument.create();
    output.setTitle(`${job.course} ${job.unit} slides`);
    output.setCreator('PESU Slides Merger');
    const fonts = {
      regular: await output.embedFont(StandardFonts.Helvetica),
      bold: await output.embedFont(StandardFonts.HelveticaBold)
    };
    let merged = 0;
    for (const part of parts) {
      let dividerAdded = false;
      for (const file of part.files) {
        try {
          const source = await PDFDocument.load(file.bytes);
          const indices = source.getPageIndices();
          if (job.divider && !dividerAdded && indices.length) {
            const first = source.getPage(0).getSize();
            addTitlePage(output, fonts, [first.width, first.height], {
              course: job.course, unit: job.unit, index: part.index, title: part.title
            });
            dividerAdded = true;
          }
          const pages = await output.copyPages(source, indices);
          pages.forEach(page => output.addPage(page));
        } catch (error) {
          const message = `${part.title}, slide ${file.slideNumber}: Could not read or merge PDF (${String(error?.message || error)}).`;
          failures.push(message);
          addFailure(rows[part.index - 1], message);
        }
        merged++;
        const progress = 0.68 + (merged / Math.max(pdfCount, 1)) * 0.32;
        setProgress(progress);
        reportProgress('Combining PDF pages…', progress);
      }
    }

    if (!output.getPageCount()) {
      setStatus('The downloaded files could not be merged into a readable PDF. Review the failed slides above.', true);
      await chrome.storage.session.remove(jobId);
      return;
    }
    const blob = new Blob([await output.save()], { type: 'application/pdf' });
    const objectUrl = URL.createObjectURL(blob);
    const download = $('download');
    download.href = objectUrl;
    download.download = job.fileName;
    const size = blob.size >= 1048576 ? `${(blob.size / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(blob.size / 1024))} KB`;
    $('meta').textContent = `${job.fileName} · ${output.getPageCount()} pages · ${size}`;
    $('done').hidden = false;
    download.click();
    const summary = failures.length
      ? `Finished with ${failures.length} failed slide(s). See the class list for details.`
      : 'Done! Your combined PDF has downloaded.';
    setStatus(summary, failures.length > 0);
    reportProgress(summary, 1);
    document.title = `Done · ${job.fileName}`;
    await chrome.storage.session.remove(jobId);
  }

  function addTitlePage(doc, embeddedFonts, size, info) {
    const [width, height] = size;
    const page = doc.addPage([width, height]);
    page.drawRectangle({ x: 0, y: height - height * 0.018, width, height: height * 0.018, color: rgb(0.08, 0.31, 0.58) });
    const margin = width * 0.09;
    const small = Math.max(10, Math.round(height * 0.026));
    const large = Math.max(18, Math.round(height * 0.06));
    const ascii = value => String(value || '').normalize('NFKD').replace(/[–—]/g, '-').replace(/[^\x20-\x7E]/g, '').trim();
    page.drawText(ascii([info.course, info.unit].filter(Boolean).join('  |  ')), { x: margin, y: height * 0.72, size: small, font: embeddedFonts.regular, color: rgb(0.35, 0.42, 0.5) });
    page.drawText(`Class ${info.index}`, { x: margin, y: height * 0.61, size: small * 1.2, font: embeddedFonts.bold, color: rgb(0.08, 0.31, 0.58) });
    const title = ascii(info.title) || 'Untitled class';
    const words = title.split(/\s+/);
    const lines = [];
    let line = '';
    for (const word of words) {
      const next = line ? `${line} ${word}` : word;
      if (embeddedFonts.bold.widthOfTextAtSize(next, large) <= width - margin * 2 || !line) line = next;
      else { lines.push(line); line = word; }
    }
    if (line) lines.push(line);
    lines.slice(0, 4).forEach((text, index) => page.drawText(text, {
      x: margin, y: height * 0.5 - index * large * 1.25, size: large,
      font: embeddedFonts.bold, color: rgb(0.12, 0.18, 0.25)
    }));
  }

  run().catch(async error => {
    setStatus(`Merge failed: ${String(error?.message || error)}`, true);
    try { await chrome.storage.session.remove(jobId); } catch { /* Keep the original merge error visible. */ }
  });
})();
