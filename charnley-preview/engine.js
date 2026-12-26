// Each render has one owner. Visible pages, adjacent pages and warm-up share the
// same promise and canvas. Eviction drops only our reference, never live pixels.
const frames=new Map(),jobs=new Map();
const small=navigator.deviceMemory<=2;
const budget=small?3600000:9600000;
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
    if(docs.size<=3)break;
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
  clearTimeout(timer);clearTimeout(warmTimer);generation++;
  if(focus&&focus!==k)direction=Math.sign(k-focus);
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
function warm(k){
  clearTimeout(warmTimer);
  const token=generation,connection=navigator.connection;
  if(flowing()||zoom>1.01||document.hidden||connection?.saveData||/2g/.test(connection?.effectiveType||''))return;
  warmTimer=setTimeout(async()=>{
    for(const sign of small?[direction]:[direction,-direction]){
      const next=k+sign*stepPage();
      if(!m.pages[next-1])continue;
      if(token!==generation||document.hidden||view.hasAttribute('aria-busy')||zoom>1.01||flowing())return;
      for(const s of pagePlan(next)){
        if(token!==generation||document.hidden||zoom>1.01)return;
        if(cached(s)||s.pixels*s.pixels*s.height/s.width>budget*.60)continue;
        try{
          const index=await config(),c=index.chunks.find(x=>s.k>=x.first&&s.k<=x.last);
          if(token!==generation||document.hidden)return;
          if(!docs.has(c?.url)&&(!navigator.onLine||connection?.effectiveType==='3g'||sign!==direction))continue;
          await request(s);
        }catch{return}
      }
    }
  },140);
}
document.addEventListener('visibilitychange',()=>{
  if(document.hidden){clearTimeout(warmTimer);frames.clear()}
  else if(focus)warm(focus);
});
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
