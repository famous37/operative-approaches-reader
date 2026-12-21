'use strict';
// Enhancement layer; reader.js retains all manifest, links, search and storage behavior.
const uiProgress=$('progress'),hint=$('pageHint');let jumps=[],scrubbing=false;
const coreControls=controls;controls=function(){coreControls();$('quickSearch').disabled=!m;uiProgress.disabled=!m;if(!m)return;uiProgress.max=m.pages.length;if(!scrubbing)uiProgress.value=n;uiProgress.setAttribute('aria-valuetext','Сторінка '+n+' із '+m.pages.length);$('backJump').disabled=!jumps.length};
const stage=$('stage');
const clampUnit=x=>Math.max(0,Math.min(1,x));
let fitted=null;
function updateFitControl(){
  const b=$('fit'),height=fitMode==='height';
  $('zoomValue').textContent=Math.round(zoom*100)+'%';
  b.querySelector('use').setAttribute('href',height?'#i-page':'#i-fit');
  const action=Math.abs(zoom-1)>.001?'Скинути масштаб':height?'Вписати за шириною':'Вписати всю сторінку';
  b.title=action+' · '+(height?'Уся сторінка':'За шириною')+' · '+Math.round(zoom*100)+'%';
  b.setAttribute('aria-label',b.title);
  b.setAttribute('aria-pressed',String(height));
}
function centerPageHorizontal(){
  const r=view.getBoundingClientRect(), b=paper.getBoundingClientRect();
  view.scrollLeft+=b.left+b.width/2-(r.left+view.clientLeft+view.clientWidth/2);
}
function centerPageStart(){
  centerPageHorizontal();
  view.scrollTop=0;
}
function readAnchor(x,y){
  const b=paper.getBoundingClientRect(),r=view.getBoundingClientRect();
  return {fx:b.width?clampUnit((r.left+view.clientLeft+x-b.left)/b.width):.5,
          fy:b.height?clampUnit((r.top+view.clientTop+y-b.top)/b.height):.5};
}
function restoreAnchor(a,x,y){
  const b=paper.getBoundingClientRect(),r=view.getBoundingClientRect();
  view.scrollLeft+=b.left+a.fx*b.width-(r.left+view.clientLeft+x);
  view.scrollTop+=b.top+a.fy*b.height-(r.top+view.clientTop+y);
}
fit=function(){
  if(!m||paper.hidden)return;
  const p=m.pages[n-1],c=getComputedStyle(view);
  // Measure a real CSS length, including clamp() and viewport-relative units.
  // The inset belongs to the scrollable stage, not the browser's scrollport.
  stage.style.padding='var(--above) var(--page-inset) var(--below)';
  const g=getComputedStyle(stage);
  const pl=parseFloat(g.paddingLeft)||0,pr=parseFloat(g.paddingRight)||0;
  const pt=parseFloat(g.paddingTop)||0,pb=parseFloat(g.paddingBottom)||0;
  const pw=Number(p.width)||img.naturalWidth,ph=Number(p.height)||img.naturalHeight;
  if(!(pw>0&&ph>0))return;
  const old=fitted;
  const same=old&&old.n===n&&old.mode===fitMode&&old.zoom===zoom;
  const resized=same&&(old.cw!==view.clientWidth||old.ch!==view.clientHeight||old.pl!==pl||old.pt!==pt);
  const a=resized?readAnchor(view.clientWidth/2,view.clientHeight/2):null;
  const wasCentered=resized&&Math.abs(a.fx-.5)<.025;
  stage.hidden=false;
  // Layout can change client dimensions when either scrollbar appears. Settle synchronously.
  let cw,ch,w,h,width,height,sw,sh;
  for(let i=0;i<4;i++){
    cw=view.clientWidth;ch=view.clientHeight;
    w=Math.max(1,Math.floor(cw-pl-pr));h=Math.max(1,Math.floor(ch-pt-pb));
    const base=fitMode==='height'?Math.min(w,h*pw/ph):Math.min(w,pw);
    width=Math.max(1,Math.round(base*zoom));height=Math.max(1,Math.round(width*ph/pw));
    sw=Math.max(cw,Math.ceil(width+pl+pr));sh=Math.max(ch,Math.ceil(height+pt+pb));
    stage.style.width=sw+'px';stage.style.height=sh+'px';
    paper.style.width=width+'px';paper.style.height=height+'px';
    img.style.width=width+'px';img.style.height=height+'px';
    img.style.minWidth=width+'px';img.style.maxWidth='none';img.style.aspectRatio='auto';
    if(view.clientWidth===cw&&view.clientHeight===ch)break;
  }
  fitted={n,mode:fitMode,zoom,cw:view.clientWidth,ch:view.clientHeight,pl,pt,sw,sh,width,height};
  if(a){
    restoreAnchor(a,view.clientWidth/2,view.clientHeight/2);
    if(wasCentered)centerPageHorizontal();
  }
  updateFitControl();
  if(!view.hasAttribute('aria-busy'))window.aoNative.schedule(n);
};
function zoomAt(value,x,y){
  if(!m||paper.hidden||!Number.isFinite(value))return;
  const centered=x===undefined||y===undefined;
  if(centered){x=view.clientWidth/2;y=view.clientHeight/2;}
  const a=readAnchor(x,y);
  if(centered)a.fx=.5;
  zoom=Math.max(.75,Math.min(5,value));
  fit();
  restoreAnchor(a,centered?view.clientWidth/2:x,centered?view.clientHeight/2:y);
  if(centered)centerPageHorizontal();
}
$('plus').onclick=()=>zoomAt(zoom*1.25);$('minus').onclick=()=>zoomAt(zoom/1.25);
$('fit').onclick=()=>{
  if(!m)return;
  if(Math.abs(zoom-1)<.001)fitMode=fitMode==='width'?'height':'width';
  zoom=1;fit();centerPageStart();updateFitControl();
};
$('quickSearch').onclick=()=>{panel.showModal();setTab('search');$('search').focus()};
uiProgress.oninput=()=>{scrubbing=true;hint.hidden=false;paintTrack(+uiProgress.value);hint.textContent=pageName(+uiProgress.value)+' · арк. '+uiProgress.value};
uiProgress.onchange=()=>{scrubbing=false;hint.hidden=true;show(Number(uiProgress.value))};
uiProgress.onblur=()=>{if(scrubbing){scrubbing=false;hint.hidden=true;uiProgress.value=n;paintTrack(n)}};
$('page').addEventListener('focus',()=> $('page').select());
function reading(on){revealBars();document.body.classList.toggle('reading',on);$('exitRead').hidden=!on;requestAnimationFrame(()=>{fit();if(!on)$('full').focus({preventScroll:true})})}
$('full').onclick=()=>reading(true);$('exitRead').onclick=()=>reading(false);
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!panel.open&&document.body.classList.contains('reading'))reading(false)});
view.addEventListener('click',e=>{const a=e.target.closest('#links a[href^="#p="]');if(a){jumps.push(n);if(jumps.length>50)jumps.shift()}},true);
$('backJump').onclick=()=>{if(jumps.length){const p=jumps.pop();panel.close();show(p)}};
const baseSetTab=setTab;setTab=function(t){baseSetTab(t);$('entries').scrollTop=0;$('backJump').disabled=!jumps.length};
const baseTheme=$('theme').onclick;$('theme').onclick=()=>{baseTheme();document.querySelector('meta[name=theme-color]').content=document.body.classList.contains('dark')?'#20262e':'#f9fafb'};
document.querySelector('meta[name=theme-color]').content=document.body.classList.contains('dark')?'#20262e':'#f9fafb';
controls();window.addEventListener('resize',()=>requestAnimationFrame(fit));

