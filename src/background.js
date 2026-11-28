import { PDFDocument } from 'pdf-lib';

const STORAGE_KEY = 'pesu_discovered_slides';
const contextsByTab = new Map();

chrome.webRequest.onBeforeRequest.addListener((details) => {
  if (details.tabId >= 0) void capturePESUPdf(details);
}, { urls: ['https://files.pesuacademy.com/elearning/*'] });

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message?.type === 'PAGE_CONTEXT' || message?.type === 'CLASS_CONTEXT') {
    const tabId = sender.tab?.id;
    if (Number.isInteger(tabId)) contextsByTab.set(tabId, normalizeContext(message.context, sender.tab?.url));
    sendResponse({ ok: true });
    return;
  }
  if (message?.type === 'GET_SLIDES') {
    chrome.storage.local.get(STORAGE_KEY).then(data => sendResponse({ok:true,slides:data[STORAGE_KEY]||[]}))
      .catch(error=>sendResponse({ok:false,error:error.message}));
    return true;
  }
  if (message?.type === 'CLEAR_RESULTS') {
    chrome.storage.local.set({[STORAGE_KEY]:[]}).then(()=>sendResponse({ok:true}))
      .catch(error=>sendResponse({ok:false,error:error.message}));
    return true;
  }
  if (message?.type === 'DOWNLOAD_SLIDES') {
    (async()=>{
      const ids=[];
      for(const slide of message.slides||[]){
        assertPESUSlide(slide);
        ids.push(await chrome.downloads.download({
          url:slide.url, filename:`PESU Slides/${safe(slide.subject)}/${safe(slide.title)}.pdf`,
          conflictAction:'uniquify', saveAs:false
        }));
      }
      return ids;
    })().then(ids=>sendResponse({ok:true,ids})).catch(error=>sendResponse({ok:false,error:error.message}));
    return true;
  }
  if (message?.type === 'MERGE_SLIDES') {
    (async()=>{
      const output=await PDFDocument.create();
      for(const slide of message.slides||[]){
        assertPESUSlide(slide);
        const response=await fetch(slide.url,{credentials:'omit',redirect:'follow'});
        if(!response.ok) throw new Error(`Could not fetch "${slide.title}" (HTTP ${response.status}). Reopen its PESU viewer and scan again.`);
        const type=response.headers.get('content-type')||'';
        if(!type.toLowerCase().includes('pdf')) throw new Error(`"${slide.title}" did not return a PDF (${type||'unknown'}). Reopen its viewer and scan again.`);
        let source;
        try{source=await PDFDocument.load(await response.arrayBuffer());}
        catch{throw new Error(`"${slide.title}" is not a readable PDF.`);}
        const pages=await output.copyPages(source,source.getPageIndices()); pages.forEach(p=>output.addPage(p));
      }
      const bytes=await output.save();
      const url=`data:application/pdf;base64,${uint8ToBase64(bytes)}`;
      return chrome.downloads.download({url,filename:safe(message.filename||'PESU-Merged-Slides')+'.pdf',saveAs:true});
    })().then(id=>sendResponse({ok:true,id})).catch(error=>sendResponse({ok:false,error:error.message}));
    return true;
  }
});

async function capturePESUPdf(details){
  try{
    const url=new URL(details.url);
    if(url.hostname!=='files.pesuacademy.com'||!url.pathname.startsWith('/elearning/')||!url.pathname.toLowerCase().endsWith('.pdf')) return;
    const context=contextsByTab.get(details.tabId)||{};
    const filename=decodeURIComponent(url.pathname.split('/').pop()||'Lecture PDF');
    const courseCode=url.pathname.split('/').filter(Boolean)[1]||'';
    const generated=filename.replace(/\.pdf$/i,'').replace(/^UE\w+_[\w-]+_/,'').replace(/_/g,' ');
    const id=url.pathname;
    const slide={
      id,url:details.url,title:context.className?`${context.className} — ${generated}`:generated,
      subject:context.subject||courseCode||'PESU Course',unit:context.unit||'',
      className:context.className||'',courseCode,source:'PESU embedded PDF viewer',
      discoveredAt:Date.now(),page:context.page||''
    };
    const data=await chrome.storage.local.get(STORAGE_KEY), current=data[STORAGE_KEY]||[];
    const map=new Map(current.map(item=>[item.id||canonicalPath(item.url),item]));
    map.set(id,{...map.get(id),...slide});
    await chrome.storage.local.set({[STORAGE_KEY]:[...map.values()].slice(-1500)});
    chrome.runtime.sendMessage({type:'SLIDES_UPDATED'}).catch(()=>{});
  }catch(error){console.warn('PESU Slides Merger capture error',error);}
}
function normalizeContext(c={},page=''){
 return {subject:clean(c.subject)||'PESU Course',unit:clean(c.unit),className:clean(c.className),page:page||c.page||''};
}
function assertPESUSlide(slide){
 const u=new URL(slide?.url||'');
 if(u.protocol!=='https:'||u.hostname!=='files.pesuacademy.com'||!u.pathname.startsWith('/elearning/')||!u.pathname.toLowerCase().endsWith('.pdf'))
  throw new Error('Only PDFs delivered from PESU Academy files.pesuacademy.com/elearning can be processed. Scan the slide again.');
}
function canonicalPath(v){try{return new URL(v).pathname}catch{return v}}
function clean(v){return String(v||'').replace(/\s+/g,' ').trim().slice(0,180)}
function safe(v){return String(v||'Slides').replace(/[\\/:*?"<>|]/g,'-').replace(/\s+/g,' ').trim().slice(0,100)||'Slides'}
function uint8ToBase64(bytes){let b='';for(let i=0;i<bytes.length;i+=0x8000)b+=String.fromCharCode(...bytes.subarray(i,i+0x8000));return btoa(b)}
