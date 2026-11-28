(() => {
  'use strict';

  // PESU's Course Units table encodes the class and content identifiers in inline handlers.
  const SLIDES_TYPE = '2';
  const ROW_SELECTOR = 'tr[onclick*="handleclasscoursecontentunit"]';
  const CALL_RE = /handleclasscoursecontentunit\(\s*'([^']*)'\s*,\s*'([^']*)'\s*,\s*'([^']*)'\s*,\s*'([^']*)'\s*,\s*(\d+)/i;
  // PESU currently spells this route "referenceMeterials" in the Academy URL.
  const DOC_RE = /\/Academy\/a\/referenceMeterials\/([A-Za-z]+)\/([0-9a-fA-F-]{36})/g;
  let panel = null;

  const clean = value => String(value || '').replace(/\s+/g, ' ').trim();
  const safeName = value => clean(value).replace(/[\\/:*?"<>|]+/g, ' ').slice(0, 120) || 'PESU slides';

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

  function rowTitle(row) {
    const short = row.querySelector('.short-title');
    return clean((short && (short.getAttribute('title') || short.textContent)) || row.cells?.[1]?.textContent || 'Class');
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
    if (!active) return '';
    return active.match(/^Unit\s*\d+/i)?.[0] || active;
  }

  function selected() {
    return [...document.querySelectorAll('#psm-panel .psm-check:checked')]
      .filter(cb => cb.isConnected && cb.dataset.call)
      .map(cb => ({ title: cb.dataset.title, call: JSON.parse(cb.dataset.call) }));
  }

  function decorateTable(table) {
    if (table.dataset.psmDecorated === '1') return;
    const rows = [...table.querySelectorAll(ROW_SELECTOR)];
    if (!rows.length) return;
    table.dataset.psmDecorated = '1';

    const header = table.querySelector('thead tr') || [...table.querySelectorAll('tr')].find(row => !row.matches(ROW_SELECTOR));
    if (header) {
      const cell = document.createElement(header.cells?.[0]?.tagName === 'TH' ? 'th' : 'td');
      cell.className = 'psm-cell';
      const all = document.createElement('input');
      all.type = 'checkbox';
      all.className = 'psm-all';
      all.title = 'Select all classes with slides';
      all.setAttribute('aria-label', 'Select all classes with slides');
      all.addEventListener('change', () => {
        table.querySelectorAll('.psm-check:not(:disabled)').forEach(cb => { cb.checked = all.checked; });
        updatePanel();
      });
      cell.appendChild(all);
      header.insertBefore(cell, header.firstChild);
    }

    rows.forEach(row => {
      const cell = document.createElement('td');
      cell.className = 'psm-cell';
      cell.addEventListener('click', event => event.stopPropagation());
      const checkbox = document.createElement('input');
      checkbox.type = 'checkbox';
      checkbox.className = 'psm-check';
      const slideInfo = slidesCell(row);
      const hasSlides = !!slideInfo && !/^\s*(?:-|–|—)?\s*$/.test(slideInfo.cell.textContent);
      if (hasSlides) {
        checkbox.dataset.call = JSON.stringify(slideInfo.call);
        checkbox.dataset.title = rowTitle(row);
        checkbox.title = `Include ${rowTitle(row)}`;
      } else {
        checkbox.disabled = true;
        checkbox.title = 'No slides available for this class';
      }
      checkbox.addEventListener('change', updatePanel);
      cell.appendChild(checkbox);
      row.insertBefore(cell, row.firstChild);
    });
    ensurePanel();
    updatePanel();
  }

  function scanPage() {
    const tables = new Set([...document.querySelectorAll(ROW_SELECTOR)].map(row => row.closest('table')).filter(Boolean));
    tables.forEach(decorateTable);
    if (panel) panel.style.display = document.querySelector('#psm-panel .psm-check') ? '' : 'none';
  }

  function ensurePanel() {
    if (panel) return;
    panel = document.createElement('section');
    panel.id = 'psm-panel';
    panel.innerHTML = `
      <div class="psm-head"><span class="psm-brand"><span class="psm-logo">PS</span><span>Slide Merger</span></span><button type="button" class="psm-min" aria-label="Minimise panel" title="Minimise">−</button></div>
      <div class="psm-body">
        <div class="psm-count">0 classes selected</div>
        <label class="psm-label">Output file name<input type="text" class="psm-name" autocomplete="off"></label>
        <label class="psm-opt"><input type="checkbox" class="psm-divider" checked> Add a title page before each class</label>
        <button type="button" class="psm-go" disabled>Merge &amp; download PDF</button>
        <div class="psm-status" role="status" aria-live="polite"></div>
        <div class="psm-foot">Runs locally in your browser · Uses your PESU access</div>
      </div>`;
    document.body.appendChild(panel);

    panel.querySelector('.psm-min').addEventListener('click', () => {
      panel.classList.toggle('psm-collapsed');
      panel.querySelector('.psm-min').textContent = panel.classList.contains('psm-collapsed') ? '+' : '−';
    });
    panel.querySelector('.psm-go').addEventListener('click', startMerge);
    chrome.storage.local.get('psmDivider').then(data => {
      const option = panel.querySelector('.psm-divider');
      if (data.psmDivider === false) option.checked = false;
    }).catch(() => {});
    panel.querySelector('.psm-divider').addEventListener('change', event => {
      chrome.storage.local.set({ psmDivider: event.target.checked }).catch(() => {});
    });
  }

  function updatePanel() {
    if (!panel) return;
    const items = selected();
    panel.querySelector('.psm-count').textContent = `${items.length} class${items.length === 1 ? '' : 'es'} selected`;
    panel.querySelector('.psm-go').disabled = items.length === 0;
    const name = panel.querySelector('.psm-name');
    if (!name.dataset.userEdited) {
      name.value = safeName(`${courseName()} ${unitName()} slides`);
    }
    const allBoxes = [...document.querySelectorAll('.psm-check:not(:disabled)')];
    document.querySelectorAll('.psm-all').forEach(all => {
      all.checked = allBoxes.length > 0 && allBoxes.every(cb => cb.checked);
      all.indeterminate = allBoxes.some(cb => cb.checked) && !all.checked;
    });
  }

  function setStatus(message, isError = false) {
    const status = panel?.querySelector('.psm-status');
    if (!status) return;
    status.textContent = message;
    status.classList.toggle('psm-error', isError);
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
    const seen = new Set();
    const links = [];
    for (const match of html.matchAll(DOC_RE)) {
      const key = `${match[1]}/${match[2]}`;
      if (seen.has(key)) continue;
      seen.add(key);
      links.push(`${location.origin}/Academy/a/referenceMeterials/${match[1]}/${match[2]}`);
    }
    return links;
  }

  async function startMerge() {
    const items = selected();
    if (!items.length) return;
    const button = panel.querySelector('.psm-go');
    button.disabled = true;
    try {
      const classes = [];
      for (let index = 0; index < items.length; index++) {
        setStatus(`Finding slides ${index + 1} of ${items.length}: ${items[index].title}`);
        let links = [];
        try { links = await findSlideLinks(items[index].call); }
        catch (error) { console.warn('[PESU Slides Merger]', items[index].title, error); }
        classes.push({ title: items[index].title, links });
      }
      const total = classes.reduce((sum, item) => sum + item.links.length, 0);
      if (!total) {
        setStatus('No slide files found. Check that you are signed in and try again.', true);
        return;
      }
      const fileName = safeName(panel.querySelector('.psm-name').value);
      const job = {
        fileName: `${fileName}.pdf`, divider: panel.querySelector('.psm-divider').checked,
        course: courseName(), unit: unitName(), classes
      };
      const result = await chrome.runtime.sendMessage({ type: 'PSM_START_MERGE', job });
      if (!result?.ok) throw new Error(result?.error || 'Could not open the merge tab');
      setStatus(`Found ${total} document link${total === 1 ? '' : 's'}. Merging in a new tab…`);
    } catch (error) {
      setStatus(String(error?.message || error), true);
    } finally {
      button.disabled = selected().length === 0;
    }
  }

  let scheduled = false;
  const observer = new MutationObserver(() => {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(() => { scheduled = false; scanPage(); });
  });
  observer.observe(document.documentElement, { childList: true, subtree: true });
  scanPage();
})();