/* Reading-only presentation: suppress native image actions without blocking navigation. */
{
  const guardStyle=document.createElement('style');
  guardStyle.textContent=`
    #viewport,#paper,#sheet,#pageSurface,#entries{
      -webkit-touch-callout:none;-webkit-user-select:none;user-select:none;
      -webkit-user-drag:none;
    }
    #sheet{pointer-events:none}
    #paper.surface-ready #sheet{opacity:0}
    #pageSurface{position:absolute;inset:0;width:100%;height:100%;z-index:1;
      display:block;pointer-events:auto;touch-action:inherit;background:#fff;
      box-shadow:0 1px 12px #0002}
    #links{z-index:2}
    #search,#page{-webkit-user-select:text;user-select:text;-webkit-touch-callout:default}
  `;
  document.head.append(guardStyle);
  const surface=document.createElement('canvas');
  surface.id='pageSurface';
  surface.hidden=true;
  surface.setAttribute('aria-hidden','true');
  surface.setAttribute('draggable','false');
  paper.insertBefore(surface,$('links'));
  window.aoNative.attach(surface);
  img.src='data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 width=%221%22 height=%221%22/%3E';
  paper.classList.add('surface-ready');
  const editable=t=>t instanceof Element&&!!t.closest('input,textarea,[contenteditable="true"]');
  const suppress=e=>{if(!editable(e.target))e.preventDefault()};
  for(const type of ['contextmenu','dragstart','selectstart','copy','cut']){
    document.addEventListener(type,suppress,{capture:true});
  }
  document.addEventListener('keydown',e=>{
    if(!(e.ctrlKey||e.metaKey))return;
    const k=e.key.toLowerCase();
    if(k==='s'||k==='p'||(!editable(e.target)&&['c','x','a'].includes(k)))e.preventDefault();
  },true);
}

