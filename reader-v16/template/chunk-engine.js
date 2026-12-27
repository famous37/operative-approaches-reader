/* PDF.js renders source PDF pages at the current scale. No static page image is loaded. */
(() => {
'use strict';
const root=new URL('.',location.href);
const docs=new Map();
// The December design refresh preserves page identities across all three sites.
// During deployment accept a block with its live, verified partition receipt;
// the published master PDF remains private.
const allowedSource=new Set(['1ceac049c283761b29aabd5cdc2cf1b64e7f559ec9f8272c85d21283a21a8dfa']);
async function verifiedLength(c,bytes){
  if(bytes.length===c.bytes)return true;
  const readyURL=new URL('../ready.json',new URL(c.url,root));
  const response=await fetch(readyURL,{cache:'reload'});
  if(!response.ok)return false;
  const ready=await response.json();
  const row=ready.chunks?.find(x=>x.first===c.first&&x.last===c.last);
  return allowedSource.has(ready.source_sha256)&&row?.bytes===bytes.length;
}
let configPromise,enginePromise;
const config=()=>configPromise??=fetch(new URL('chunks.json',root),{cache:'no-cache'}).then(r=>{if(!r.ok)throw Error('PDF index '+r.status);return r.json()}).catch(e=>{configPromise=null;throw e});
const engine=()=>enginePromise??=import(new URL('../../_pdfjs/build/pdf.mjs',root).href).then(pdf=>{
  pdf.GlobalWorkerOptions.workerSrc=new URL('../../_pdfjs/build/pdf.worker.mjs',root).href;
  return pdf;
}).catch(e=>{enginePromise=null;throw e});
async function dispose(entry){
  if(!entry)return;
  try{await entry.loading?.destroy();}catch{}
}
async function getDoc(c,index){
  let entry=docs.get(c.url);
  if(!entry){
    entry={loading:null,promise:null};
    docs.set(c.url,entry);
    entry.promise=(async()=>{
      const pdf=await engine();
      let failure;
      for(let attempt=0;attempt<2;attempt++){
        try{
          // Read only this small block as verified bytes. Avoid the interaction
          // between PDF.js streaming and browser HTTP cache on repeat visits.
          const response=await fetch(new URL(c.url,root),{cache:attempt?'reload':'no-cache'});
          if(!response.ok)throw Error('PDF block HTTP '+response.status);
          const bytes=new Uint8Array(await response.arrayBuffer());
          if(String.fromCharCode(...bytes.subarray(0,5))!=='%PDF-'||!(await verifiedLength(c,bytes)))throw Error('Incomplete PDF block '+c.url+' ('+bytes.length+' bytes)');
          // Keep parsing in the PDF worker, but use the mature main-thread canvas
          // renderer. Avoid separate renderer-worker lifetime races on reload.
          const options={data:bytes,password:'',cMapPacked:true,isEvalSupported:false,
            disableWorkerRendering:true,isOffscreenCanvasSupported:false,
            isImageDecoderSupported:false,useWorkerFetch:false,enableHWA:false};
          if(attempt)options.useWasm=false;
          for(const [key,path] of Object.entries(index.assets||{}))options[key]=new URL(path,root).href;
          entry.loading=pdf.getDocument(options);
          const d=await entry.loading.promise;
          if(d.numPages!==c.last-c.first+1)throw Error('Incorrect page coverage '+c.url);
          return d;
        }catch(error){
          failure=error;
          console.warn('PDF block attempt '+(attempt+1),c.url,error);
          await dispose(entry);entry.loading=null;
        }
      }
      throw failure;
    })();
    entry.promise.catch(()=>{if(docs.get(c.url)===entry)docs.delete(c.url)});
  }
  docs.delete(c.url);docs.set(c.url,entry);
  return entry.promise;
}
// Each render has one owner. Visible pages, adjacent pages and warm-up share the
// same promise and canvas. Eviction drops only our reference, never live pixels.
const frames=new Map(),jobs=new Map();
const memory=navigator.deviceMemory||4;
const small=memory<=2;
const budget=small?3600000:memory<=4?7200000:9600000;
let streak=0,lastTurn=0,warmID=0;
function budgetFor(link){
  if(document.hidden||navigator.onLine===false||link?.saveData||/2g/.test(link?.effectiveType||'')||
     (link?.downlink>0&&link.downlink<.65))return null;
  const limited=small||link?.effectiveType==='3g'||(link?.downlink>0&&link.downlink<2)||link?.rtt>500;
  const fast=!limited&&memory>=4&&(link?.effectiveType==='4g'||link?.downlink>=4||!link);
  return {limited,depth:fast&&streak>0?2:1,delay:limited?340:streak>0?85:155};
}
function stopWarm(){
  clearTimeout(warmTimer);warmID++;
}
let timer=0,warmTimer=0,generation=0,focus=0,direction=1;
function spec(k,width,height){
  const limit=zoom>1.01&&!flowing()&&!spread()?12000000:4000000;
  const d=Math.min(devicePixelRatio||1,zoom>1.01?3:2,Math.sqrt(limit/(width*height)),4096/Math.max(width,height));
  const pixels=width*d;
  return {k,width,height,pixels,key:[k,pixels,cropped].join(':')};
}
function cached(s){
  const canvas=frames.get(s.key);
  if(canvas){frames.delete(s.key);frames.set(s.key,canvas)}
  return canvas;
}
function keep(key,canvas){
  frames.set(key,canvas);
  let pixels=0,count=0;
  for(const [id,c] of [...frames].reverse()){
    pixels+=c.width*c.height;
    if(pixels>budget||++count>8)frames.delete(id);
  }
}
function prune(){
  for(const [url,entry] of docs){
    if(docs.size<=(small?2:3))break;
    if([...jobs.values()].some(j=>j.url===url))continue;
    docs.delete(url);dispose(entry);
  }
}
function request(s){
  const hit=cached(s);
  if(hit)return Promise.resolve(hit);
  if(jobs.has(s.key))return jobs.get(s.key).promise;
  const job={k:s.k};
  jobs.set(s.key,job);
  const check=()=>{if(job.stale)throw new DOMException('Superseded','AbortError')};
  job.promise=(async()=>{
    const index=await config();check();
    const c=index.chunks.find(x=>s.k>=x.first&&s.k<=x.last);
    if(!c)throw Error('Missing PDF block');
    job.url=c.url;
    const doc=await getDoc(c,index);check();
    const page=await doc.getPage(s.k-c.first+1);check();
    if(spec(s.k,s.width,s.height).key!==s.key)throw new DOMException('Size changed','AbortError');
    const {viewport,w,h}=renderFrame(page,s.k,s.pixels);
    const canvas=document.createElement('canvas');
    canvas.width=Math.max(1,Math.ceil(w));canvas.height=Math.max(1,Math.ceil(h));
    canvas.setAttribute('aria-hidden','true');canvas.draggable=false;
    const ctx=canvas.getContext('2d',{alpha:false});
    if(!ctx)throw Error('Canvas unavailable');
    job.render=page.render({canvasContext:ctx,canvas,viewport,background:'rgb(255,255,255)'});
    await job.render.promise;check();
    canvas.dataset.frame=s.key;canvas.dataset.rendered=String(s.k);canvas.dataset.pdfScale=String(viewport.scale);
    keep(s.key,canvas);
    return canvas;
  })().finally(()=>{
    if(jobs.get(s.key)===job)jobs.delete(s.key);
    prune();
  });
  return job.promise;
}
function select(k){
  clearTimeout(timer);stopWarm();generation++;
  if(focus&&focus!==k){
    const now=performance.now(),sign=Math.sign(k-focus);
    streak=direction===sign&&Math.abs(k-focus)<=stepPage()&&now-lastTurn<5500?Math.min(2,streak+1):0;
    lastTurn=now;direction=sign;
  }
  focus=k;
  for(const [key,j] of jobs){
    if(j.k===k||spread()&&j.k===k+1||flowing()&&Math.abs(j.k-k)<=2)continue;
    jobs.delete(key);j.stale=true;j.render?.cancel();
  }
}
async function invalidate(k){
  const index=await config(),c=index.chunks.find(x=>k>=x.first&&k<=x.last);
  if(!c)return;
  const entry=docs.get(c.url);
  if(entry&&!([...jobs.values()].some(j=>j.url===c.url))){
    docs.delete(c.url);await dispose(entry);
  }
}
function mount(canvas){
  const old=document.getElementById('pageSurface');
  if(old===canvas)return;
  old.removeAttribute('id');delete old.dataset.pdfPage;
  canvas.id='pageSurface';canvas.dataset.pdfPage=canvas.dataset.rendered;
  old.replaceWith(canvas);
}
function schedule(k){
  clearTimeout(timer);
  timer=setTimeout(async()=>{
    if(k!==n||paper.hidden||document.hidden||view.hasAttribute('aria-busy'))return;
    const s=spec(k,paper.clientWidth,paper.clientHeight),token=generation;
    if($('pageSurface').dataset.frame===s.key)return;
    try{
      const canvas=await request(s);
      if(token===generation&&k===n&&s.key===spec(k,paper.clientWidth,paper.clientHeight).key)mount(canvas);
    }catch(e){if(e.name!=='RenderingCancelledException'&&e.name!=='AbortError')console.warn('Page resize',e)}
  },110);
}
// Give the live page priority. Check again after each await so a turn, pinch, or a
// change to data-saving mode never starts a second chain of speculative requests.
function warm(k){
  stopWarm();
  const initial=budgetFor(navigator.connection);
  if(!initial||zoom>1.01||!m||paper.hidden)return;
  const ticket=warmID,token=generation;
  const active=()=>ticket===warmID&&token===generation&&k===n&&zoom<=1.01&&
    !scrubbing&&!edgeSeek.active&&!document.hidden&&!view.hasAttribute('aria-busy')&&
    !paper.hidden&&!scrollTween&&!view.dataset.preparing&&budgetFor(navigator.connection);
  const run=async()=>{
    const budgetNow=active();
    if(!budgetNow)return;
    try{
      const index=await config();
      if(!active())return;
      const offsets=[];
      if(flowing()){
        // The visible strip already owns adjacent canvases. Prepare only the next one beyond it.
        if(budgetNow.limited||!positions[k-1])return;
        const reach=Math.min(3,Math.max(1,Math.ceil(view.clientHeight/positions[k-1].height)));
        offsets.push((reach+1)*direction);
      }else{
        for(let i=1;i<=budgetNow.depth;i++)offsets.push(i*direction*stepPage());
        if(!budgetNow.limited&&!streak)offsets.push(-direction*stepPage());
      }
      let remaining=budget;
      for(const c of stage.querySelectorAll('canvas[data-rendered]'))remaining-=c.width*c.height;
      for(const offset of offsets){
        const next=k+offset;
        if(!m.pages[next-1])continue;
        if(!active())return;
        for(const s of pagePlan(next)){
          const state=active();
          if(!state)return;
          const cost=Math.ceil(s.pixels)*Math.ceil(s.pixels*s.height/s.width);
          if(cost>remaining||cost>budget*.55)return;
          const block=index.chunks.find(c=>s.k>=c.first&&s.k<=c.last);
          if(!block||(!docs.has(block.url)&&(state.limited||Math.sign(offset)!==direction||Math.abs(offset)>stepPage())))continue;
          remaining-=cost;
          if(cached(s)||jobs.has(s.key))continue;
          await request(s);
        }
      }
    }catch{/* A speculative miss is retried normally when the reader visits the page. */}
  };
  warmTimer=setTimeout(()=>{
    if(!active())return;
    if(window.requestIdleCallback)window.requestIdleCallback(run,{timeout:400});
    else void run();
  },flowing()?Math.max(220,initial.delay):initial.delay);
}
document.addEventListener('visibilitychange',()=>{
  if(document.hidden){stopWarm();frames.clear()}
  else if(focus)warm(focus);
});
navigator.connection?.addEventListener?.('change',()=>{if(focus)warm(focus)});
window.addEventListener('offline',stopWarm);
function renderFrame(page,k,pixels){
  const frame=pageFrames[k-1];
  if(!cropped||!m.pages[k-1].crop){
    const base=page.getViewport({scale:1});
    const viewport=page.getViewport({scale:pixels/base.width});
    return {viewport,w:viewport.width,h:viewport.height};
  }
  const scale=pixels/frame.width;
  const viewport=page.getViewport({scale,offsetX:-frame.x*scale,offsetY:-frame.y*scale});
  return {viewport,w:pixels,h:frame.height*scale};
}
window.aoNative={spec,cached,request,select,mount,schedule,warm,invalidate};
})();
