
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
    const index=await config().catch(()=>null);if(!index)return;
    const limit=navigator.deviceMemory&&navigator.deviceMemory<=2?1:navigator.deviceMemory>=8?3:2;
    for(const [id,p] of warmed){
      if(Math.abs(id-n)>2){warmed.delete(id);try{p.cleanup()}catch{}}
    }
    for(const k of [n+direction,n-direction,n+2*direction].slice(0,limit)){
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
document.addEventListener('visibilitychange',()=>{if(document.hidden)stopWarm();else if(active)warm(active.n)});


async function neighbor(k,canvas,width,height){
  const index=await config(),c=index.chunks.find(x=>k>=x.first&&k<=x.last);
  if(!c||!active||!canvas.isConnected)return;
  const doc=await getDoc(c,index);
  if(!canvas.isConnected)return;
  const page=await doc.getPage(k-c.first+1);
  if(!canvas.isConnected)return;
  const g=m.pages[k-1],density=Math.min(devicePixelRatio||1,2,Math.sqrt(4000000/(width*height)),4096/Math.max(width,height));
  const scale=width*density/g.width;
  const viewport=page.getViewport({scale,offsetX:-g.x*scale,offsetY:-g.y*scale});
  canvas.width=Math.ceil(width*density);canvas.height=Math.ceil(height*density);
  await page.render({canvasContext:canvas.getContext('2d',{alpha:false}),canvas,viewport,background:'white'}).promise;
  canvas.dataset.rendered=String(k);
}