/* App interaction layer: one gesture recognizer, one page transition. */
{
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  let busy=false, lastVisible=0, animation=null;
    show=async function(p){
    if(!m||!Number.isFinite(Number(p)))return;
    const target=Math.max(1,Math.min(m.pages.length,Math.trunc(Number(p))));
    if(target===lastVisible&&!busy&&!paper.hidden){n=target;controls();return}
    resetMotion();const t=++seq;const previous=lastVisible;n=target;busy=true;
    view.classList.add('loading');view.setAttribute('aria-busy','true');
    $('links').replaceChildren();controls();save('page',n);
    history.replaceState(null,'','#p='+n);
    status.hidden=false;status.textContent='Завантаження сторінки '+target+'…';
    if(!paper.hidden)status.classList.add('floating');
    try{
      for(let attempt=0;;attempt++){
        try{
          await window.aoNative.open(target);if(t!==seq)return;
          paper.hidden=false;fit();
          await window.aoNative.draw(target);if(t!==seq)return;
          if(document.querySelector('#pageSurface').dataset.pdfPage!==String(target))throw Error('PDF render not committed');
          break;
        }catch(error){
          if(t!==seq)return;
          if(attempt)throw error;
          console.warn('Retry PDF page',target,error);
          await window.aoNative.invalidate(target);if(t!==seq)return;
        }
      }
      img.alt='Сторінка '+target;
      centerPageStart();status.hidden=true;lastVisible=target;waitForReading();
      if(animation){animation.cancel();animation=null}
      if(!motion.matches&&typeof paper.animate==='function'){
        const offset=previous?Math.sign(target-previous)*Math.min(34,view.clientWidth*.055):0;
        animation=paper.animate([{transform:'translate3d('+offset+'px,0,0)',opacity:.77},{transform:'translate3d(0,0,0)',opacity:1}],{duration:215,easing:'cubic-bezier(.18,.79,.24,1)'});
      }
      links(target,t);
    }catch(error){console.error('PDF page',target,error);if(t===seq){paper.hidden=true;stage.hidden=true;fitted=null;status.hidden=false;status.textContent='Не вдалося завантажити сторінку. Натисніть для повтору.'}}
    finally{if(t===seq){busy=false;status.classList.remove('floating');view.classList.remove('loading');view.removeAttribute('aria-busy')}}
  };
// Shared touch recognizer. Apply the newest position only once per display frame.
const pts=e=>Array.from(e.touches,t=>({x:t.clientX,y:t.clientY}));
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const center=(a,b)=>({x:(a.x+b.x)/2,y:(a.y+b.y)/2});
const linkTarget=e=>!!e.target.closest('a,button,input,#status');
const clock=()=>performance.now();
let g=null,lastTap=null,blocked=0,frame=0,coast=0,zoomFrame=0,clickTimer=0;
function stopKinetics(){
  cancelAnimationFrame(coast);cancelAnimationFrame(zoomFrame);
  cancelAnimationFrame(frame);frame=coast=zoomFrame=0;
  clearTimeout(clickTimer);
}
function resetMotion(){
  stopKinetics();g=lastTap=null;paper.style.translate='';
}
function settle(){
  const from=paper.style.translate;
  paper.style.translate='';
  if(from&&!motion.matches)paper.animate([{translate:from},{translate:'0px'}],{duration:165,easing:'ease-out'});
}
function tapZoom(x,y){
  resetMotion();
  const r=view.getBoundingClientRect(),sx=x-r.left,sy=y-r.top;
  const from=zoom,to=zoom>1.05?1:2;
  const anchor=readAnchor(sx,sy),start=clock();
  function tick(now){
    const t=motion.matches?1:Math.min(1,Math.max(0,(now-start)/190));
    zoom=from+(to-from)*(1-(1-t)**3);
    fit();restoreAnchor(anchor,sx,sy);
    if(t<1)zoomFrame=requestAnimationFrame(tick);
    else {zoomFrame=0;if(to===1)centerPageHorizontal()}
  }
  tick(start);
}
function pinch(a,b){
  const c=center(a,b),r=view.getBoundingClientRect();
  settle();lastTap=null;
  g={type:'pinch',pair:[a,b],dist:Math.max(8,distance(a,b)),startZoom:zoom,
     anchor:readAnchor(c.x-r.left,c.y-r.top)};
}
function renderMove(){
  frame=0;
  if(!g||busy)return;
  if(g.type==='pinch'){
    const [a,b]=g.pair,c=center(a,b),r=view.getBoundingClientRect();
    zoom=Math.max(.75,Math.min(5,g.startZoom*distance(a,b)/g.dist));
    fit();restoreAnchor(g.anchor,c.x-r.left,c.y-r.top);
  }else if(g.type==='pan'){
    view.scrollLeft=g.left+g.origin.x-g.last.x;
    view.scrollTop=g.top+g.origin.y-g.last.y;
  }else if(g.type==='swipe'&&!motion.matches){
    const d=g.last.x-g.origin.x;
    const edge=d>0?n===1:n===m.pages.length;
    paper.style.translate=(edge?10:48)*Math.tanh(d/140)+'px';
  }
}
function flush(){
  if(frame){cancelAnimationFrame(frame);renderMove()}
}
function drift(end){
  if(motion.matches||clock()-end.time>90)return;
  let vx=end.vx,vy=end.vy,at=clock();
  function step(now){
    const dt=Math.min(34,now-at);at=now;
    const decay=Math.exp(-dt/185);
    vx*=decay;vy*=decay;
    const x=view.scrollLeft,y=view.scrollTop;
    view.scrollLeft=x-vx*dt;view.scrollTop=y-vy*dt;
    if((x!==view.scrollLeft||y!==view.scrollTop)&&Math.hypot(vx,vy)>.04)coast=requestAnimationFrame(step);
    else coast=0;
  }
  if(Math.hypot(vx,vy)>.12)coast=requestAnimationFrame(step);
}
function single(pt,type,link=false){
  return {type,origin:pt,last:pt,time:clock(),start:clock(),vx:0,vy:0,link,
    left:view.scrollLeft,top:view.scrollTop,swipe:zoom<=1.01&&view.scrollWidth<=view.clientWidth+3};
}
function startTouch(e){
  e.stopImmediatePropagation();
  flush();stopKinetics();
  if(!m||busy||paper.hidden){g=null;return}
  const p=pts(e);
  if(p.length>=2){e.preventDefault();pinch(...p)}
  else if(p.length===1)g=single(p[0],'pending',linkTarget(e));
}
function moveTouch(e){
  e.stopImmediatePropagation();
  if(!g||busy)return;
  const p=pts(e);
  if(p.length>=2){
    if(g.type!=='pinch')pinch(...p);
    g.pair=p;
  }else if(p.length===1&&g.type!=='pinch'){
    const pt=p[0],dx=pt.x-g.origin.x,dy=pt.y-g.origin.y;
    if(g.type==='pending'){
      if(Math.hypot(dx,dy)<8)return;
      g.type=g.swipe&&Math.abs(dx)>1.45*Math.abs(dy)?'swipe':'pan';
      lastTap=null;
    }
    const now=clock(),dt=Math.max(6,now-g.time);
    const v=(prev,d)=>.4*prev+.6*Math.max(-2.6,Math.min(2.6,d/dt));
    g.vx=v(g.vx,pt.x-g.last.x);g.vy=v(g.vy,pt.y-g.last.y);
    g.last=pt;g.time=now;
  }else return;
  e.preventDefault();hideBars();
  if(!frame)frame=requestAnimationFrame(renderMove);
}
function endTouch(e){
  e.stopImmediatePropagation();
  if(!g)return;
  flush();
  const end=g,p=pts(e),t=e.changedTouches[0];
  if(p.length>=2){pinch(...p);return}
  if(p.length===1){g=single(p[0],'pan');blocked=clock()+300;return}
  g=null;
  if(end.type==='pending'){
    if(end.link||!t||clock()-end.start>400){lastTap=null;blocked=0;return}
    e.preventDefault();blocked=clock()+420;
    const point={x:t.clientX,y:t.clientY,at:clock()};
    if(lastTap&&point.at-lastTap.at<315&&distance(lastTap,point)<34){
      clearTimeout(clickTimer);lastTap=null;hideBars();tapZoom(point.x,point.y)
    }else{
      lastTap=point;clickTimer=setTimeout(()=>{lastTap=null;toggleBars()},315)
    }
    return;
  }
  e.preventDefault();blocked=clock()+320;
  if(end.type==='swipe'){
    const dx=t.clientX-end.origin.x,dy=t.clientY-end.origin.y;
    const flick=Math.abs(dx)>36&&Math.abs(dx)/Math.max(1,clock()-end.start)>.55;
    const change=(flick||Math.abs(dx)>Math.min(95,view.clientWidth*.18))&&Math.abs(dx)>1.45*Math.abs(dy);
    const target=n+(dx<0?1:-1);
    settle();if(change&&target>=1&&target<=m.pages.length)show(target);
  }else if(end.type==='pan')drift(end);
  else if(end.type==='pinch'&&Math.abs(zoom-1)<.04){zoom=1;fit();centerPageHorizontal()}
}
const opts={capture:true,passive:false};
view.addEventListener('touchstart',startTouch,opts);
view.addEventListener('touchmove',moveTouch,opts);
view.addEventListener('touchend',endTouch,opts);
view.addEventListener('touchcancel',e=>{e.stopImmediatePropagation();settle();resetMotion();blocked=clock()+300},opts);
view.addEventListener('click',e=>{
  if(busy||clock()<blocked){e.preventDefault();e.stopImmediatePropagation()}
},true);
view.addEventListener('click',e=>{
  if(linkTarget(e)||e.detail!==1||e.defaultPrevented)return;
  clearTimeout(clickTimer);clickTimer=setTimeout(toggleBars,270)
});
view.addEventListener('dblclick',e=>{
  if(busy||linkTarget(e)||clock()<blocked)return;
  clearTimeout(clickTimer);tapZoom(e.clientX,e.clientY)
});
for(const k of ['gesturestart','gesturechange'])view.addEventListener(k,e=>e.preventDefault(),{passive:false});
document.addEventListener('pointerdown',e=>{if(!view.contains(e.target))resetMotion()},true);
window.addEventListener('blur',resetMotion);
  // Browser back/escape closes the dialog; input interaction remains native.
  panel.addEventListener('click',e=>{if(e.target===panel){const r=panel.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)panel.close()}});
  if(typeof ResizeObserver==='function'){const ro=new ResizeObserver(()=>requestAnimationFrame(fit));ro.observe(view)}
}

