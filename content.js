(() => {
  if (window.__pesuSlidesMergerLoaded) return;
  window.__pesuSlidesMergerLoaded = true;
  const clean = v => String(v || '').replace(/\s+/g, ' ').trim();

  function visible(el) {
    if (!el) return false;
    const r=el.getBoundingClientRect(), s=getComputedStyle(el);
    return r.width>0 && r.height>0 && s.visibility!=='hidden' && s.display!=='none';
  }
  function pageText(){return clean(document.body?.innerText||'')}
  function readContext(className='') {
    const text=pageText();
    const code=(location.href.match(/\b(UE\w{5,})\b/i)||text.match(/\b(UE\w{5,})\s*:/i)||[])[1]||'';
    const courseMatch=text.match(/\bUE\w{5,}\s*:\s*([^\n]{3,100})/i);
    const subject=clean(courseMatch?.[1]||document.title||'PESU Course');
    const unitEl=[...document.querySelectorAll('a,button,li,[role="tab"],.active')].find(e=>visible(e)&&/^Unit\s*\d+/i.test(clean(e.innerText)));
    const unit=clean(unitEl?.innerText || (text.match(/\bUnit\s*\d+\s*[:\-][^\n]*/i)||[])[0] || '');
    return {subject,courseCode:code,unit,className:clean(className),page:location.href};
  }
  function send(type,context){try{chrome.runtime.sendMessage({type,context})}catch{}}
  function publish(){send('PAGE_CONTEXT',readContext())}

  function findSlidesTable(){
    for(const table of document.querySelectorAll('table')){
      const rows=[...table.querySelectorAll('tr')];
      const header=rows.find(r=>[...r.cells].some(c=>/^Slides$/i.test(clean(c.innerText))));
      if(header){
        const index=[...header.cells].findIndex(c=>/^Slides$/i.test(clean(c.innerText)));
        if(index>=0)return {rows:rows.filter(r=>r!==header&&r.cells.length>index),index};
      }
    }
    return null;
  }
  function interactiveIn(cell){
    return [...cell.querySelectorAll('a,button,[role="button"],[onclick],i,svg,img')].find(visible) || cell;
  }
  function eyeControls(){
    const els=[...document.querySelectorAll('a,button,[role="button"],[title],[aria-label],i,svg,img')].filter(visible);
    return els.filter(el=>{
      const label=clean([el.getAttribute('title'),el.getAttribute('aria-label'),el.getAttribute('alt'),el.innerText,el.className?.baseVal,el.className].join(' ')).toLowerCase();
      return /view|eye|preview|open/.test(label) || /fa-eye|eye|visibility|icon-eye/.test(label);
    });
  }
  const wait=ms=>new Promise(r=>setTimeout(r,ms));
  async function clickAndWait(el){
    if(!el||!visible(el))return false;
    el.click(); await wait(900); return true;
  }
  async function returnToCourseUnits(){
    const crumb=[...document.querySelectorAll('a,button,[role="button"]')].find(e=>visible(e)&&/^Course Units$/i.test(clean(e.innerText)));
    if(crumb){crumb.click();await wait(650);return;}
    if(/studentProfilePESU/i.test(location.href)) return;
    history.back(); await wait(900);
  }
  async function scanUnit(){
    publish();
    const table=findSlidesTable();
    if(!table) throw new Error('Could not find the Course Units table with a Slides column. Open the Course Units tab first.');
    const tasks=table.rows.map(row=>{
      const className=clean(row.cells[0]?.innerText);
      const cell=row.cells[table.index];
      const count=parseInt(clean(cell?.innerText).match(/\d+/)?.[0]||'0',10);
      return {row,className,cell,count};
    }).filter(x=>x.className&&x.count>0&&x.cell);
    if(!tasks.length) throw new Error('No classes with slides were found in the active unit.');
    let opened=0;
    for(const task of tasks){
      send('CLASS_CONTEXT',readContext(task.className));
      await clickAndWait(interactiveIn(task.cell));
      // PESU opens the class's Slides list. Eye/view controls open each PDF.
      await wait(500);
      const controls=eyeControls();
      if(controls.length){
        for(const control of controls){
          send('CLASS_CONTEXT',readContext(task.className));
          await clickAndWait(control);
          opened++;
          await wait(500);
        }
      } else {
        // Some PESU layouts render a PDF directly after clicking the slide count.
        await wait(1000);
      }
      await returnToCourseUnits();
      await wait(350);
    }
    return {classes:tasks.length,opened};
  }

  publish();
  const observer=new MutationObserver(()=>{clearTimeout(window.__pesuCtxTimer);window.__pesuCtxTimer=setTimeout(publish,500)});
  observer.observe(document.documentElement,{childList:true,subtree:true});
  chrome.runtime.onMessage.addListener((msg,_sender,respond)=>{
    if(msg?.type==='SCAN_NOW'){publish();respond({ok:true,context:readContext()});}
    if(msg?.type==='SCAN_ACTIVE_UNIT'){
      scanUnit().then(result=>respond({ok:true,...result})).catch(error=>respond({ok:false,error:error.message}));
      return true;
    }
  });
})();