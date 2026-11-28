const KEY='pesu_discovered_slides', COLLAPSED='pesu_results_collapsed';
let slides=[],selected=new Set(),collapsed=false;
const $=id=>document.getElementById(id);
async function load(){
 const data=await chrome.storage.local.get([KEY,COLLAPSED]);
 slides=data[KEY]||[];collapsed=!!data[COLLAPSED];
 const [tab]=await chrome.tabs.query({active:true,currentWindow:true});
 const onPESU=tab?.url?.includes('pesuacademy.com/Academy');
 $('connection').textContent=onPESU?'PESU Academy tab detected':'Open PESU Academy to discover slides';
 $('connection').className=onPESU?'status good':'status';
 $('results').hidden=collapsed;$('collapse').textContent=collapsed?'Expand':'Collapse';
 render();
}
function render(){
 const query=$('search').value.toLowerCase();
 const filtered=slides.filter(s=>`${s.title} ${s.subject} ${s.unit} ${s.className}`.toLowerCase().includes(query));
 $('count').textContent=`${slides.length} discovered`;$('list').innerHTML='';
 if(!filtered.length){$('empty').hidden=false;$('empty').textContent=slides.length?'No slides match your search.':'No PDFs captured yet. Open a PESU course unit and scan it.';}
 else{
  $('empty').hidden=true;const groups=new Map();
  filtered.forEach(s=>{const group=[s.subject,s.unit].filter(Boolean).join(' · ')||'PESU Course';if(!groups.has(group))groups.set(group,[]);groups.get(group).push(s)});
  for(const [group,items] of groups){
   const h=document.createElement('div');h.className='group-title';h.textContent=`${group} · ${items.length}`;$('list').append(h);
   items.forEach(s=>{
    const row=document.createElement('label');row.className='slide';
    const cb=document.createElement('input');cb.type='checkbox';cb.checked=selected.has(s.id);
    cb.addEventListener('change',()=>{cb.checked?selected.add(s.id):selected.delete(s.id);renderCounts()});
    const info=document.createElement('span');info.className='slide-info';
    const title=document.createElement('span');title.className='slide-title';title.textContent=s.title;
    const meta=document.createElement('span');meta.className='slide-meta';meta.textContent=[s.className,s.courseCode,'PESU PDF'].filter(Boolean).join(' · ');
    info.append(title,meta);row.append(cb,info);$('list').append(row);
   });
  }
 }
 renderCounts();
}
function renderCounts(){$('selectedCount').textContent=`${selected.size} selected`;$('merge').disabled=!selected.size;$('download').disabled=!selected.size}
const chosen=()=>slides.filter(s=>selected.has(s.id));
function notify(msg,bad=false){$('message').textContent=msg;$('message').className=bad?'message error':'message'}
async function scan(){
 const [tab]=await chrome.tabs.query({active:true,currentWindow:true});
 if(!tab?.id||!tab.url?.includes('pesuacademy.com/Academy'))return notify('Open a PESU Academy Course Units page first.',true);
 $('scan').disabled=true;$('scan').textContent='Scanning unit…';notify('Opening each class and capturing its slide PDFs. Keep the PESU tab open.');
 try{
  const result=await chrome.tabs.sendMessage(tab.id,{type:'SCAN_ACTIVE_UNIT'});
  if(!result?.ok)throw new Error(result?.error||'Unit scan failed.');
  await load();notify(`Finished scanning ${result.classes} classes. Opened ${result.opened} slide viewer(s). Click Refresh if some PDFs are still loading.`);
 }catch(e){notify(e.message||'Refresh the PESU tab and try again.',true)}
 finally{$('scan').disabled=false;$('scan').textContent='↻ Scan this unit'}
}
$('scan').addEventListener('click',scan);
$('refresh').addEventListener('click',load);
$('search').addEventListener('input',render);
$('selectAll').addEventListener('click',()=>{slides.forEach(s=>selected.add(s.id));render()});
$('clearSelection').addEventListener('click',()=>{selected.clear();render()});
$('collapse').addEventListener('click',async()=>{collapsed=!collapsed;$('results').hidden=collapsed;$('collapse').textContent=collapsed?'Expand':'Collapse';await chrome.storage.local.set({[COLLAPSED]:collapsed})});
$('clearResults').addEventListener('click',async()=>{await chrome.runtime.sendMessage({type:'CLEAR_RESULTS'});selected.clear();await load();notify('Current results cleared. Previously downloaded PDFs are not deleted.')});
$('download').addEventListener('click',async()=>{try{const r=await chrome.runtime.sendMessage({type:'DOWNLOAD_SLIDES',slides:chosen()});if(!r?.ok)throw new Error(r?.error);notify(`Started ${r.ids.length} download(s).`)}catch(e){notify(e.message,true)}});
$('merge').addEventListener('click',async()=>{
 const items=chosen();if(!items.length)return;$('merge').disabled=true;notify('Fetching PDFs and merging in the displayed order…');
 try{const r=await chrome.runtime.sendMessage({type:'MERGE_SLIDES',slides:items,filename:'PESU-Merged-Slides'});if(!r?.ok)throw new Error(r?.error);notify('Merged PDF created. Check Downloads.')}
 catch(e){notify(e.message,true)}finally{renderCounts()}
});
chrome.storage.onChanged.addListener((changes,area)=>{if(area==='local'&&(changes[KEY]||changes[COLLAPSED]))load()});
chrome.runtime.onMessage.addListener(m=>{if(m?.type==='SLIDES_UPDATED')load()});
load();