/* Desktop and hybrid-device interaction. Touch remains on the tested recognizer. */
{
  let drag=null, suppressMouseClick=0;
  const isBusy=()=>view.hasAttribute('aria-busy');
  const interactive=t=>t instanceof Element && !!t.closest('a,button,input,textarea,select,[contenteditable="true"]');
  const pannable=()=>view.scrollWidth>view.clientWidth+2||view.scrollHeight>view.clientHeight+2;
  const refreshPan=()=>view.classList.toggle('can-pan',pannable());
  if(typeof ResizeObserver==='function'){const r=new ResizeObserver(refreshPan);r.observe(view);r.observe(paper);}
  view.addEventListener('pointerdown',e=>{
    if(e.pointerType!=='mouse'||e.button!==0||interactive(e.target)||!m||isBusy()||paper.hidden||!pannable())return;
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,left:view.scrollLeft,top:view.scrollTop,moved:false};
  });
  view.addEventListener('pointermove',e=>{
    if(!drag||drag.id!==e.pointerId)return;
    if(!(e.buttons&1)){endDrag(e);return;}
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
    if(!drag.moved&&Math.hypot(dx,dy)<5)return;
    if(!drag.moved){drag.moved=true;view.setPointerCapture(e.pointerId);view.classList.add('dragging');}
    view.scrollLeft=drag.left-dx;view.scrollTop=drag.top-dy;e.preventDefault();
  });
  function endDrag(e){
    if(!drag||drag.id!==e.pointerId)return;
    if(drag.moved)suppressMouseClick=performance.now()+300;
    drag=null;view.classList.remove('dragging');
    if(view.hasPointerCapture(e.pointerId))view.releasePointerCapture(e.pointerId);
  }
  for(const type of ['pointerup','pointercancel','lostpointercapture'])view.addEventListener(type,endDrag);
  view.addEventListener('pointerleave',e=>{if(drag&&!drag.moved)endDrag(e)});
  view.addEventListener('click',e=>{if(performance.now()<suppressMouseClick){e.preventDefault();e.stopImmediatePropagation();}},true);
  view.addEventListener('wheel',e=>{
    if(!(e.ctrlKey||e.metaKey)||!m||isBusy()||paper.hidden)return;
    e.preventDefault();
    const r=view.getBoundingClientRect();
    const delta=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?view.clientHeight:1);
    wheelZoom(delta,e.clientX-r.left,e.clientY-r.top);
  },{passive:false});
  document.addEventListener('keydown',e=>{
    if(e.defaultPrevented||!m||panel.open||$('viewSettings').open||(e.target instanceof Element&&!!e.target.closest('input,textarea,select,[contenteditable="true"]'))||e.ctrlKey||e.metaKey||e.altKey||e.isComposing)return;
    const k=e.key;
    let action=null;
    if(k==='+'||k==='=')action=()=>zoomAt(zoom*1.25);
    else if(k==='-'||k==='−')action=()=>zoomAt(zoom/1.25);
    else if(k==='0')action=()=>{zoom=1;fit();centerPageStart()};
    else if(k==='f'||k==='F')action=()=>reading(!document.body.classList.contains('reading'));
    else if(k==='PageDown'||k==='PageUp')action=()=>show(n+(k==='PageDown'?1:-1));
    else if(k==='ArrowLeft'||k==='ArrowRight'){
      const dx=k==='ArrowRight'?1:-1;
      action=()=>{if(view.scrollWidth>view.clientWidth+3)view.scrollLeft+=dx*Math.max(40,view.clientWidth*.15);else show(n+dx)};
    }
    else if(k==='ArrowUp'||k==='ArrowDown')action=()=>{view.scrollTop+=(k==='ArrowDown'?1:-1)*Math.max(40,view.clientHeight*.15)};
    if(action){e.preventDefault();e.stopImmediatePropagation();action();}
  },true);
  $('status').addEventListener('click',()=>{if(!isBusy()&&m&&paper.hidden)show(n)});
}

