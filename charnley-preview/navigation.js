// One small, immutable page-to-section index for both seek controls, contents and header.
const chapters=[],byPage=[];
function indexSections(){
  const limit=m.pages.length;
  const items=m.toc.filter(t=>t.level===1&&Number.isInteger(t.page)&&t.page>1&&t.page<=limit)
    .sort((a,b)=>a.page-b.page);
  chapters.push({page:1,title:'Обкладинка'});
  for(const item of items)if(item.page!==chapters.at(-1).page)chapters.push(item);
  let i=0,last=-1;
  const gaps=[];
  for(let p=1;p<=limit;p++){
    if(chapters[i+1]?.page===p)i++;
    byPage[p]=i;
    // Separate chapters by fine cuts in the track. Avoid crowded front matter.
    if(p!==chapters[i].page||!/^(\d+[aа]?)$/iu.test(m.pages[p-1].label))continue;
    const pct=(p-1)*100/(limit-1);
    if(pct-last<2.1||pct>98.7)continue;
    last=pct;
    gaps.push('transparent calc('+pct+'% - 1px),var(--surface) calc('+pct+'% - 1px) calc('+pct+'% + 1px),transparent calc('+pct+'% + 1px)');
  }
  if(gaps.length)uiProgress.style.setProperty('--cuts','linear-gradient(to right,'+gaps.join(',')+')');
}
function sectionName(p){return chapters[byPage[p]]?.title||'Обкладинка'}
// Titles already occupy the left column. Use the leaf number for unnumbered pages.
function pageReference(p){
  const label=pageName(p);
  return label.startsWith('с. ')?label:'Арк. '+p;
}
function seekLabel(p){
  const title=sectionName(p),label=pageName(p);
  return (title===label?'':title+', ')+label+', аркуш '+p+' із '+m.pages.length;
}
// One visible thumbnail at a time. Do not start PDF jobs or alter the current page while seeking.
const miniature=(()=>{
 let ticket=null;
 function clear(el){
   if(!ticket||(el&&el!==ticket.el))return;
   const pending=ticket;ticket=null;
   clearTimeout(pending.timer);
   pending.image?.remove();
   if(pending.image&&!pending.image.complete)pending.image.removeAttribute('src');
   pending.el.classList.remove('withMini');
 }
 function queue(el,p){
   if(ticket?.el===el&&ticket.p===p)return;
   clear();
   const task={el,p};ticket=task;
   task.timer=setTimeout(()=>{
     if(ticket!==task||document.hidden)return;
     const image=new Image();task.image=image;
     image.alt='';image.decoding='async';image.fetchPriority='low';image.className='miniPage';
     image.onload=()=>{
       if(ticket!==task||document.hidden||el.hidden)return;
       el.prepend(image);el.classList.add('withMini');
     };
     image.onerror=()=>{if(ticket===task)clear()};
     image.src='mini/'+p+'.webp';
   },240);
 }
 document.addEventListener('visibilitychange',()=>{if(document.hidden)clear()});
 return {queue,clear};
})();
function makeHint(el){
  el.innerHTML='<strong></strong><div><span></span><small></small></div>';
  const chapter=el.querySelector('strong'),label=el.querySelector('span'),total=el.querySelector('small');
  let previous=0;
  return p=>{
    if(previous===p)return;
    previous=p;
    const printed=pageName(p),section=sectionName(p),numbered=/^с\. \d/.test(printed);
    const name=numbered?section:printed;
    if(chapter.textContent!==name)chapter.textContent=name;
    label.textContent=numbered?printed:'';
    total.textContent='Арк. '+p+' / '+m.pages.length;
  };
}
const showPageHint=makeHint(hint);
let hintFrame=0,hintPage=0,seekPointer=null,hoverRect=null;
function queueHint(p){
  hintPage=p;
  if(hintFrame)return;
  hintFrame=requestAnimationFrame(()=>{
    hintFrame=0;
    if(scrubbing)paintTrack(hintPage);
    showPageHint(hintPage);
    hint.hidden=false;miniature.queue(hint,hintPage);
  });
}
function hideHint(){
  cancelAnimationFrame(hintFrame);hintFrame=0;hint.hidden=true;miniature.clear(hint);
}
function cancelSeek(){
  seekPointer=null;hoverRect=null;hideHint();
  if(scrubbing){
    scrubbing=false;uiProgress.value=n;paintTrack(n);waitForReading();
  }
}
function commitSeek(p){
  if(!m)return;
  seekPointer=null;scrubbing=false;hideHint();
  uiProgress.value=p;paintTrack(p);
  if(Math.abs(n-p)>stepPage())rememberJump(p);
  if(n!==p)show(p);else waitForReading();
}
uiProgress.addEventListener('pointerdown',e=>{
  if(!m||e.button!==0||!e.isPrimary)return;
  stopScrollTween();
  seekPointer=e.pointerId;
  scrubbing=true;
  queueHint(uiProgress.valueAsNumber);
});
uiProgress.oninput=()=>{
  scrubbing=true;
  queueHint(uiProgress.valueAsNumber);
};
uiProgress.onchange=()=>{if(scrubbing)commitSeek(uiProgress.valueAsNumber)};
window.addEventListener('pointerup',e=>{
  if(e.pointerId!==seekPointer)return;
  // A press without a value change has no native change event.
  if(scrubbing)commitSeek(uiProgress.valueAsNumber);
},true);
window.addEventListener('pointercancel',e=>{if(e.pointerId===seekPointer)cancelSeek()},true);
for(const type of ['blur','pagehide','resize'])window.addEventListener(type,cancelSeek);
uiProgress.onblur=cancelSeek;
uiProgress.addEventListener('pointerleave',()=>{
  hoverRect=null;
  if(!scrubbing)hideHint();
});
uiProgress.addEventListener('pointermove',e=>{
  if(!m||e.buttons||scrubbing||e.pointerType!=='mouse')return;
  hoverRect??=uiProgress.getBoundingClientRect();
  const u=clampUnit((e.clientX-hoverRect.left-2.5)/Math.max(1,hoverRect.width-5));
  queueHint(1+Math.round(u*(m.pages.length-1)));
});
uiProgress.addEventListener('keydown',e=>{
  if(!m||!e.shiftKey||e.altKey||e.metaKey||e.ctrlKey||!['ArrowLeft','ArrowRight'].includes(e.key))return;
  e.preventDefault();
  const i=byPage[n]+(e.key==='ArrowLeft'?-1:1);
  if(chapters[i])commitSeek(chapters[i].page);
});

