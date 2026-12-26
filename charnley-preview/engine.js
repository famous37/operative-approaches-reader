
// Preview: prepare adjacent PDF pages but never retain a queue of rendered canvases.
let warmTimer=0,warmGeneration=0,direction=1;
const warmed=new Map();
function stopWarm(){clearTimeout(warmTimer);warmGeneration++}
function warm(n){
  stopWarm();
  if(document.hidden||navigator.connection?.saveData||/2g/.test(navigator.connection?.effectiveType||''))return;
  const epoch=warmGeneration;
  warmTimer=setTimeout(async()=>{
    if(epoch!==warmGeneration||active?.n!==n||document.hidden)return;
    const index=await config();
    const limit=navigator.deviceMemory&&navigator.deviceMemory<=2?1:2;
    for(const [id,p] of warmed){
      if(Math.abs(id-n)>2){warmed.delete(id);try{p.cleanup()}catch{}}
    }
    for(const k of [n+direction,n-direction].slice(0,limit)){
      if(epoch!==warmGeneration||document.hidden||active?.n!==n)break;
      const c=index.chunks.find(x=>k>=x.first&&k<=x.last);
      if(!c||warmed.has(k))continue;
      if(c.url!==active.url&&(!navigator.onLine||navigator.connection?.effectiveType==='3g'||k!==n+direction))continue;
      try{
        if(!docs.has(c.url)&&docs.size>=2){
          const unused=[...docs.keys()].find(x=>x!==active.url);
          if(unused){const e=docs.get(unused);docs.delete(unused);dispose(e)}
        }
        const doc=await getDoc(c,index);
        if(epoch!==warmGeneration)break;
        const pg=await doc.getPage(k-c.first+1);
        if(epoch!==warmGeneration)break;
        warmed.set(k,pg);
        if(k===n+direction&&limit>1)await pg.getOperatorList();
      }catch{warmed.delete(k)}
    }
  },260)
}
async function detail(n,rect,canvas,width,height){
 if(!active||active.n!==n)return;
 const page=active.page,w=rect[2]-rect[0],h=rect[3]-rect[1];
 const scale=Math.min(6,Math.max(2,Math.min(width/w,height/h)*Math.min(2.5,devicePixelRatio||1)*1.7),Math.sqrt(7500000/(w*h)),4096/Math.max(w,h));
 const viewport=page.getViewport({scale,offsetX:-rect[0]*scale,offsetY:-rect[1]*scale});
 canvas.width=Math.ceil(w*scale);canvas.height=Math.ceil(h*scale);
 await page.render({canvasContext:canvas.getContext('2d',{alpha:false}),canvas,viewport,background:'white'}).promise;
}
document.addEventListener('visibilitychange',()=>{if(document.hidden)stopWarm();else if(active)warm(active.n)});