/* Display adjustments: reversible rendering filters only, independent of book assets. */
{
  const dialog=$('viewSettings'), opener=$('viewSettingsOpen'), close=$('viewSettingsClose');
  const group=$('zoomControls'), dock=$('zoomDock'), bar=document.querySelector('.toolbar');
  const compact=matchMedia('(max-width:600px)');
  const defaults={brightness:100,contrast:100,sharpness:0,saturation:100,warmth:0};
  const presets={
    original:{...defaults},
    text:{...defaults,contrast:115,sharpness:20},
    warm:{...defaults,brightness:95,warmth:25},
    mono:{...defaults,saturation:0}
  };
  const key='operative-reader-display-v1';
  const fields=Object.keys(defaults);
  let values={...defaults};
  function clampField(name,number){
    const input=$('adjust-'+name);
    const v=Number(number);
    return Number.isFinite(v)?Math.min(Number(input.max),Math.max(Number(input.min),v)):defaults[name];
  }
  try{
    const saved=JSON.parse(localStorage.getItem(key)||'null');
    if(saved&&typeof saved==='object')for(const name of fields)if(typeof saved[name]==='number')values[name]=clampField(name,saved[name]);
  }catch{}
  function applyDisplay(persist=false){
    const parts=[];
    const amount=values.sharpness/100;
    const side=-amount,center=1+4*amount;
    $('ao-sharp-kernel').setAttribute('kernelMatrix',[0,side,0,side,center,side,0,side,0].join(' '));
    if(amount)parts.push('url("#ao-sharpen")');
    if(values.brightness!==100)parts.push('brightness('+values.brightness+'%)');
    if(values.contrast!==100)parts.push('contrast('+values.contrast+'%)');
    if(values.saturation!==100)parts.push('saturate('+values.saturation+'%)');
    if(values.warmth)parts.push('sepia('+values.warmth+'%)');
    paper.style.setProperty('--ao-display-filter',parts.join(' ')||'none');
    for(const name of fields){
      const input=$('adjust-'+name);
      input.value=String(values[name]);$('value-'+name).textContent=values[name]+'%';
    }
    for(const b of dialog.querySelectorAll('[data-preset]')){
      const match=fields.every(name=>values[name]===presets[b.dataset.preset][name]);
      b.setAttribute('aria-pressed',String(match));
    }
    if(persist){try{localStorage.setItem(key,JSON.stringify(values))}catch{}}
  }
  for(const name of fields){
    $('adjust-'+name).addEventListener('input',e=>{
      values[name]=clampField(name,e.target.value);
      applyDisplay(true);
    });
  }
  for(const b of dialog.querySelectorAll('[data-preset]'))b.addEventListener('click',()=>{
    values={...presets[b.dataset.preset]};applyDisplay(true);
  });
  $('resetDisplay').addEventListener('click',()=>{values={...defaults};applyDisplay(true)});
  function layoutZoom(){
    if(compact.matches){dock.append(group);$('settingsZoom').hidden=false;}
    else{bar.insertBefore(group,bar.querySelector('.mark-group'));$('settingsZoom').hidden=true;}
  }
  layoutZoom();
  if(compact.addEventListener)compact.addEventListener('change',layoutZoom);
  else compact.addListener(layoutZoom);

  // Some engines restore the scroll position saved by showModal() on close,
  // undoing a zoom performed while the modal was open. Preserve the new
  // reading coordinates independently of dialog focus restoration.
  let readingPosition=null, centerAfterClose=false, session=0;
  function rememberPosition(center=false){
    readingPosition={left:view.scrollLeft,top:view.scrollTop,page:n,zoom};
    centerAfterClose=center;
  }
  function restorePosition(position,center){
    if(!position||position.page!==n||position.zoom!==zoom||paper.hidden)return;
    view.scrollLeft=position.left;
    view.scrollTop=position.top;
    if(center)centerPageHorizontal();
  }
  for(const id of ['minus','plus','fit']){
    $(id).addEventListener('click',()=>{
      if(dialog.open)rememberPosition(true);
    });
  }
  opener.setAttribute('aria-expanded','false');
  opener.addEventListener('click',()=>{
    if(dialog.open)return;
    session++;
    rememberPosition();
    dialog.showModal();opener.setAttribute('aria-expanded','true');close.focus({preventScroll:true});
    restorePosition(readingPosition,false);
  });
  function finishSettings(){
    if(!dialog.open)return;
    const position=readingPosition,center=centerAfterClose;
    dialog.close();
    restorePosition(position,center);
  }
  close.addEventListener('click',finishSettings);
  dialog.addEventListener('cancel',e=>{e.preventDefault();finishSettings()});
  dialog.addEventListener('close',()=>{
    if(dialog.open)return;
    const position=readingPosition,center=centerAfterClose,token=session;
    opener.setAttribute('aria-expanded','false');
    opener.focus({preventScroll:true});
    restorePosition(position,center);
    requestAnimationFrame(()=>{
      if(token===session&&!dialog.open)restorePosition(position,center);
    });
  });
  dialog.addEventListener('click',e=>{
    if(e.target!==dialog)return;
    const r=dialog.getBoundingClientRect();
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)finishSettings();
  });
  applyDisplay();
}

