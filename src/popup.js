const KEY = 'pesu_discovered_slides';
let slides = [];
let selected = new Set();
const $ = id => document.getElementById(id);

async function load() {
  const data = await chrome.storage.local.get(KEY);
  slides = data[KEY] || [];
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  const onPESU = tab?.url?.includes('pesuacademy.com/Academy');
  $('connection').textContent = onPESU ? 'PESU Academy tab detected' : 'Open PESU Academy to discover slides';
  $('connection').className = onPESU ? 'status good' : 'status';
  render();
}

function render() {
  const query = $('search').value.toLowerCase();
  const filtered = slides.filter(s => `${s.title} ${s.subject} ${s.unit} ${s.className}`.toLowerCase().includes(query));
  $('count').textContent = `${slides.length} discovered`;
  $('selectedCount').textContent = `${selected.size} selected`;
  $('list').innerHTML = '';
  if (!filtered.length) {
    $('empty').hidden = false;
    $('empty').textContent = slides.length ? 'No slides match your search.' : 'No PDFs captured yet. Open a PESU slide in its viewer, wait for it to load, then refresh this list.';
  } else {
    $('empty').hidden = true;
    const groups = new Map();
    filtered.forEach(slide => {
      const group = [slide.subject, slide.unit].filter(Boolean).join(' · ') || 'PESU Course';
      if (!groups.has(group)) groups.set(group, []);
      groups.get(group).push(slide);
    });
    for (const [group, items] of groups) {
      const heading = document.createElement('div'); heading.className = 'group-title'; heading.textContent = `${group} · ${items.length}`; $('list').append(heading);
      items.forEach(slide => {
        const row = document.createElement('label'); row.className = 'slide';
        const cb = document.createElement('input'); cb.type = 'checkbox'; cb.checked = selected.has(slide.id);
        cb.addEventListener('change', () => { cb.checked ? selected.add(slide.id) : selected.delete(slide.id); renderCounts(); });
        const info = document.createElement('span'); info.className = 'slide-info';
        const title = document.createElement('span'); title.className = 'slide-title'; title.textContent = slide.title;
        const meta = document.createElement('span'); meta.className = 'slide-meta'; meta.textContent = [slide.className, slide.courseCode, 'PESU PDF'].filter(Boolean).join(' · ');
        info.append(title, meta); row.append(cb, info); $('list').append(row);
      });
    }
  }
  renderCounts();
}

function renderCounts() {
  $('selectedCount').textContent = `${selected.size} selected`;
  $('merge').disabled = selected.size === 0;
  $('download').disabled = selected.size === 0;
}
function chosen() { return slides.filter(slide => selected.has(slide.id)); }
function notify(message, bad = false) { $('message').textContent = message; $('message').className = bad ? 'message error' : 'message'; }

async function scan() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.id || !tab.url?.includes('pesuacademy.com/Academy')) return notify('Open a PESU Academy page first.', true);
  try {
    await chrome.tabs.sendMessage(tab.id, { type: 'SCAN_NOW' });
    await load();
    notify('Page context refreshed. Open/click the slide viewer to capture its PDF request; then click Refresh list.');
  } catch {
    notify('Refresh the PESU Academy tab, then try again.', true);
  }
}

$('scan').addEventListener('click', scan);
$('refresh').addEventListener('click', load);
$('search').addEventListener('input', render);
$('selectAll').addEventListener('click', () => { slides.forEach(s => selected.add(s.id)); render(); });
$('clear').addEventListener('click', () => { selected.clear(); render(); });
$('download').addEventListener('click', async () => {
  try {
    const result = await chrome.runtime.sendMessage({ type: 'DOWNLOAD_SLIDES', slides: chosen() });
    if (!result?.ok) throw new Error(result?.error);
    notify(`Started ${result.ids.length} download(s).`);
  } catch (error) { notify(error.message, true); }
});
$('merge').addEventListener('click', async () => {
  const items = chosen();
  if (!items.length) return;
  $('merge').disabled = true;
  notify('Fetching PDFs and merging them in the displayed order…');
  try {
    const result = await chrome.runtime.sendMessage({ type: 'MERGE_SLIDES', slides: items, filename: 'PESU-Merged-Slides' });
    if (!result?.ok) throw new Error(result?.error);
    notify('Merged PDF created. Check your downloads.');
  } catch (error) { notify(error.message, true); }
  finally { renderCounts(); }
});

chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'local' && changes[KEY]) load();
});
chrome.runtime.onMessage.addListener(message => {
  if (message?.type === 'SLIDES_UPDATED') load();
});
load();
