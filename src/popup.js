const KEY = 'pesu_discovered_slides';
let slides = [];
let selected = new Set();
const $ = (id) => document.getElementById(id);

async function load() {
  const data = await chrome.storage.local.get(KEY);
  slides = data[KEY] || [];
  const tab = await activeTab();
  const onPESU = tab?.url?.includes('pesuacademy.com/Academy');
  $('connection').textContent = onPESU ? 'PESU Academy tab detected' : 'Open PESU Academy to discover slides';
  $('connection').className = onPESU ? 'status good' : 'status';
  render();
}
async function activeTab() { const [tab] = await chrome.tabs.query({ active: true, currentWindow: true }); return tab; }
function render() {
  const query = $('search').value.toLowerCase();
  const filtered = slides.filter(s => `${s.title} ${s.subject}`.toLowerCase().includes(query));
  $('count').textContent = `${slides.length} discovered`;
  $('selectedCount').textContent = `${selected.size} selected`;
  $('list').innerHTML = '';
  if (!filtered.length) {
    $('empty').hidden = false;
    $('empty').textContent = slides.length ? 'No slides match your search.' : 'No slides found yet. Sign in to PESU Academy, open a course or materials page, then click Scan page.';
  } else {
    $('empty').hidden = true;
    const groups = new Map();
    filtered.forEach(s => { if (!groups.has(s.subject)) groups.set(s.subject, []); groups.get(s.subject).push(s); });
    for (const [subject, items] of groups) {
      const heading = document.createElement('div'); heading.className = 'group-title'; heading.textContent = `${subject} · ${items.length}`; $('list').append(heading);
      items.forEach(slide => {
        const row = document.createElement('label'); row.className = 'slide';
        const cb = document.createElement('input'); cb.type = 'checkbox'; cb.checked = selected.has(slide.url);
        cb.addEventListener('change', () => { cb.checked ? selected.add(slide.url) : selected.delete(slide.url); renderCounts(); });
        const info = document.createElement('span'); info.className = 'slide-info';
        const title = document.createElement('span'); title.className = 'slide-title'; title.textContent = slide.title;
        const meta = document.createElement('span'); meta.className = 'slide-meta'; meta.textContent = new URL(slide.url).pathname.split('/').pop();
        info.append(title, meta); row.append(cb, info); $('list').append(row);
      });
    }
  }
  renderCounts();
}
function renderCounts() { $('selectedCount').textContent = `${selected.size} selected`; $('merge').disabled = selected.size === 0; $('download').disabled = selected.size === 0; }
function chosen() { return slides.filter(s => selected.has(s.url)); }
function notify(message, bad = false) { $('message').textContent = message; $('message').className = bad ? 'message error' : 'message'; }
async function scan() {
  const tab = await activeTab();
  if (!tab?.id || !tab.url?.includes('pesuacademy.com/Academy')) return notify('Open a PESU Academy page first.', true);
  try {
    await chrome.tabs.sendMessage(tab.id, { type: 'SCAN_NOW' });
    setTimeout(load, 300);
    notify('Page scanned. New PDF links have been added.');
  } catch { notify('Refresh the PESU Academy tab, then try scanning again.', true); }
}
$('scan').addEventListener('click', scan);
$('search').addEventListener('input', render);
$('selectAll').addEventListener('click', () => { slides.forEach(s => selected.add(s.url)); render(); });
$('clear').addEventListener('click', () => { selected.clear(); render(); });
$('download').addEventListener('click', async () => {
  try { const r = await chrome.runtime.sendMessage({ type: 'DOWNLOAD_SLIDES', slides: chosen() }); if (!r?.ok) throw new Error(r?.error); notify(`Started ${r.ids.length} download(s).`); }
  catch (e) { notify(e.message, true); }
});
$('merge').addEventListener('click', async () => {
  const items = chosen();
  if (items.length < 1) return;
  $('merge').disabled = true; notify('Fetching PDFs and merging them in the selected order…');
  try { const r = await chrome.runtime.sendMessage({ type: 'MERGE_SLIDES', slides: items, filename: 'PESU-Merged-Slides' }); if (!r?.ok) throw new Error(r?.error); notify('Merged PDF created. Check your downloads.'); }
  catch (e) { notify(e.message, true); }
  finally { renderCounts(); }
});
chrome.storage.onChanged.addListener((changes, area) => { if (area === 'local' && changes[KEY]) load(); });
load();