/* Hierarchical TOC. The source manifest remains unchanged. */
{
  const list=$('entries'), input=$('search'), tools=$('tocTools'), locationBox=$('tocLocation');
  let source=null,nodes=[],roots=[],expanded=new Set(),current=null,query='',limit=100,active=false,hasOpened=false;
  const norm=s=>String(s??'').normalize('NFC').toLocaleLowerCase('uk').replace(/[’‘`ʼ]/g,"'").replace(/\s+/g,' ').trim();
  function normalizeEntry(raw,i){
    let title,page,level;
    if(Array.isArray(raw)){
      title=raw.find(v=>typeof v==='string'&&v.trim()&&!/^\d+$/.test(v));
      const nums=raw.filter(v=>typeof v==='number'||typeof v==='string'&&/^\d+$/.test(v)).map(Number);
      // Typical outline tuples: [depth,title,page] or [title,page,depth].
      if(typeof raw[0]==='number'&&typeof raw[1]==='string'){level=Number(raw[0]);page=Number(raw[2]);}
      else{page=nums[0];level=nums[1];}
    }else if(raw&&typeof raw==='object'){
      title=raw.title??raw.text??raw.label??raw.name??raw.t??raw.heading;
      page=raw.page??raw.p??raw.n??raw.pageNumber??raw.page_number??raw.target;
      level=raw.level??raw.depth??raw.l??raw.indent??raw.d;
      if(page&&typeof page==='object')page=page.page??page.p??page.n;
    }
    title=String(title??'').trim();page=Number(page);
    if(!title||!Number.isInteger(page)||page<1||page>m.pages.length)throw Error('Unexpected TOC record '+i+': '+JSON.stringify(raw).slice(0,200));
    const d=level==null||level===''?null:Number(level);
    return {id:i,title,page,level:Number.isFinite(d)?d:null,depth:0,parent:null,children:[],key:norm(title)};
  }
  function ensureTree(){
    if(!m||!Array.isArray(m.toc))return false;
    if(source===m.toc)return nodes.length>0;
    source=m.toc;expanded.clear();hasOpened=false;
    try{
      nodes=source.map(normalizeEntry);
      const levels=nodes.map(x=>x.level).filter(x=>x!==null);
      const explicit=levels.length===nodes.length&&new Set(levels).size>1;
      const stack=[];roots=[];
      for(const node of nodes){
        let d=node.level;
        if(!explicit){
          // Fallback only when the source has no useful outline depth.
          if(/^частина\s+\d+/i.test(node.title))d=0;
          else if(/^\d+\.\d+(?:\.\d+)*\s/.test(node.title))d=node.title.match(/^\d+(?:\.\d+)*/)[0].split('.').length-1;
          else d=stack.length?Math.min(stack.length,3):0;
          if(/^\d+\.\s/.test(node.title))d=stack.findLastIndex(x=>/^\d+\.\d+/.test(x.title))+1;
        }
        while(stack.length&&stack[stack.length-1].level>=d)stack.pop();
        node.level=d;node.parent=stack.at(-1)||null;node.depth=node.parent?node.parent.depth+1:0;
        (node.parent?node.parent.children:roots).push(node);stack.push(node);
      }
      if(!roots.length||!nodes.some(x=>x.children.length))throw Error('No hierarchical TOC detected');
      return true;
    }catch(e){console.error('TOC hierarchy',e);nodes=[];roots=[];return false;}
  }
  function ancestors(node){const arr=[];for(let x=node?.parent;x;x=x.parent)arr.unshift(x);return arr}
  function findCurrent(){
    let best=null;
    for(const x of nodes)if(x.page<=n&&(!best||x.page>best.page||x.page===best.page&&x.depth>=best.depth))best=x;
    return best;
  }
  function currentPath(){
    current=findCurrent();
    locationBox.replaceChildren();
    const title=document.createElement('strong');title.textContent=pageName(n)+' · арк. '+n;
    locationBox.append(title,document.createTextNode(current?' · '+[...ancestors(current),current].map(x=>x.title).join(' / '):' · Початок книги'));
  }
  function expandCurrent(){currentPath();for(const a of ancestors(current))expanded.add(a.id)}
  function scrollCurrent(){
    requestAnimationFrame(()=>list.querySelector('[data-current="true"]')?.scrollIntoView({block:'nearest',inline:'nearest'}));
  }
  function jump(node){
    if(n!==node.page){jumps.push(n);if(jumps.length>50)jumps.shift()}
    panel.close();show(node.page);
  }
  const arrow=()=>{const s=document.createElementNS('http://www.w3.org/2000/svg','svg');s.setAttribute('viewBox','0 0 24 24');s.setAttribute('aria-hidden','true');const p=document.createElementNS(s.namespaceURI,'path');p.setAttribute('d','m9 5 7 7-7 7');s.append(p);return s};
  function rowFor(node,flat){
    const row=document.createElement('div');row.className='toc-node';row.dataset.depth=String(flat?0:node.depth);row.dataset.node=String(node.id);row.style.setProperty('--depth',flat?'0':String(node.depth));
    if(node===current)row.dataset.current='true';
    if(ancestors(current).includes(node))row.dataset.ancestor='true';
    if(!flat&&node.children.length){
      const toggle=document.createElement('button');toggle.type='button';toggle.className='toc-toggle';toggle.setAttribute('aria-expanded',String(expanded.has(node.id)));toggle.setAttribute('aria-label',(expanded.has(node.id)?'Згорнути: ':'Розгорнути: ')+node.title);toggle.append(arrow());
      toggle.onclick=()=>{const old=list.scrollTop;if(expanded.has(node.id))expanded.delete(node.id);else expanded.add(node.id);render();list.scrollTop=old;list.querySelector('[data-node="'+node.id+'"] .toc-toggle')?.focus({preventScroll:true})};row.append(toggle);
    }else if(!flat){const spacer=document.createElement('span');spacer.className='toc-spacer';spacer.setAttribute('aria-hidden','true');row.append(spacer)}
    const go=document.createElement('button');go.type='button';go.className='toc-go';go.setAttribute('aria-label',node.title+', '+pageName(node.page));
    if(node===current)go.setAttribute('aria-current','location');
    const labels=document.createElement('span');labels.className='toc-go-label';const title=document.createElement('span');title.className='toc-go-title';title.textContent=node.title;labels.append(title);
    if(flat&&node.parent){const ctx=document.createElement('span');ctx.className='toc-go-context';ctx.textContent=ancestors(node).map(x=>x.title).join(' › ');labels.append(ctx)}
    const p=document.createElement('span');p.className='toc-page';p.textContent=pageName(node.page);go.append(labels,p);go.onclick=()=>jump(node);row.append(go);return row;
  }
  function render(){
    if(!active||!nodes.length)return;
    currentPath();
    const tree=document.createElement('div');tree.className='toc-tree';
    if(query){
      const words=norm(query).split(' ').filter(Boolean);
      const matches=nodes.filter(x=>words.every(w=>x.key.includes(w))||norm(pageName(x.page).replace('с. ',''))===norm(query));
      for(const node of matches.slice(0,limit))tree.append(rowFor(node,true));
      $('note').textContent='Знайдено: '+matches.length+' із '+nodes.length;
      if(!matches.length){const e=document.createElement('div');e.className='toc-empty';e.textContent='Нічого не знайдено. Спробуйте інший запит.';tree.append(e)}
      if(matches.length>limit){const more=document.createElement('button');more.type='button';more.className='toc-more';more.textContent='Показати ще '+Math.min(100,matches.length-limit);more.onclick=()=>{const y=list.scrollTop;limit+=100;render();list.scrollTop=y};tree.append(more)}
    }else{
      function visit(x){tree.append(rowFor(x,false));if(expanded.has(x.id))for(const c of x.children)visit(c)}
      for(const x of roots)visit(x);
      $('note').textContent=nodes.length+' пунктів змісту · '+roots.length+' основних розділів';
    }
    list.replaceChildren(tree);
    tools.hidden=false;locationBox.hidden=false;
  }
  function activate(locate=false){
    if(!ensureTree()){active=false;tools.hidden=true;locationBox.hidden=true;return}
    active=true;query=input.value.trim();limit=100;
    if(locate||!hasOpened){query='';input.value='';expandCurrent();hasOpened=true}
    render();
    if(locate)scrollCurrent();
  }
  const oldSetTab=setTab;
  setTab=function(t){
    active=false;tools.hidden=true;locationBox.hidden=true;
    oldSetTab(t);
    if(t==='toc')activate(false);
  };
  function onTocInput(e){
    if(!active||$('tabToc').getAttribute('aria-pressed')!=='true')return;
    e.stopImmediatePropagation();query=input.value.trim();limit=100;render();list.scrollTop=0;
  }
  input.addEventListener('input',onTocInput,true);
  $('searchForm').addEventListener('submit',e=>{if(active&&$('tabToc').getAttribute('aria-pressed')==='true'){e.preventDefault();e.stopImmediatePropagation();query=input.value.trim();limit=100;render()}},true);
  $('tocLocate').onclick=()=>{if(!active)return;query='';input.value='';expandCurrent();render();scrollCurrent()};
  $('tocCollapse').onclick=()=>{if(!active)return;query='';input.value='';expanded.clear();render();list.scrollTop=0};
  // The existing core can open the last-used tab. Respect that choice.
  $('toc').addEventListener('click',()=>{if($('tabToc').getAttribute('aria-pressed')==='true')activate(true)});
  $('tabToc').addEventListener('click',()=>{if($('tabToc').getAttribute('aria-pressed')==='true'&&!active)activate(false)});
  // Some core paths refresh the flat contents after a delayed fetch. Reapply only
  // when the active TOC is replaced; don't observe our own tree updates recursively.
  new MutationObserver(()=>{
    if(active&&$('tabToc').getAttribute('aria-pressed')==='true'&&!list.querySelector('.toc-tree'))render();
  }).observe(list,{childList:true});
}

;
'use strict';
function pageName(i){return i===1?'Обкладинка':i===2?'Передмова':'с. '+(i-2)}
function sectionName(i){
 let title='Обкладинка';
 for(const t of m.toc)if(t.level===1&&t.page<=i)title=t.title;
 return title;
}
function rememberJump(p){
 if(p===n)return;
 jumps.push(n);
 if(jumps.length>50)jumps.shift();
}
function paintTrack(p){
 uiProgress.style.setProperty('--pos',100*(p-1)/(m.pages.length-1)+'%');
 uiProgress.setAttribute('aria-valuetext',pageName(p)+' · арк. '+p+' із '+m.pages.length);
}
(()=>{
 const icon=d=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+d+'"/></svg>';
 const book=icon('M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14M5 9l4 1m6 0 4-1');
 const flag=icon('M6 3h12a1 1 0 0 1 1 1v17l-7-4-7 4V4a1 1 0 0 1 1-1Z');
 const railIcon=icon('M5 4h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V6q0-2 2-2M9 4v16');
 const header=document.querySelector('header'),sub=header.querySelector('p'),desk=document.createElement('div');
 const credit=sub.textContent;
 desk.id='workspace';view.before(desk);desk.append(view);
 const aside=document.createElement('aside');
 aside.id='rail';aside.ariaLabel='Розділи книги';desk.prepend(aside);
 aside.innerHTML='<div class="railTop"><strong>Розділи книги</strong><button id="fold" aria-label="Сховати бічну панель" title="Сховати бічну панель">'+railIcon+'</button></div><nav id="parts"></nav><button id="allMarks">'+flag+'Закладки <span></span></button><small></small>';
 aside.querySelector('small').textContent=credit.replace(' · ','\n');
 header.insertAdjacentHTML('afterbegin','<button id="expandRail" aria-label="Відкрити бічну панель" title="Відкрити бічну панель">'+railIcon+'</button>');
 $('toc').innerHTML=book+'<span>Зміст</span>';
 $('quickSearch').insertAdjacentHTML('beforeend','<span>Пошук у книзі</span><kbd>/</kbd>');
 const theme=$('theme');
 const duplicate=theme.cloneNode(true);duplicate.id='themeTop';duplicate.onclick=()=>theme.click();
 header.insertBefore(duplicate,$('full'));
 const ret=$('backJump').cloneNode(true);ret.id='returnPage';ret.onclick=()=>$('backJump').click();
 document.querySelector('.nav-group').prepend(ret);
 let buttons=[];
 function loadParts(){
  if(buttons.length||!m)return;
  const parts=m.toc.filter(t=>t.level===1);
  buttons=parts.map(({page,title})=>{
   const b=document.createElement('button'),badge=document.createElement('span');
   const match=title.match(/^(\d+)\s+/);
   if(match)badge.textContent=match[1].padStart(2,'0');
   else badge.innerHTML=page===1?book:icon('M5 6h14M5 12h14M5 18h10');
   b.append(badge,document.createTextNode(title.replace(/^\d+\s+/,'')));
   b.title=pageName(page);
   b.onclick=()=>{rememberJump(page);show(page)};
   $('parts').append(b);return {b,page}
  })
 }
 function toggleRail(off){
  desk.classList.toggle('folded',off);header.classList.toggle('folded',off);save('railHidden',off);fit();
 }
 $('fold').onclick=()=>toggleRail(true);$('expandRail').onclick=()=>toggleRail(false);
 toggleRail(read('railHidden',false));
 $('allMarks').onclick=()=>{panel.showModal();setTab('marks')};
 $('page').title='Номер аркуша';
 $('printed').onclick=()=>$('quickSearch').click();
 $('printed').onkeydown=e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();$('printed').click()}};
 const before=controls;
 controls=function(){
  before();$('allMarks').disabled=!m;
  if(!m)return;
  $('mark').innerHTML=flag;
  $('mark').title=marks.includes(n)?'Прибрати закладку':'Додати закладку';
  $('allMarks').querySelector('span').textContent=marks.length;
  const title=sectionName(n);
  sub.textContent=n===1?(matchMedia('(min-width:1000px)').matches?'Друге видання · Український переклад':'Переклад · д-р Василь Шлемко'):title;
  sub.title=title;
  $('printed').textContent=pageName(n);loadParts();
  ret.hidden=!jumps.length;ret.disabled=!jumps.length;
  if(jumps.length)ret.title='Назад · '+pageName(jumps.at(-1));
  buttons.forEach(({b,page},k)=>{
   if(n>=page&&n<(buttons[k+1]?.page||Infinity)){
    if(!b.hasAttribute('aria-current')){
     b.setAttribute('aria-current','location');
     const list=$('parts');
     if(list.clientHeight)list.scrollTop=b.offsetTop-list.clientHeight*.4;
    }
   }else b.removeAttribute('aria-current');
  });
  if(!scrubbing)paintTrack(n);
 };
 controls();
 const color=()=>document.querySelector('meta[name=theme-color]').content=document.body.classList.contains('dark')?'#0b1722':'#102a40';
 theme.addEventListener('click',color);color();
 document.addEventListener('keydown',e=>{
  if(e.key==='/'&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!document.querySelector('dialog[open]')&&!e.target.matches('input,textarea')){
   e.preventDefault();$('quickSearch').click()
  }
 });
})();

;
// Stable scroll geometry: only opacity and translation change during auto-hide.
const bars=[document.querySelector('header'),document.querySelector('footer')];
const pageBody=document.body;
let idleTimer,mouseStart;
function revealBars(){
  clearTimeout(idleTimer);
  pageBody.classList.remove('quiet');
  for(const b of bars)b.inert=false;
}
function hideBars(){
  if(pageBody.classList.contains('quiet')||pageBody.classList.contains('reading')||
     document.querySelector('dialog[open]')||scrubbing||!m||paper.hidden)return;
  if(document.activeElement?.matches('input:focus'))document.activeElement.blur();
  pageBody.classList.add('quiet');
  for(const b of bars)b.inert=true;
}
function toggleBars(){
  if(pageBody.classList.contains('reading')){reading(false);return}
  if(pageBody.classList.contains('quiet'))revealBars();
  else hideBars();
}
function waitForReading(){
  clearTimeout(idleTimer);
  if(!matchMedia('(pointer:coarse)').matches)return;
  idleTimer=setTimeout(()=>{
    if(!document.activeElement?.matches('input,button:focus-visible')&&!view.hasAttribute('aria-busy'))hideBars()
  },6000);
}
function measureBars(){
  if(pageBody.classList.contains('reading'))return;
  for(const [i,key] of ['--head','--foot'].entries())
    document.documentElement.style.setProperty(key,bars[i].offsetHeight+'px');
  fit();
}
measureBars();
if(window.ResizeObserver){
  const watch=new ResizeObserver(measureBars);
  for(const b of bars)watch.observe(b);
}
window.addEventListener('resize',measureBars);
for(const bar of bars){
  bar.addEventListener('pointerdown',()=>clearTimeout(idleTimer));
  bar.addEventListener('pointerup',waitForReading);
}
for(const dialog of document.querySelectorAll('dialog')){
  dialog.addEventListener('close',()=>{revealBars();waitForReading()});
}
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'||e.key==='Tab'||e.key==='/')revealBars();
  if(!document.querySelector('dialog[open]')&&!e.target.matches('input')&&['ArrowDown','ArrowLeft','ArrowRight','PageDown','PageUp'].includes(e.key))hideBars();
},true);
view.addEventListener('pointerdown',e=>{
  clearTimeout(idleTimer);mouseStart=e.pointerType==='mouse'?{x:e.clientX,y:e.clientY}:null;
},{passive:true});
document.addEventListener('pointermove',e=>{
  if(e.pointerType!=='mouse')return;
  if(e.buttons&&mouseStart&&Math.hypot(e.clientX-mouseStart.x,e.clientY-mouseStart.y)>6)hideBars();
  else if(!e.buttons&&(e.clientY<52||e.clientY>innerHeight-56))revealBars();
},{passive:true});
document.addEventListener('pointerup',()=>{mouseStart=null},{passive:true});
view.addEventListener('wheel',e=>{
  if(e.ctrlKey||e.deltaY>1)hideBars();
  else if(e.deltaY< -2&&view.scrollTop<40)revealBars()
},{passive:true});
view.addEventListener('click',e=>{if(e.target.closest('a'))revealBars()},true);
const themeIcon=()=>{
  const dark=pageBody.classList.contains('dark');
  const icon=dark?'<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>':'<path d="M20.6 14A9 9 0 0 1 10 3.4 9 9 0 1 0 20.6 14Z"/>';
  $('i-theme').innerHTML=icon;
  document.querySelector('meta[name=theme-color]').content=dark?'#0d1923':'#e5edf0';
};
$('theme').addEventListener('click',themeIcon);themeIcon();
$('i-prev').innerHTML='<path d="M19 12H5m6-6-6 6 6 6"/>';
$('i-next').innerHTML='<path d="M5 12h14m-6-6 6 6-6 6"/>';
$('i-back').innerHTML='<path d="M9 5 3 11l6 6M3 11h11a6 6 0 0 1 6 6v2"/>';
$('i-page').innerHTML='<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 8h6m-6 4h6m-6 4h4"/>';
$('i-fit').innerHTML='<path d="M3 5v14M21 5v14M6 12h12M9 9l-3 3 3 3m6-6 3 3-3 3"/>';
$('i-search').innerHTML='<circle cx="10.5" cy="10.5" r="7.25"/><path d="m16 16 5 5"/>';
$('i-full').innerHTML='<path d="M9 4H6a2 2 0 0 0-2 2v3m11-5h3a2 2 0 0 1 2 2v3M4 15v3a2 2 0 0 0 2 2h3m6 0h3a2 2 0 0 0 2-2v-3"/>';
$('viewSettings').querySelector('.settings-content').insertAdjacentHTML('beforeend',
 '<details id="guide"><summary>Жести й клавіші</summary><p>Торкніться сторінки, щоб сховати або повернути панелі. Двічі торкніться потрібного фрагмента, щоб збільшити його або відновити масштаб.</p><p>Гортайте одним пальцем ліворуч або праворуч. На збільшеній сторінці один палець пересуває зображення, а два змінюють масштаб.</p><p>На комп’ютері підведіть курсор до верхнього або нижнього краю, щоб повернути панелі. Клавіші ← → гортають сторінки, + і − змінюють масштаб, 0 скидає його, F вмикає режим читання, / відкриває пошук.</p></details>');
waitForReading();
// Trackpads produce multiple momentum events per gesture. Turn at most once.
let trackTime=-Infinity,trackDistance=0,turned=false,wheelDelta=0,wheelPoint,wheelFrame=0;
view.addEventListener('wheel',e=>{
  if(e.ctrlKey||e.metaKey||e.shiftKey||zoom>1.01||view.scrollWidth>view.clientWidth+3||
     Math.abs(e.deltaX)<=1.7*Math.abs(e.deltaY)||!m)return;
  if(e.cancelable)e.preventDefault();
  const now=performance.now();
  if(now-trackTime>210){turned=false;trackDistance=0}
  trackTime=now;
  if(turned||view.hasAttribute('aria-busy'))return;
  trackDistance+=e.deltaX*(e.deltaMode===1?16:e.deltaMode===2?view.clientWidth:1);
  if(Math.abs(trackDistance)<Math.min(105,view.clientWidth*.16))return;
  turned=true;const target=n+Math.sign(trackDistance);
  if(target>=1&&target<=m.pages.length){hideBars();show(target)}
},{passive:false});
function wheelZoom(delta,x,y){
  wheelDelta+=delta;wheelPoint={x,y};
  if(!wheelFrame)wheelFrame=requestAnimationFrame(()=>{
    wheelFrame=0;
    if(!view.hasAttribute('aria-busy'))zoomAt(zoom*Math.exp(-Math.max(-200,Math.min(200,wheelDelta))*.005),wheelPoint.x,wheelPoint.y);
    wheelDelta=0;
  })
}
