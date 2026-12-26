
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
function geometry(w,h,pw,ph,pl,pt,pr,pb,cw,ch){
  const second=spread()&&pageFrames[n],gap=second?spreadGap:10;
  stage.classList.toggle('paired',!!second);
  stage.classList.toggle('joined',!!second&&gap===0);
  const ratio=second?second.width/second.height:0;
  let width,height,sw,sh,x,y,extra=[];
  if(flowing()){
    width=Math.round(Math.min(w,840)*zoom);
    sw=Math.max(cw,width+pl+pr);
    let top=pt;
    positions=pageFrames.map(p=>{
      const height=Math.round(width*p.height/p.width);
      const pos={top,height,width,left:(sw-width)/2};
      top+=height+gap;return pos;
    });
    ({height,top:y,left:x}=positions[n-1]);
    sh=Math.max(ch,top-gap+pb);
    for(const k of [n-1,n+1])if(positions[k-1])extra.push({k,...positions[k-1]});
  }else{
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
  for(const item of items){
    const {k,width,height,top,left}=item;
    let el=stage.querySelector('[data-k="'+k+'"]');
    if(!el){
      el=document.createElement('div');el.dataset.k=k;el.className='neighbor';
      el.setAttribute('aria-label',pageName(k));stage.append(el);
      const box=document.createElement('div');box.className='otherLinks';el.append(box);links(k,null,box);
    }
    Object.assign(el.style,{top:top+'px',left:left+'px',width:width+'px',height:height+'px'});
  }
  if(!items.length)return;
  nearTimer=setTimeout(async()=>{
    for(const {k,width,height} of items){
      const el=stage.querySelector('[data-k="'+k+'"]');if(!el)continue;
      const key=[width,height].join('-');
      if(el.dataset.render===key)continue;
      el.dataset.render=key;
      const canvas=document.createElement('canvas');el.prepend(canvas);
      try{
        await window.aoNative.neighbor(k,canvas,width,height);
        if(!canvas.dataset.rendered||el.dataset.render!==key){
          canvas.remove();if(el.dataset.render===key)delete el.dataset.render;continue;
        }
        for(const old of el.querySelectorAll('canvas'))if(canvas!==old)old.remove();
        el.querySelector('button')?.remove();
      }catch{
        canvas.remove();if(!el.isConnected||el.dataset.render!==key)continue;delete el.dataset.render;
        if(!el.querySelector('button')){
          const retry=document.createElement('button');retry.textContent='Повторити завантаження';retry.onclick=()=>fit();el.append(retry);
        }
      }
    }
  },90);
}
function followScroll(){
 if(!flowing()||!m||!positions.length||paper.hidden||view.hasAttribute('aria-busy'))return;
 const mid=view.scrollTop+view.clientHeight/2;
 let k=positions.findIndex(p=>mid<p.top+p.height+5)+1;
 if(!k)k=positions.length;
 if(k===n)return;
 following=true;show(k);following=false;
}
function scheduleFollow(){
 if(!flowing())return;
 clearTimeout(scrollTimer);scrollTimer=setTimeout(followScroll,85);
}
view.addEventListener('scroll',scheduleFollow,{passive:true});
modeChoice.querySelector('input[value="'+chosenLayout+'"]').checked=true;
syncGap();
modeChoice.onchange=e=>{
  chosenLayout=e.target.value;save('layout',chosenLayout);syncGap();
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

