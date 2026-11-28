(() => {
  'use strict';

  if (window.__psmInitialized) return;
  window.__psmInitialized = true;

  const SLIDES_TYPE = '2';
  const ROW_SELECTOR = 'tr[onclick*="handleclasscoursecontentunit"]';
  const CLASS_CHECKBOX_SELECTOR = 'input[data-psm-class-checkbox]';
  const CALL_RE = /handleclasscoursecontentunit\(\s*'([^']*)'\s*,\s*'([^']*)'\s*,\s*'([^']*)'\s*,\s*'([^']*)'\s*,\s*(\d+)/i;
  const DOC_PATH_RE = /\/Academy\/a\/referenceMeterials\/[A-Za-z]+\/[0-9a-fA-F-]{36}/i;
  let panel = null;

  const clean = value => String(value || '').replace(/\s+/g, ' ').trim();
  const safeName = value => clean(value).replace(/[\\/:*?"<>|\x00-\x1f]+/g, ' ').replace(/[. ]+$/g, '').slice(0, 120) || 'PESU slides';

  function parseCall(value) {
    const match = clean(value).match(CALL_RE);
    if (!match) return null;
    return {
      courseunitid: match[1], subjectid: match[2], coursecontentid: match[3],
      classNo: match[4], type: match[5]
    };
  }

  function slidesCell(row) {
    for (const cell of row.querySelectorAll('td[onclick]')) {
      const call = parseCall(cell.getAttribute('onclick'));
      if (call?.type === SLIDES_TYPE) return { cell, call };
    }
    return null;
  }

  function slideCount(cell) {
    const labels = [cell.textContent, cell.getAttribute('aria-label'), cell.title];
    cell.querySelectorAll('[aria-label], [title], img[alt]').forEach(element => {
      labels.push(element.getAttribute('aria-label'), element.getAttribute('title'), element.getAttribute('alt'));
    });
    const text = clean(labels.filter(Boolean).join(' '));
    if (/no\s+slides?/i.test(text)) return 0;
    const match = text.match(/\d+/);
    return match ? Number(match[0]) : null;
  }

  function rowTitle(row) {
    const short = row.querySelector('.short-title');
    const classCellIndex = row.querySelector(':scope > .psm-class-cell') ? 2 : 1;
    return clean((short && (short.getAttribute('title') || short.textContent)) || row.cells?.[classCellIndex]?.textContent || 'Class');
  }

  function menuId() {
    const item = document.querySelector('[id^="menuTab_"][data-url*="MyCourses"]');
    return item ? item.id.replace('menuTab_', '') : '653';
  }

  function subType() {
    return document.getElementById('subType')?.value || '3';
  }

  function courseName() {
    const text = document.body?.innerText || '';
    const match = text.match(/\b([A-Z]{2}\d{2}[A-Z]{2}\d{3}[A-Z0-9]*)\s*:\s*([^\n>]+)/);
    return match ? `${match[1]} ${clean(match[2])}` : 'PESU';
  }

  function unitName() {
    const active = [...document.querySelectorAll('.nav-tabs li.active a, .nav-tabs a.active, [role="tab"][aria-selected="true"]')]
      .map(el => clean(el.textContent)).find(text => /^Unit\s*\d+/i.test(text));
    return active?.match(/^Unit\s*\d+/i)?.[0] || '';
  }

  function eligibleCheckboxes() {
    return [...document.querySelectorAll(CLASS_CHECKBOX_SELECTOR)].filter(cb =>
      cb.isConnected && cb.closest('table')?.getClientRects().length > 0
      && !cb.disabled && cb.dataset.psmSlideCount !== undefined
    );
  }

  function selected() {
    return eligibleCheckboxes().filter(cb => cb.checked).map(cb => ({
      title: cb.dataset.title,
      slideCount: Number(cb.dataset.psmSlideCount),
      call: JSON.parse(cb.dataset.call)
    }));
  }

  function documentIdentity(value) {
    const url = new URL(value);
    return `${url.origin}${url.pathname}`;
  }

  function updateCheckbox(checkbox, row) {
    const info = slidesCell(row);
    const count = info ? slideCount(info.cell) : 0;
    const hasSlides = !!info && count !== null && count > 0;

    checkbox.dataset.psmClassCheckbox = '';
    checkbox.className = 'psm-check';
    checkbox.disabled = !hasSlides;
    if (hasSlides) {
      if (checkbox.dataset.call && checkbox.dataset.call !== JSON.stringify(info.call)) checkbox.checked = false;
      checkbox.dataset.call = JSON.stringify(info.call);
      checkbox.dataset.title = rowTitle(row);
      checkbox.dataset.psmSlideCount = String(count);
      checkbox.title = `Include ${rowTitle(row)} (${count} slides)`;
    } else {
      checkbox.checked = false;
      delete checkbox.dataset.call;
      delete checkbox.dataset.title;
      delete checkbox.dataset.psmSlideCount;
      checkbox.title = info ? 'Slide count unavailable or no slides available' : 'No slides available for this class';
    }
  }

  function decorateTable(table) {
    const rows = [...table.querySelectorAll(ROW_SELECTOR)];
    if (!rows.length) return;
    const header = table.querySelector('thead tr') || [...table.querySelectorAll('tr')].find(row => !row.matches(ROW_SELECTOR));
    if (header) {
      let all = header.querySelector('.psm-all');
      if (!all) {
        const cell = document.createElement(header.cells?.[0]?.tagName === 'TH' ? 'th' : 'td');
        cell.className = 'psm-cell psm-head-cell';
        all = document.createElement('input');
        all.type = 'checkbox';
        all.className = 'psm-all';
        all.title = 'Select all classes with slides';
        all.setAttribute('aria-label', 'Select all classes with slides');
        cell.appendChild(all);
        header.insertBefore(cell, header.firstChild);
      }
    }

    rows.forEach(row => {
      let cell = row.querySelector(':scope > .psm-class-cell');
      let checkbox = cell?.querySelector(CLASS_CHECKBOX_SELECTOR);
      if (!cell) {
        cell = document.createElement('td');
        cell.className = 'psm-cell psm-class-cell';
        row.insertBefore(cell, row.firstChild);
      }
      if (!checkbox) {
        checkbox = document.createElement('input');
        checkbox.type = 'checkbox';
        cell.appendChild(checkbox);
      }
      updateCheckbox(checkbox, row);
    });
  }

  function scanPage() {
    const tables = new Set([...document.querySelectorAll(ROW_SELECTOR)].map(row => row.closest('table')).filter(Boolean));
    tables.forEach(decorateTable);
    if (tables.size) {
      ensurePanel();
      panel.style.display = 'block';
      updatePanel();
    }
  }

  function ensurePanel() {
    if (panel) {
      if (!panel.isConnected) document.body.appendChild(panel);
      return;
    }
    panel = document.getElementById('psm-panel');
    if (panel) return;
    panel = document.createElement('section');
    panel.id = 'psm-panel';
    panel.setAttribute('aria-label', 'PESU Slides Merger');
    panel.innerHTML = `
      <div class="psm-head"><span class="psm-brand"><span class="psm-logo">PS</span><span>PESU Slides Merger</span></span><button type="button" class="psm-min" aria-label="Minimise panel" title="Minimise">−</button></div>
      <div class="psm-body">
        <div class="psm-count">Selected classes: 0</div>
        <div class="psm-slide-count">Selected slides: 0</div>
        <label class="psm-label">Output filename<input type="text" class="psm-name" autocomplete="off"></label>
        <label class="psm-opt"><input type="checkbox" class="psm-divider" checked> Add a title page before each class</label>
        <button type="button" class="psm-go" disabled>Merge &amp; Download PDF</button>
        <div class="psm-progress" role="progressbar" aria-label="Extraction progress" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><span></span></div>
        <div class="psm-status" role="status" aria-live="polite"></div>
        <div class="psm-foot">Runs locally in your browser · Uses your PESU access</div>
      </div>`;
    document.body.appendChild(panel);

    panel.querySelector('.psm-min').addEventListener('click', () => {
      panel.classList.toggle('psm-collapsed');
      const collapsed = panel.classList.contains('psm-collapsed');
      panel.querySelector('.psm-min').textContent = collapsed ? '+' : '−';
      panel.querySelector('.psm-min').setAttribute('aria-label', collapsed ? 'Expand panel' : 'Minimise panel');
    });
    panel.querySelector('.psm-go').addEventListener('click', startMerge);
    panel.querySelector('.psm-name').addEventListener('input', event => { event.target.dataset.userEdited = 'true'; });
    chrome.storage.local.get('psmDivider').then(data => {
      if (panel && data.psmDivider === false) panel.querySelector('.psm-divider').checked = false;
    }).catch(() => setStatus('Could not load saved preferences.', true));
    panel.querySelector('.psm-divider').addEventListener('change', event => {
      chrome.storage.local.set({ psmDivider: event.target.checked }).catch(() => setStatus('Could not save this preference.', true));
    });
  }

  function updatePanel() {
    if (!panel) return;
    const items = selected();
    const slideTotal = items.reduce((sum, item) => sum + item.slideCount, 0);
    panel.querySelector('.psm-count').textContent = `Selected classes: ${items.length}`;
    panel.querySelector('.psm-slide-count').textContent = `Selected slides: ${slideTotal}`;
    panel.querySelector('.psm-go').disabled = items.length === 0;
    const name = panel.querySelector('.psm-name');
    if (!name.dataset.userEdited) name.value = safeName(`${courseName()} ${unitName()} slides`);

    const allBoxes = eligibleCheckboxes();
    document.querySelectorAll('.psm-all').forEach(all => {
      all.checked = allBoxes.length > 0 && allBoxes.every(cb => cb.checked);
      all.indeterminate = allBoxes.some(cb => cb.checked) && !all.checked;
    });
  }

  function setStatus(message, isError = false, progress = null) {
    if (!panel) return;
    const status = panel.querySelector('.psm-status');
    status.textContent = message;
    status.classList.toggle('psm-error', isError);
    if (progress !== null) {
      const value = Math.max(0, Math.min(100, Math.round(progress * 100)));
      panel.querySelector('.psm-progress').setAttribute('aria-valuenow', String(value));
      panel.querySelector('.psm-progress span').style.width = `${value}%`;
    }
  }

  function updateProgress(message, progress) {
    setStatus(message, false, progress);
  }

  async function findSlideLinks(call) {
    const params = new URLSearchParams({
      controllerMode: '6403', actionType: '60', selectedData: call.subjectid,
      id: SLIDES_TYPE, unitid: call.courseunitid, coursecontentid: call.coursecontentid,
      classno: call.classNo, menuId: menuId(), subType: subType()
    });
    const response = await fetch(`/Academy/s/studentProfilePESUAdmin?${params}`, {
      credentials: 'include', headers: { 'X-Requested-With': 'XMLHttpRequest' }
    });
    if (!response.ok) throw new Error(`PESU returned HTTP ${response.status}`);
    const html = await response.text();
    const parsed = new DOMParser().parseFromString(html, 'text/html');
    const candidates = [];
    for (const element of parsed.querySelectorAll('[href], [src], [data-url], [data-href]')) {
      for (const attribute of ['href', 'src', 'data-url', 'data-href']) {
        const value = element.getAttribute(attribute);
        if (value) candidates.push(value);
      }
    }
    for (const match of html.matchAll(/(?:https?:\/\/[^"'<>\\\s]+|\/[^"'<>\\\s]+)/g)) candidates.push(match[0]);

    const links = [];
    const seen = new Set();
    for (const candidate of candidates) {
      let url;
      try { url = new URL(candidate.replace(/&amp;/g, '&'), location.origin); }
      catch { continue; }
      const hostAllowed = url.hostname === 'files.pesuacademy.com'
        || url.hostname === 'www.pesuacademy.com' || url.hostname === 'pesuacademy.com';
      const isReference = DOC_PATH_RE.test(url.pathname);
      const isPdf = /\.pdf$/i.test(url.pathname) && hostAllowed;
      const isElearningFile = url.hostname === 'files.pesuacademy.com' && /^\/elearning\//i.test(url.pathname);
      if (url.protocol !== 'https:' || !hostAllowed || (!isReference && !isPdf && !isElearningFile)) continue;
      const identity = documentIdentity(url.href);
      if (seen.has(identity)) continue;
      seen.add(identity);
      links.push(url.href);
    }
    return links;
  }

  async function startMerge() {
    const items = selected();
    if (!items.length) return;
    const button = panel.querySelector('.psm-go');
    button.disabled = true;
    setStatus('Starting slide extraction…', false, 0);
    try {
      const classes = [];
      const linkSet = new Set();
      for (let index = 0; index < items.length; index++) {
        const item = items[index];
        updateProgress(`Finding slides ${index + 1} of ${items.length}: ${item.title}`, index / items.length);
        try {
          const links = await findSlideLinks(item.call);
          const uniqueLinks = links.filter(link => {
            const identity = documentIdentity(link);
            if (linkSet.has(identity)) return false;
            linkSet.add(identity);
            return true;
          });
          classes.push({ title: item.title, links: uniqueLinks, error: null });
          if (!uniqueLinks.length) classes[classes.length - 1].error = 'No slide PDFs were found for this class.';
        } catch (error) {
          classes.push({ title: item.title, links: [], error: String(error?.message || error) });
        }
      }
      const total = classes.reduce((sum, item) => sum + item.links.length, 0);
      if (!total) {
        const failures = classes.filter(item => item.error).map(item => `${item.title}: ${item.error}`).join(' ');
        throw new Error(failures || 'No slide PDFs were found. Check your PESU session and try again.');
      }
      const fileName = safeName(panel.querySelector('.psm-name').value);
      const job = {
        fileName: /\.pdf$/i.test(fileName) ? fileName : `${fileName}.pdf`,
        divider: panel.querySelector('.psm-divider').checked,
        course: courseName(), unit: unitName(), classes
      };
      const result = await chrome.runtime.sendMessage({ type: 'PSM_START_MERGE', job });
      if (!result?.ok) throw new Error(result?.error || 'Could not open the merge tab');
      updateProgress(`Found ${total} document${total === 1 ? '' : 's'}. Merging in a new tab…`, 1);
    } catch (error) {
      setStatus(String(error?.message || error), true);
    } finally {
      button.disabled = selected().length === 0;
    }
  }

  document.addEventListener('change', event => {
    const target = event.target;
    if (target.matches('.psm-all')) {
      eligibleCheckboxes().forEach(cb => { cb.checked = target.checked; });
      updatePanel();
    } else if (target.matches(CLASS_CHECKBOX_SELECTOR)) {
      updatePanel();
    }
  });
  document.addEventListener('click', event => {
    if (event.target.closest('.psm-cell')) event.stopPropagation();
  });

  chrome.runtime.onMessage.addListener(message => {
    if (message?.type === 'PSM_PROGRESS' && panel) {
      updateProgress(message.status || 'Processing selected PDFs…', message.progress);
    }
  });

  let scheduled = false;
  const observer = new MutationObserver(records => {
    const relevant = records.some(record => {
      const target = record.target.nodeType === Node.ELEMENT_NODE ? record.target : record.target.parentElement;
      return !target?.closest('#psm-panel, .psm-cell');
    });
    if (!relevant || scheduled) return;
    scheduled = true;
    requestAnimationFrame(() => { scheduled = false; scanPage(); });
  });
  observer.observe(document.documentElement, {
    childList: true, subtree: true, characterData: true, attributes: true,
    attributeFilter: ['class', 'aria-selected', 'hidden', 'style']
  });
  scanPage();
})();
