
const modeChoice=$('layoutMode'), gapSlider=$('spreadGap');
let chosenLayout=read('layout','single');
if(!['single','spread','scroll'].includes(chosenLayout))chosenLayout='single';
const flowing=()=>chosenLayout==='scroll';
const spread=()=>chosenLayout==='spread';
const stepPage=()=>spread()?2:1;
let following=false,positions=[],nearTimer,scrollTimer;
// Keep pinch, double-tap, and rotation anchored to the whole open spread.
function anchorBox(paired=true){
  const first=paper.getBoundingClientRect();
  const next=paired&&spread()&&stage.querySelector('.neighbor[data-k="'+(n+1)+'"]');
  return next?{paired:true,left:first.left,top:first.top,width:next.getBoundingClientRect().right-first.left,height:first.height}:first;
}
const savedGap=read('spreadGap',2);
let spreadGap=Number.isInteger(savedGap)&&savedGap>=0&&savedGap<=20?savedGap:2;
let previousGap=spreadGap||2;
function syncGap(){
  $('gutter').hidden=!spread();
  gapSlider.value=spreadGap;
  gapSlider.style.setProperty('--level',spreadGap*5+'%');
  const gapText=spreadGap?spreadGap+' пкс':'Упритул';
  $('gapValue').textContent=gapText;
  gapSlider.setAttribute('aria-valuetext',gapText);
  const action=spreadGap?'З’єднати сторінки впритул':'Повернути проміжок '+previousGap+' пкс';
  $('flushPages').title=action;
  $('flushPages').setAttribute('aria-label',action);
  $('flushPages').classList.toggle('joined',!spreadGap);
}
function setGap(value){
  if(value===spreadGap)return;
  const anchor=spread()&&m&&!paper.hidden?readAnchor(view.clientWidth/2,view.clientHeight/2):null;
  spreadGap=value;
  if(value)previousGap=value;
  syncGap();save('spreadGap',value);
  if(!anchor)return;
  fit();
  if(anchor.paired)restoreAnchor(anchor,view.clientWidth/2,view.clientHeight/2);
  $('gutter').dispatchEvent(new Event('gapchange'));queuePosition();
}
gapSlider.oninput=()=>setGap(gapSlider.valueAsNumber);
$('flushPages').onclick=()=>setGap(spreadGap?0:previousGap);
const nativePages=window.aoNative;
let preparedRight=null;
function pageSize(k,w,h){
  const {width:pw,height:ph}=pageFrames[k-1];
  const second=spread()&&pageFrames[k],gap=spreadGap;
  const ratio=second?second.width/second.height:0;
  let width,height;
  if(flowing()){
    width=Math.round(Math.min(w,840)*zoom);
    return {width,height:Math.round(width*ph/pw),other:0};
  }
    let other=0;
    if(second){
      const available=Math.max(2,w-gap);
      const fullWidth=available/(pw/ph+ratio);
      const scale=(fitMode==='height'?Math.min(h,fullWidth):fullWidth)*zoom;
      height=Math.max(1,Math.round(scale));
      const combined=Math.max(2,Math.round(scale*(pw/ph+ratio)));
      width=Math.max(1,Math.round(scale*pw/ph));
      other=Math.max(1,combined-width)+gap;
    }else{
      const base=fitMode==='height'?Math.min(w,h*pw/ph):Math.min(w,840);
      width=Math.max(1,Math.round(base*zoom));height=Math.max(1,Math.round(width*ph/pw));
    }
  return {width,height,other};
}
// The same geometry is used before rendering and when placing finished pixels.
function pagePlan(k){
  stage.style.padding='var(--above) var(--page-inset) var(--below)';
  const css=getComputedStyle(stage);
  const pad=p=>parseFloat(css[p])||0;
  const w=Math.max(1,Math.floor(view.clientWidth-pad('paddingLeft')-pad('paddingRight')));
  const h=Math.max(1,Math.floor(view.clientHeight-pad('paddingTop')-pad('paddingBottom')));
  const {width,height,other}=pageSize(k,w,h);
  const plan=[nativePages.spec(k,width,height)];
  if(other)plan.push(nativePages.spec(k+1,other-spreadGap,height));
  return plan;
}
let positionsFor=null,positionsEnd=0;
function geometry(w,h,pw,ph,pl,pt,pr,pb,cw,ch){
  const second=spread()&&pageFrames[n],gap=second?spreadGap:10;
  stage.classList.toggle('paired',!!second);
  stage.classList.toggle('joined',!!second&&gap===0);
  let width,height,sw,sh,x,y,extra=[];
  if(flowing()){
    width=Math.round(Math.min(w,840)*zoom);
    sw=Math.max(cw,width+pl+pr);
    if(positionsFor!==pageFrames||positions[0]?.width!==width||positions[0]?.top!==pt||positions[0]?.left!==(sw-width)/2){
      let top=pt;
      positions=pageFrames.map(p=>{
      const height=Math.round(width*p.height/p.width);
      const pos={top,height,width,left:(sw-width)/2};
      top+=height+gap;return pos;
      });
      positionsFor=pageFrames;positionsEnd=top-gap;
    }
    ({height,top:y,left:x}=positions[n-1]);
    sh=Math.max(ch,positionsEnd+pb);
    const reach=Math.min(3,Math.max(1,Math.ceil(ch/height)));
    for(let i=1;i<=reach;i++)for(const k of [n- i,n+i])if(positions[k-1])extra.push({k,...positions[k-1]});
  }else{
    let other;
    ({width,height,other}=pageSize(n,w,h));
    sw=Math.max(cw,Math.ceil(width+other+pl+pr));sh=Math.max(ch,Math.ceil(height+pt+pb));
    x=(sw-width-other)/2;y=pt+(sh-pt-pb-height)/2;
    if(second)x=Math.round(x);
    if(second)extra.push({k:n+1,width:other-gap,height,top:y,left:x+width+gap});
  }
  Object.assign(paper.style,{position:'absolute',left:x+'px',top:y+'px'});
  updateNeighbors(extra);
  return {width,height,sw,sh};
}
function updateNeighbors(items){
  clearTimeout(nearTimer);
  for(const el of stage.querySelectorAll('.neighbor'))if(!items.some(item=>String(item.k)===el.dataset.k))el.remove();
  const work=[];
  for(const {k,width,height,top,left} of items){
    let el=stage.querySelector('[data-k="'+k+'"]');
    if(!el){
      el=document.createElement('div');el.dataset.k=k;el.className='neighbor';
      el.setAttribute('aria-label',pageName(k));stage.append(el);
      const box=document.createElement('div');box.className='otherLinks';el.append(box);links(k,null,box);
    }
    Object.assign(el.style,{top:top+'px',left:left+'px',width:width+'px',height:height+'px'});
    const s=nativePages.spec(k,width,height);
    el.dataset.render=s.key;
    const attach=canvas=>{
      if(!el.isConnected||el.dataset.render!==s.key||canvas.id==='pageSurface')return;
      const old=el.querySelector('canvas');
      if(old!==canvas){old?.remove();el.prepend(canvas)}
      el.querySelector('button')?.remove();
    };
    const old=el.querySelector('canvas');
    if(old?.dataset.frame===s.key)continue;
    const ready=preparedRight?.dataset.rendered===String(k)?preparedRight:nativePages.cached(s);
    if(ready)attach(ready);
    if(ready?.dataset.frame===s.key||el.pending===s.key)continue;
    work.push(async()=>{
      if(!el.isConnected||el.dataset.render!==s.key)return;
      el.pending=s.key;
      try{attach(await nativePages.request(s))}
      catch(e){
        if(!el.isConnected||el.dataset.render!==s.key||el.querySelector('button'))return;
        const retry=document.createElement('button');retry.textContent='Повторити завантаження';
        retry.onclick=()=>fit();el.append(retry);
      }finally{if(el.pending===s.key)el.pending=null}
    });
  }
  if(work.length)nearTimer=setTimeout(()=>{for(const run of work)run()},view.hasAttribute('aria-busy')?0:65);
}
let scrollTween=0;
function stopScrollTween(){cancelAnimationFrame(scrollTween);scrollTween=0}
function glideToPage(from,to){
  stopScrollTween();
  const start=performance.now();
  const step=now=>{
    const t=Math.min(1,Math.max(0,(now-start)/175));
    view.scrollTop=from+(to-from)*(1-(1-t)**3);
    if(t<1)scrollTween=requestAnimationFrame(step);
    else{scrollTween=0;scheduleFollow()}
  };
  step(start);
}
for(const type of ['wheel','pointerdown','touchstart'])view.addEventListener(type,stopScrollTween,{passive:true});
window.addEventListener('resize',stopScrollTween);
function followScroll(){
 scrollTimer=0;
 if(scrollTween||!flowing()||!m||!positions.length||paper.hidden||edgeSeek.active)return;
 const top=view.scrollTop,h=view.clientHeight,mid=top+h/2;
 let k;
 if(top<1)k=1;
 else if(top+h>=view.scrollHeight-1)k=positions.length;
 else{
   let lo=0,hi=positions.length-1;
   while(lo<hi){
     const i=(lo+hi)>>1,pos=positions[i];
     if(mid<pos.top+pos.height+5)hi=i;else lo=i+1;
   }
   k=lo+1;
 }
 edgeSeek.pulse(k);
 if(k===n||view.hasAttribute('aria-busy'))return;
 following=true;show(k);following=false;
}
function scheduleFollow(){
 if(!flowing())return;
 if(!scrollTimer&&!scrollTween)scrollTimer=requestAnimationFrame(followScroll);
}
view.addEventListener('scroll',()=>{
 if(flowing())scheduleFollow();
 else if(!view.hasAttribute('aria-busy'))edgeSeek.pulse(n);
},{passive:true});
modeChoice.querySelector('input[value="'+chosenLayout+'"]').checked=true;
syncGap();
modeChoice.onchange=e=>{
  stopScrollTween();chosenLayout=e.target.value;save('layout',chosenLayout);syncGap();
  if(!m||paper.hidden)return;
  zoom=1;fit();centerPageStart();controls();queuePosition();
};
document.addEventListener('keydown',e=>{
  if(!m||e.defaultPrevented||e.isComposing||e.altKey||document.querySelector('dialog[open]')||e.target.closest('input,textarea,select,[contenteditable]'))return;
  let action;
  if(e.ctrlKey||e.metaKey){if(e.code==='KeyF'&&!e.shiftKey)action=()=>$('quickSearch').click()}
  else if(e.code==='KeyB')action=()=>$('mark').click();
  else if(e.code==='Space'&&!e.target.closest('button:focus-visible,a:focus-visible'))action=toggleBars;
  if(action){e.preventDefault();e.stopImmediatePropagation();if(!e.repeat)action()}
},true);
window.addEventListener('online',()=>{
 if(!m){location.reload();return}
 if(paper.hidden&&!view.hasAttribute('aria-busy'))show(n);
 else fit();
});

