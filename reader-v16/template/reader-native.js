'use strict';
const $=id=>document.getElementById(id),view=$('viewport'),img=$('sheet'),paper=$('paper'),status=$('status'),panel=$('panel');
const KEY='charnley-preview:v1:';let m,n=1,zoom=1,fitMode=matchMedia('(min-width:900px) and (min-height:650px)').matches?'height':'width',seq=0,tab='toc',searchSeq=0,marks=read('marks',[]),cache=new Map(),indexCache=new Map();
function read(k,d){try{return JSON.parse(localStorage.getItem(KEY+k))??d}catch{return d}}function save(k,v){try{localStorage.setItem(KEY+k,JSON.stringify(v))}catch{}}
if(!Array.isArray(marks))marks=[];document.body.classList.toggle('dark',read('dark',true));
const json=async p=>{const r=await fetch(p,{cache:'no-cache'});if(!r.ok)throw Error('HTTP '+r.status);return r.json()};
function norm(s){return String(s).normalize('NFKC').replace(/[‐‑–—−]/g,'-').toLocaleLowerCase('uk').replace(/\u00ad/g,'').replace(/[’ʼ]/g,"'").replace(/\s+/g,' ').trim()}
function controls(){for(const k of ['toc','prev','minus','fit','plus','page','mark','next'])$(k).disabled=!m;if(!m)return;$('prev').disabled=n<=1;$('next').disabled=n>=m.pages.length;$('jumpOpen').disabled=false;const marked=marks.includes(n);$('mark').setAttribute('aria-pressed',String(marked))}
let fit,show;
async function links(p,t,box=$('links')){box.replaceChildren();if(!m.pages[p-1].links)return;try{const data=await json(m.linksEndpoint+String(p).padStart(5,'0')+'.json');if((t!==null&&t!==seq)||!box.isConnected)return;const orig=m.pages[p-1],frame=pageFrames[p-1];for(const l of data){const a=document.createElement('a');Object.assign(a.style,{left:(l.x*orig.width-frame.x)/frame.width*100+'%',top:(l.y*orig.height-frame.y)/frame.height*100+'%',width:l.w*orig.width/frame.width*100+'%',height:l.h*orig.height/frame.height*100+'%'});if(Number.isInteger(l.page)&&l.page>=1&&l.page<=m.pages.length){a.href='#p='+l.page;a.title='Перейти до сторінки '+l.page;a.onclick=e=>{e.preventDefault();show(l.page)}}else if(typeof l.url==='string'&&/^(https?:|mailto:)/i.test(l.url)){a.href=l.url;a.target='_blank';a.rel='noopener noreferrer';a.title='Відкрити джерело: '+l.url}else continue;a.setAttribute('aria-label',a.title);box.append(a)}}catch(e){console.warn('Links unavailable',e)}}
function entry(title,p,level=0,remove=false){const row=document.createElement('div');row.className='entry-row';const b=document.createElement('button'),num=document.createElement('span');num.className='pnum';num.textContent=pageReference(p);b.append(num,document.createTextNode(title));b.style.paddingInlineStart=(9+Math.min(level,5)*10)+'px';b.onclick=()=>{rememberJump(p);panel.close();show(p)};row.append(b);if(remove){const x=document.createElement('button');x.innerHTML='<svg aria-hidden="true"><use href="#i-close"/></svg>';x.setAttribute('aria-label','Видалити закладку '+p);x.onclick=()=>{marks=marks.filter(k=>k!==p);save('marks',marks);controls();list()};row.append(x)}$('entries').append(row)}
function setTab(t){tab=t;searchSeq++;for(const [id,k] of [['tabToc','toc'],['tabSearch','search'],['tabMarks','marks']])$(id).setAttribute('aria-pressed',String(t===k));$('searchForm').hidden=t==='marks';$('submitSearch').hidden=t!=='search';$('search').placeholder=t==='search'?'Пошук у книзі':'Знайти у змісті';$('search').value='';list();recentQueries()}
function list(){++searchSeq;$('entries').replaceChildren();const q=norm($('search').value);if(tab==='marks'){for(const p of marks)entry(sectionName(p),p,0,true);$('note').textContent=marks.length?'Збережені сторінки: '+marks.length:'Закладок ще немає.'}else if(tab==='toc'){let hits=0;for(const x of m.toc){if(!q||norm(x.title).includes(q)){entry(x.title,x.page,x.level-1);hits++}}$('note').textContent='Записів змісту: '+hits}else $('note').textContent='Введіть слово, номер сторінки або рисунка (наприклад, «рис. 149»).'}

const concepts=[
 'коллес колес colles','сміт smith','бартон barton','беннет bennett','монтедж montegg','ґалеац галеац galeazz','потт pott','лісфранк lisfranc','шопар chopart','чарнл charnley','скарп scarp','дюпюїтрен dupuytren',
 'перелом fracture fractur злам','діафіз діяфіз diaphys shaft','стегн стегон femur femor thigh',
 'великогомілк tibia','малогомілк fibul','надколін patell','плечов humer','ключиц clavicl clavicul',
 'променев radius radial radii','ліктьов uln','лікт elbow','зап’яст wrist carp','п’ятков calcane',
 'вивих dislocat luxatio','вправл репозиц reduction reposition','витяг тракці traction',
 'гіпс plaster cast','знерухом іммобіліз immobiliz immobilis','зрощен консолідац union consolidation',
 'фіксац fixation','остеосинтез osteosynth','хреб vertebr spine','шийк шийц neck collum',
 'щиколот кісточк malleol','колін knee genu','кист hand manus','стоп foot pedis','таз pelvis pelvic',
 'човноподіб scaphoid','зміщен displac','рентген radiograph','суглоб joint articulatio',
 'ушкоджен пошкоджен injury trauma','абдукц відведен abduction','аддукц приведен adduction'
].map(x=>norm(x).split(' '));
const cleanWord=t=>norm(t).replace(/^[^\p{L}\d]+|[^\p{L}\d]+$/gu,'');
function alternatives(t){
 const group=concepts.find(row=>row.some(k=>t.startsWith(k)));
 if(group)return [t,...group];
 const root=t.replace(/(ями|ами|ові|еві|ого|ому|ими|их|ах|ях|ів|ом|ою|а|и|у|і|е|я|ю)$/u,'');
 return [root.length>=5?root:t];
}
let wordIndex,selectedHit,hitTimer;
function paintHits(){
 const layer=$('hits');layer.replaceChildren();
 if(!selectedHit||selectedHit.p!==n){selectedHit=null;return}
 const p=pageFrames[n-1];
 for(const [x,y,r,b] of selectedHit.boxes){
    const tag=document.createElement('i');
    Object.assign(tag.style,{left:(x-p.x)/p.width*100+'%',top:(y-p.y)/p.height*100+'%',width:(r-x)/p.width*100+'%',height:(b-y)/p.height*100+'%'});
    layer.append(tag);
 }
 clearTimeout(hitTimer);hitTimer=setTimeout(()=>{selectedHit=null;layer.replaceChildren()},15000);
}
// A result is one row of the original result list. Keep the list intact for instant return.
const findResults=(()=>{
 const bar=$('findBar'),up=$('findPrev'),down=$('findNext'),count=$('findCount');
 let active=null,cursor=-1;
 function close(){
   active=null;cursor=-1;bar.hidden=true;
   clearTimeout(hitTimer);selectedHit=null;$('hits').replaceChildren();
 }
 function visit(group,i){
   const hit=group.rows[i];
   if(!hit)return;
   if(active!==group)rememberJump(hit.p);
   active=group;cursor=i;
   clearTimeout(hitTimer);selectedHit=hit;
   if(panel.open)panel.close();
   $('findTerm').textContent=group.term;
   $('findIndex').textContent=(i+1)+' із '+group.rows.length;
   count.setAttribute('aria-label',group.term+', '+$('findIndex').textContent+'. Показати список');
   up.disabled=i===0;down.disabled=i===group.rows.length-1;
   bar.hidden=false;revealBars();
   Promise.resolve(show(hit.p)).then(()=>{
     if(active!==group||cursor!==i||n!==hit.p||paper.hidden||selectedHit!==hit)return;
     paintHits();
     const el=$('hits').firstElementChild;
     if(el)el.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'});
     waitForReading();
   });
 }
 function step(offset){if(active)visit(active,cursor+offset)}
 function add(group,p,content,boxes){
   entry('',p);
   const item=$('entries').lastElementChild,btn=item.querySelector('button'),i=group.rows.length;
   group.rows.push({p,boxes,item});
   btn.append(content);
   btn.onclick=()=>visit(group,i);
 }
 count.onclick=()=>{
   if(!active)return;
   panel.showModal();setTab('search');
   $('search').value=active.term;recentQueries();
   $('note').textContent='Знайдено сторінок — '+active.rows.length;
   $('entries').replaceChildren(...active.rows.map(row=>row.item));
   for(const [i,row] of active.rows.entries())row.item.classList.toggle('matchCurrent',i===cursor);
   const current=active.rows[cursor].item;
   current.querySelector('button').focus({preventScroll:true});
   current.scrollIntoView({block:'center',behavior:'instant'});
 };
 up.onclick=()=>step(-1);down.onclick=()=>step(1);
 $('findClose').onclick=()=>{close();$('quickSearch').focus({preventScroll:true});waitForReading()};
 document.addEventListener('keydown',e=>{
   if(!active||e.key!=='F3'||e.altKey||e.ctrlKey||e.metaKey||document.querySelector('dialog[open]'))return;
   e.preventDefault();step(e.shiftKey?-1:1);
 });
 return {add,close};
})();
async function search(){
 findResults.close();
 const group={term:$('search').value.trim(),rows:[]};
 const q=norm(group.term),token=++searchSeq;
 $('entries').replaceChildren();$('entries').scrollTop=0;
 const note=$('note'),label=q.match(/^(?:с(?:тор)?\.?\s*)?(\d+[aа]?)$/u)?.[1]?.replace('а','a');
 if(label){saveQuery(q);
    const i=m.pages.findIndex(x=>String(x.label)===label);
    if(i>=0){entry(sectionName(i+1),i+1);note.textContent='Аркуш '+(i+1)+' із '+m.pages.length;return}
 }
 if(q.length>1&&!label)saveQuery(q);const number=q.match(/^(?:рис(?:унок)?|мал(?:юнок)?|fig(?:ure)?|табл(?:иця)?|table|tab)\.?\s*№?\s*(\d+)$/u)?.[1];
 let count=0;
 if(number){
    m.pages.forEach((p,i)=>{
      for(const [title,box] of p.caps)if(title.match(/\d+/)?.[0]===number&&/^[тt]/iu.test(title)===/^[тt]/iu.test(q)){
        findResults.add(group,i+1,(/^[тt]/iu.test(q)?'Табл. ':'Рис. ')+number+' · '+sectionName(i+1),[box]);count++;break;
      }
    });
    if(count){note.textContent='Знайдено — '+count;return}
 }
 const query=q.split(/[\s-]+/).map(cleanWord).filter(Boolean);
 if(!query.length||q.length<2){note.textContent='Введіть щонайменше два символи.';return}
 const patterns=query.map(alternatives);
 note.textContent='Шукаємо в книзі…';
 try{
   wordIndex??=json('words.json').then(index=>index.map(row=>({row,words:row.map(w=>cleanWord(w[0]))}))).catch(e=>{wordIndex=null;throw e});
   const data=await wordIndex;
   if(token!==searchSeq)return;
   for(const [i,{row,words}] of data.entries()){
     let first=-1;const boxes=[],marked=new Set();
     for(let j=0;j<=words.length-query.length;j++){
       const matches=(keys,k)=>keys.some(key=>words[j+k].includes(key));
       if(!patterns.every(matches)&&!(patterns.length===2&&matches(patterns[1],0)&&matches(patterns[0],1)))continue;
       if(first<0)first=j;
       for(let k=j;k<j+query.length;k++){
         marked.add(k);
         for(let idx=1;idx<row[k].length;idx+=4)boxes.push(row[k].slice(idx,idx+4));
       }
     }
     if(first<0)continue;
     const fragment=document.createElement('span');
     if(first>5)fragment.append('… ');
     const end=Math.min(first+query.length+10,row.length);
     for(let k=Math.max(0,first-5);k<end;k++){
       const word=row[k][0];
       if(marked.has(k)){const mark=document.createElement('mark');mark.textContent=word;fragment.append(mark)}
       else fragment.append(word);
       fragment.append(' ');
     }
     if(end<row.length)fragment.append('…');
     findResults.add(group,i+1,fragment,boxes);count++;
   }
   note.textContent=count?'Знайдено сторінок — '+count:'Збігів немає. Спробуйте частину слова або номер рисунка.';
 }catch{if(token===searchSeq)note.textContent='Не вдалося завантажити покажчик. Повторіть пошук.'}
}


function saveQuery(q){
 const items=read('recent',[]);
 save('recent',[q,...(Array.isArray(items)?items:[]).filter(x=>x!==q)].slice(0,6));
}
function recentQueries(){
 const root=$('recent'),items=read('recent',[]);
 root.hidden=tab!=='search'||!!$('search').value||!Array.isArray(items)||!items.length;
 root.replaceChildren();
 if(root.hidden)return;
 for(const term of items){
   const button=document.createElement('button');button.textContent=term;
   button.onclick=()=>{$('search').value=term;recentQueries();search()};root.append(button);
 }
 const clear=document.createElement('button');clear.textContent='Очистити історію';
 clear.onclick=()=>{save('recent',[]);recentQueries()};root.append(clear);
}

$('prev').onclick=()=>show(n-stepPage());$('next').onclick=()=>show(n+stepPage());$('plus').onclick=()=>{zoom=Math.min(5,zoom*1.25);fit()};$('minus').onclick=()=>{zoom=Math.max(.5,zoom/1.25);fit()};$('fit').onclick=()=>{zoom=1;fitMode=fitMode==='width'?'height':'width';fit();view.scrollTo(0,0)};$('theme').onclick=()=>save('dark',document.body.classList.toggle('dark'));$('full').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else if(document.documentElement.requestFullscreen)await document.documentElement.requestFullscreen()}catch{}};$('mark').onclick=()=>{marks=marks.includes(n)?marks.filter(x=>x!==n):[...marks,n].sort((a,b)=>a-b);save('marks',marks);controls()};$('toc').onclick=()=>{panel.showModal();setTab('toc')};$('close').onclick=()=>panel.close();$('tabToc').onclick=()=>setTab('toc');$('tabSearch').onclick=()=>setTab('search');$('tabMarks').onclick=()=>setTab('marks');$('search').oninput=()=>{recentQueries();if(tab==='toc')list();else{searchSeq++;$('entries').replaceChildren();$('note').textContent='Натисніть «Знайти».'}};$('searchForm').onsubmit=e=>{e.preventDefault();if(tab==='search')search();else list()};panel.onclose=()=>{if(!panel.open)searchSeq++};status.onclick=()=>show(n);window.addEventListener('hashchange',()=>{const p=location.hash.match(/^#p=(\d+)$/);if(p)show(+p[1])});
controls();json('reader-index.json').then(data=>{
 m=data;setupPages();
 if(!Array.isArray(m.pages)||m.pages.length!==293)throw Error('manifest');
 marks=marks.filter(p=>Number.isInteger(p)&&p>=1&&p<=m.pages.length);
 const q=new URLSearchParams(location.search),h=new URLSearchParams(location.hash.slice(1));
 const label=h.get('s'),indexed=label?m.pages.findIndex(x=>x.label===label)+1:0;
 show(Number(h.get('p')||q.get('page')||indexed||read('page',1))||1);
}).catch(e=>{console.error(e);status.textContent='Не вдалося підключити книгу. Оновіть сторінку.'});

;
'use strict';
// Enhancement layer; reader.js retains all manifest, links, search and storage behavior.
const uiProgress=$('progress'),hint=$('pageHint');let jumps=[],scrubbing=false;
const coreControls=controls;controls=function(){coreControls();$('quickSearch').disabled=!m;uiProgress.disabled=!m;if(!m)return;uiProgress.max=m.pages.length;if(!scrubbing)uiProgress.value=n;$('backJump').disabled=!jumps.length};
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
function centerPageHorizontal(){if(spread()&&m.pages[n]){view.scrollLeft=(view.scrollWidth-view.clientWidth)/2;return}
  const r=view.getBoundingClientRect(), b=paper.getBoundingClientRect();
  view.scrollLeft+=b.left+b.width/2-(r.left+view.clientLeft+view.clientWidth/2);
}
function centerPageStart(){
  centerPageHorizontal();
  view.scrollTop=flowing()&&positions.length?positions[n-1].top-fitted.pt:0;
}
function readAnchor(x,y){
  const b=anchorBox(),r=view.getBoundingClientRect();
  return {paired:!!b.paired,fx:b.width?clampUnit((r.left+view.clientLeft+x-b.left)/b.width):.5,
          fy:b.height?clampUnit((r.top+view.clientTop+y-b.top)/b.height):.5};
}
function restoreAnchor(a,x,y){
  const b=anchorBox(a.paired),r=view.getBoundingClientRect();
  view.scrollLeft+=b.left+a.fx*b.width-(r.left+view.clientLeft+x);
  view.scrollTop+=b.top+a.fy*b.height-(r.top+view.clientTop+y);
}
fit=function(){
  if(view.dataset.preparing||!m||paper.hidden||!view.clientWidth||!view.clientHeight)return;
  const p=pageFrames[n-1],c=getComputedStyle(view);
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
  const a=resized?readAnchor(old.cw/2,old.ch/2):null;
  const wasCentered=resized&&Math.abs(a.fx-.5)<.025;
  stage.hidden=false;
  // Layout can change client dimensions when either scrollbar appears. Settle synchronously.
  let cw,ch,w,h,width,height,sw,sh;
  for(let i=0;i<4;i++){
    cw=view.clientWidth;ch=view.clientHeight;
    w=Math.max(1,Math.floor(cw-pl-pr));h=Math.max(1,Math.floor(ch-pt-pb));
    ({width,height,sw,sh}=geometry(w,h,pw,ph,pl,pt,pr,pb,cw,ch));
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
  updateFitControl();queuePosition();
  if(!view.hasAttribute('aria-busy'))window.aoNative.schedule(n);
};
function zoomAt(value,x,y){
  if(view.dataset.preparing||!m||paper.hidden||!Number.isFinite(value))return;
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


$('page').addEventListener('focus',()=> $('page').select());
function reading(on){revealBars();document.body.classList.toggle('reading',on);$('exitRead').hidden=!on;requestAnimationFrame(()=>{fit();if(!on)$('full').focus({preventScroll:true})})}
$('full').onclick=()=>reading(true);$('exitRead').onclick=()=>reading(false);
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!document.querySelector('dialog[open]')&&document.body.classList.contains('reading'))reading(false)});
view.addEventListener('click',e=>{const a=e.target.closest('#links a[href^="#p="],.otherLinks a[href^="#p="]');if(a)rememberJump(Number(a.hash.slice(3)))},true);
$('backJump').onclick=()=>{if(jumps.length){const {p,place}=jumps.pop();panel.close();findResults.close();show(p,place)}};
const baseSetTab=setTab;setTab=function(t){baseSetTab(t);$('entries').scrollTop=0;$('backJump').disabled=!jumps.length};
const baseTheme=$('theme').onclick;$('theme').onclick=()=>{baseTheme();document.querySelector('meta[name=theme-color]').content=document.body.classList.contains('dark')?'#20262e':'#f9fafb'};
document.querySelector('meta[name=theme-color]').content=document.body.classList.contains('dark')?'#20262e':'#f9fafb';
controls();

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
  let busy=false,lastVisible=0,fadeLayer,fadeAnim;
  function finishFade(){
    fadeAnim?.cancel();fadeLayer?.remove();fadeLayer=fadeAnim=null;
  }
  function outgoing(){
    finishFade();
    if(motion.matches||document.hidden||!view.animate||flowing()||zoom>1.5)return null;
    const box=view.getBoundingClientRect();
    const pieces=[...stage.querySelectorAll('#pageSurface,.neighbor canvas[data-rendered]')].map(el=>{
      const r=el.getBoundingClientRect();
      return {el,left:r.left-box.left,top:r.top-box.top,width:r.width,height:r.height};
    });
    return ()=>{
      const layer=document.createElement('div');
      layer.setAttribute('aria-hidden','true');layer.className='outgoing';
      Object.assign(layer.style,{left:view.offsetLeft+'px',top:view.offsetTop+'px',width:box.width+'px',height:box.height+'px'});
      for(const {el,left,top,width,height} of pieces){
        if(el.isConnected)continue;
        const pane=document.createElement('div');
        Object.assign(pane.style,{left:left+'px',top:top+'px',width:width+'px',height:height+'px'});
        pane.append(el);layer.append(pane);
      }
      if(!layer.childElementCount)return;
      layer.style.filter=stage.style.getPropertyValue('--ao-display-filter')||'none';
      view.after(layer);fadeLayer=layer;
      fadeAnim=layer.animate([{opacity:1},{opacity:0}],{duration:112,easing:'cubic-bezier(.32,0,.2,1)'});
      fadeAnim.onfinish=()=>{if(fadeLayer===layer)finishFade()};
    };
  }
  window.addEventListener('resize',finishFade);
  view.addEventListener('pointerdown',finishFade,{passive:true});
  let addressTimer;
  function savePage(k){
    save('page',k);clearTimeout(addressTimer);
    const update=()=>{if(n===k&&location.hash!=='#p='+k)try{history.replaceState(null,'','#p='+k)}catch{}};
    if(flowing())addressTimer=setTimeout(update,100);else update();
  }
  show=async function(p,point=null){
    if(!m||!Number.isFinite(Number(p)))return;
    const target=Math.max(1,Math.min(m.pages.length,Math.trunc(Number(p))));
    const previous=lastVisible,tracking=following;
    if(target===previous&&!view.hasAttribute('aria-busy')&&!paper.hidden){n=target;controls();if(point)positionOnOpen(false,point);return}
    const t=++seq;
    if(!tracking){stopScrollTween();resetMotion()}
    busy=!tracking;
    if(previous&&target!==previous&&!tracking)edgeSeek.pulse(target);
    n=target;nativePages.select(target);
    view.classList.add('loading');view.setAttribute('aria-busy','true');view.dataset.preparing='1';
    status.hidden=true;
    const waiting=setTimeout(()=>{
      if(t!==seq||tracking)return;
      status.classList.toggle('floating',!paper.hidden);
      status.textContent='Завантаження сторінки '+target+'…';status.hidden=false;
    },previous?300:80);
    try{
      let pages;
      for(let attempt=0;;attempt++){
        const plan=pagePlan(target);
        try{
          // During a fling, a neighbor can still be on screen after LRU eviction.
          const adjacent=tracking&&stage.querySelector('.neighbor[data-k="'+target+'"] canvas');
          if(adjacent&&adjacent.dataset.frame===plan[0].key)pages=[adjacent];
          else pages=await Promise.all(plan.map(s=>nativePages.request(s)));
          if(t!==seq)return;
          if(plan.map(s=>s.key).join('/')!==pagePlan(target).map(s=>s.key).join('/')){
            if(attempt<2)continue;
            if(pages.length!==(spread()&&pageFrames[target]?2:1))return show(target);
          }
          break;
        }catch(error){
          if(t!==seq)return;
          if(attempt)throw error;
          if(error.name!=='AbortError')await nativePages.invalidate(target);
          if(t!==seq)return;
        }
      }
      const old=previous&&!paper.hidden&&target!==previous?outgoing():null;
      const startTop=view.scrollTop;
      const canGlide=!point&&flowing()&&!tracking&&!motion.matches&&zoom<=1.01&&Math.abs(previous-target)===1;
      $('hits').replaceChildren();$('links').replaceChildren();
      const oldPage=$('pageSurface');
      nativePages.mount(pages[0]);
      preparedRight=pages[1]||(flowing()?oldPage:null);
      paper.hidden=false;delete view.dataset.preparing;
      try{fit()}finally{preparedRight=null}
      img.alt='Сторінка '+target;
      lastVisible=target;status.hidden=true;
      controls();edgeSeek.sync(target);positionOnOpen(tracking,point);savePage(target);recentPlaces.settled(target);
      if(canGlide&&Math.abs(view.scrollTop-startTop)<=view.clientHeight*2)glideToPage(startTop,view.scrollTop);
      old?.();
      links(target,t);paintHits();waitForReading();nativePages.warm(target);
    }catch(error){
      if(t!==seq)return;
      console.error('Native PDF page',target,error);
      paper.hidden=true;stage.hidden=true;fitted=null;status.hidden=false;
      status.textContent='Не вдалося завантажити сторінку. Натисніть для повтору.';
    }finally{
      clearTimeout(waiting);
      if(t===seq){
        busy=false;delete view.dataset.preparing;
        status.classList.remove('floating');view.classList.remove('loading');view.removeAttribute('aria-busy');
        if(!paper.hidden){nativePages.schedule(n);if(flowing())scheduleFollow()}
      }
    }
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
  stopKinetics();g=lastTap=null;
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
  lastTap=null;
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
  }
}
function flush(){
  if(frame){cancelAnimationFrame(frame);renderMove()}
}
// Track recent velocity, not total gesture length. Integrate by time, preserving
// fractional pixels so 60 Hz and 120 Hz displays have the same stopping distance.
function drift(end){
  if(motion.matches||clock()-end.time>95)return;
  const free=flowing()&&zoom<=1.01;
  const speed=Math.abs(end.vy);
  const boost=free?Math.min(1,Math.max(0,(speed-.5)/2.5)):0;
  const tau=180+180*boost;
  const vx=end.vx,vy=end.vy*(1+.46*boost);
  if(Math.hypot(vx,vy)<.14)return;
  const verticalLimit=Math.min(2700,view.clientHeight*3.25);
  const dx=vx*tau,dy=Math.max(-verticalLimit,Math.min(verticalLimit,vy*tau));
  const left=view.scrollLeft,top=view.scrollTop,start=clock();
  const maxX=view.scrollWidth-view.clientWidth,maxY=view.scrollHeight-view.clientHeight;
  const clamp=(v,limit)=>Math.max(0,Math.min(limit,v));
  function step(now){
    const decay=Math.exp(-Math.max(0,now-start)/tau),travel=1-decay;
    const x=clamp(left-dx*travel,maxX),y=clamp(top-dy*travel,maxY);
    view.scrollLeft=x;view.scrollTop=y;
    const rest=Math.max(Math.abs(x-clamp(left-dx,maxX)),Math.abs(y-clamp(top-dy,maxY)));
    if(rest>3&&Math.max(Math.abs(dx),Math.abs(dy))*decay/tau>.045)coast=requestAnimationFrame(step);
    else coast=0;
  }
  coast=requestAnimationFrame(step);
}
function single(pt,type,link=false){
  const turn=zoom<=1.01&&view.scrollWidth<=view.clientWidth+3;
  return {type,origin:pt,last:pt,time:clock(),start:clock(),vx:0,vy:0,link,
    left:view.scrollLeft,top:view.scrollTop,swipe:turn,
    vertical:turn&&!flowing()&&view.scrollHeight<=view.clientHeight+3};
}
function startTouch(e){
  e.stopImmediatePropagation();
  const wasMoving=!!coast;
  flush();stopKinetics();
  if(!m||paper.hidden||edgeSeek.active){g=null;return}
  const p=pts(e);
  if(p.length>=2){if(busy)return;e.preventDefault();pinch(...p)}
  else if(p.length===1){g=single(p[0],'pending',linkTarget(e));g.brake=wasMoving}
}
function moveTouch(e){
  e.stopImmediatePropagation();
  if(!g||busy&&g.type!=='swipe'&&g.type!=='pending')return;
  const p=pts(e);
  if(p.length>=2){
    if(busy)return;if(g.type!=='pinch')pinch(...p);
    g.pair=p;
  }else if(p.length===1&&g.type!=='pinch'){
    const pt=p[0],dx=pt.x-g.origin.x,dy=pt.y-g.origin.y;
    if(g.type==='pending'){
      if(Math.hypot(dx,dy)<8)return;
      g.alongY=g.vertical&&Math.abs(dy)>1.25*Math.abs(dx);
      g.type=g.alongY||g.swipe&&Math.abs(dx)>1.35*Math.abs(dy)?'swipe':'pan';
      lastTap=null;
    }
    const now=clock(),dt=Math.max(6,now-g.time);
    const speed=flowing()&&zoom<=1.01?4.6:2.6;
    const v=(prev,d)=>(dt>85?0:.36*prev)+.64*Math.max(-speed,Math.min(speed,d/dt));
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
    if(end.brake){e.preventDefault();blocked=clock()+320;lastTap=null;return}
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
  if(end.type==='swipe'&&t){
    const dx=t.clientX-end.origin.x,dy=t.clientY-end.origin.y;
    const delta=end.alongY?dy:dx,len=Math.abs(delta),cross=Math.abs(end.alongY?dx:dy);
    const flick=len>=25&&len/Math.max(1,clock()-end.start)>.46;
    const threshold=Math.min(78,(end.alongY?view.clientHeight:view.clientWidth)*.15);
    if((flick||len>threshold)&&len>1.3*cross){
      const target=Math.max(1,Math.min(m.pages.length,n+(delta<0?1:-1)*stepPage()));
      edgeSeek.pulse(target);
      if(target!==n)show(target);
    }
  }else if(end.type==='pan')drift(end);
  else if(end.type==='pinch'&&Math.abs(zoom-1)<.04){zoom=1;fit();centerPageHorizontal()}
}

const opts={capture:true,passive:false};
view.addEventListener('touchstart',startTouch,opts);
view.addEventListener('touchmove',moveTouch,opts);
view.addEventListener('touchend',endTouch,opts);
view.addEventListener('touchcancel',e=>{e.stopImmediatePropagation();resetMotion();blocked=clock()+300},opts);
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
  if(typeof ResizeObserver==='function'){const ro=new ResizeObserver(queueMeasure);ro.observe(view)}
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
    if(e.defaultPrevented||!m||panel.open||$('jump').open||$('viewSettings').open||(e.target instanceof Element&&!!e.target.closest('#fastGrip,input,textarea,select,[contenteditable="true"]'))||e.ctrlKey||e.metaKey||e.altKey||e.isComposing)return;
    const k=e.key;
    let action=null;
    if(k==='+'||k==='=')action=()=>zoomAt(zoom*1.25);
    else if(k==='-'||k==='−')action=()=>zoomAt(zoom/1.25);
    else if(k==='0')action=()=>{zoom=1;fit();centerPageStart()};
    else if(k==='f'||k==='F')action=()=>reading(!document.body.classList.contains('reading'));
    else if(k==='PageDown'||k==='PageUp')action=()=>show(n+(k==='PageDown'?1:-1)*stepPage());
    else if(k==='ArrowLeft'||k==='ArrowRight'){
      const dx=k==='ArrowRight'?1:-1;
      action=()=>{if(zoom>1.01&&view.scrollWidth>view.clientWidth+3)view.scrollLeft+=dx*Math.max(40,view.clientWidth*.15);else show(n+dx*stepPage())};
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
  const key='charnley-preview-display-v2';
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
    stage.style.setProperty('--ao-display-filter',parts.join(' ')||'none');
    for(const name of fields){
      const input=$('adjust-'+name);
      input.value=String(values[name]);input.style.setProperty('--level',100*(input.valueAsNumber-input.min)/(input.max-input.min)+'%');$('value-'+name).textContent=values[name]+'%';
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
    readingPosition={left:view.scrollLeft,top:view.scrollTop,page:n,zoom,layout:chosenLayout,width:view.clientWidth,height:view.clientHeight};
    centerAfterClose=center;
  }
  function restorePosition(position,center){
    if(position?.width!==view.clientWidth||position?.height!==view.clientHeight||chosenLayout!==position?.layout||!position||position.page!==n||position.zoom!==zoom||paper.hidden)return;
    view.scrollLeft=position.left;
    view.scrollTop=position.top;
    if(center)centerPageHorizontal();
  }
  $('trimMargins').addEventListener('trimchange',()=>rememberPosition());
  $('gutter').addEventListener('gapchange',()=>rememberPosition());
  $('uiSize').addEventListener('uisized',()=>rememberPosition(centerAfterClose));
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
    const title=document.createElement('strong');title.textContent=pageReference(n);
    locationBox.append(title,document.createTextNode(current?' · '+[...ancestors(current),current].map(x=>x.title).join(' / '):' · Початок книги'));
  }
  function expandCurrent(){currentPath();for(const a of ancestors(current))expanded.add(a.id)}
  function scrollCurrent(){
    requestAnimationFrame(()=>list.querySelector('[data-current="true"]')?.scrollIntoView({block:'center',inline:'nearest'}));
  }
  function jump(node){
    rememberJump(node.page);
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
    const go=document.createElement('button');go.type='button';go.className='toc-go';go.setAttribute('aria-label',node.title+', '+pageReference(node.page));
    if(node===current)go.setAttribute('aria-current','location');
    const labels=document.createElement('span');labels.className='toc-go-label';const title=document.createElement('span');title.className='toc-go-title';title.textContent=node.title;labels.append(title);
    if(flat&&node.parent){const ctx=document.createElement('span');ctx.className='toc-go-context';ctx.textContent=ancestors(node).map(x=>x.title).join(' › ');labels.append(ctx)}
    const p=document.createElement('span');p.className='toc-page';p.textContent=pageReference(node.page);go.append(labels,p);go.onclick=()=>jump(node);row.append(go);return row;
  }
  function render(){
    if(!active||!nodes.length)return;
    currentPath();
    const tree=document.createElement('div');tree.className='toc-tree';
    if(query){
      const words=norm(query).split(' ').filter(Boolean);
      const matches=nodes.filter(x=>words.every(w=>x.key.includes(w))||norm(m.pages[x.page-1].label)===norm(query));
      for(const node of matches.slice(0,limit))tree.append(rowFor(node,true));
      $('note').textContent='Знайдено: '+matches.length+' із '+nodes.length;
      if(!matches.length){const e=document.createElement('div');e.className='toc-empty';e.textContent='Нічого не знайдено. Спробуйте інший запит.';tree.append(e)}
      if(matches.length>limit){const more=document.createElement('button');more.type='button';more.className='toc-more';more.textContent='Показати ще '+Math.min(100,matches.length-limit);more.onclick=()=>{const y=list.scrollTop;limit+=100;render();list.scrollTop=y};tree.append(more)}
    }else{
      function visit(x){tree.append(rowFor(x,false));if(expanded.has(x.id))for(const c of x.children)visit(c)}
      for(const x of roots)visit(x);
      $('note').textContent='У змісті — '+nodes.length+' пунктів';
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
function pageName(i){
 const label=m.pages[i-1].label;
 return ({Cover:'Обкладинка',Blank:'Вступ'})[label]||(/^\d+[aа]?$/iu.test(label)?'с. '+label:label);
}
function excerpt(text,q){
 const i=Math.max(0,norm(text).indexOf(q)),a=Math.max(0,i-45),b=i+q.length+68;
 return (a?'…':'')+text.slice(a,b)+(b<text.length?'…':'');
}
function rememberJump(p){
 if(p===n)return;
 const place=readingPoint();jumps.push({p:n,place});if(place)recentPlaces.add(place);
 if(jumps.length>20)jumps.shift();
}
function paintTrack(p){
 uiProgress.style.setProperty('--pos',100*(p-1)/(m.pages.length-1)+'%');
 uiProgress.setAttribute('aria-valuetext',seekLabel(p));
}
(()=>{
 const icon=d=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+d+'"/></svg>';
 const book=icon('M12 6C9.6 4.3 6.7 3.9 3.5 4.5a1.3 1.3 0 0 0-1 1.3v11.4c0 .7.5 1.2 1.2 1.1 3.1-.6 6 .1 8.3 1.7 2.3-1.6 5.2-2.3 8.3-1.7.7.1 1.2-.4 1.2-1.1V5.8a1.3 1.3 0 0 0-1-1.3C17.3 3.9 14.4 4.3 12 6v14M6 8.6q1.5 0 2.7.5M18 8.6q-1.5 0-2.7.5');
 const flag=icon('M7.75 3.25h8.5a2.25 2.25 0 0 1 2.25 2.25v14.25a.65.65 0 0 1-1 .55L12 16.8l-5.5 3.5a.65.65 0 0 1-1-.55V5.5a2.25 2.25 0 0 1 2.25-2.25Z');
 const railIcon=icon('M5 4h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V6q0-2 2-2M9 4v16');
 const header=document.querySelector('header'),sub=header.querySelector('p'),desk=document.createElement('div');
 const credit=sub.textContent;
 desk.id='workspace';view.before(desk);desk.append(view);
 const aside=document.createElement('aside');
 aside.id='rail';aside.ariaLabel='Частини книги';desk.prepend(aside);
 aside.innerHTML='<div class="railTop"><strong>Частини книги</strong><button id="fold" aria-label="Сховати бічну панель" title="Сховати бічну панель">'+railIcon+'</button></div><nav id="parts"></nav><button id="allMarks">'+flag+'Закладки <span></span></button><small></small>';
 aside.querySelector('small').textContent=credit.replace(' · ','\n');
 $('toc').innerHTML=book+'<span>Зміст</span>';
 $('quickSearch').insertAdjacentHTML('beforeend','<span>Пошук у книзі</span><kbd>/</kbd>');
 const theme=$('theme');
 const duplicate=theme.cloneNode(true);duplicate.id='themeTop';duplicate.onclick=()=>theme.click();
 header.insertBefore(duplicate,$('full'));
 const ret=$('backJump').cloneNode(true);ret.id='returnPage';ret.onclick=()=>$('backJump').click();
 document.querySelector('.nav-group').prepend(ret);
 // Build the desktop list only when the reader asks for it.
 const wide=matchMedia('(min-width:1000px)'),railPref=$('showChapters');
 const buttons=[];
 let activePart=-1;
 function updateRail(){
   if(!m||!wide.matches||!railPref.checked)return;
   if(!buttons.length){
     const list=document.createDocumentFragment();
     chapters.forEach(({page,title},i)=>{
       const b=document.createElement('button'),span=document.createElement('span');
       if(!i)span.innerHTML=book;else span.textContent=String(i).padStart(2,'0');
       b.append(span,document.createTextNode(title));
       b.onclick=()=>{rememberJump(page);show(page)};
       list.append(b);buttons.push(b);
     });
     $('parts').append(list);
   }
   const i=byPage[n];
   if(i===activePart)return;
   buttons[activePart]?.removeAttribute('aria-current');
   buttons[i].setAttribute('aria-current','location');
   activePart=i;
   requestAnimationFrame(()=>buttons[i].scrollIntoView({block:'nearest',behavior:'instant'}));
 }
 function toggleRail(){
   desk.classList.toggle('folded',!railPref.checked);
   activePart=-1;
   if(m){fit();updateRail()}
 }
 railPref.checked=read('chaptersEnabled',false)===true;
 railPref.onchange=()=>{save('chaptersEnabled',railPref.checked);toggleRail()};
 $('fold').onclick=()=>{railPref.checked=false;railPref.onchange();$('toc').focus({preventScroll:true})};
 wide.addEventListener('change',toggleRail);
 toggleRail();


 $('allMarks').onclick=()=>{panel.showModal();setTab('marks')};
 const before=controls;
 controls=function(){
  before();$('allMarks').disabled=!m;
  if(!m)return;
  if(!$('mark').firstElementChild)$('mark').innerHTML=flag;
  $('mark').title=marks.includes(n)?'Прибрати закладку':'Додати закладку';$('mark').setAttribute('aria-label',$('mark').title);
  $('allMarks').querySelector('span').textContent=marks.length;
  const title=sectionName(n);
  sub.textContent=n===1?(matchMedia('(min-width:1000px)').matches?'Український переклад':'Переклад · д-р Василь Шлемко'):title;
  sub.title=title;
  updateCounter();
  ret.hidden=!jumps.length;ret.disabled=!jumps.length;
  if(jumps.length)ret.title='Назад · '+pageName(jumps.at(-1).p);
  updateRail();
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
function hideBars(manual=false){if(!manual&&$('pinBars').checked)return;
  if(pageBody.classList.contains('quiet')||pageBody.classList.contains('reading')||
     document.querySelector('dialog[open]')||scrubbing||!m||paper.hidden)return;
  if(document.activeElement?.matches('input:focus'))document.activeElement.blur();
  pageBody.classList.add('quiet');
  for(const b of bars)b.inert=true;
}
function toggleBars(){
  if(pageBody.classList.contains('reading')){reading(false);return}
  if(pageBody.classList.contains('quiet'))revealBars();
  else hideBars(true);
}
function waitForReading(){
  clearTimeout(idleTimer);
  if($('pinBars').checked||!matchMedia('(pointer:coarse)').matches)return;
  idleTimer=setTimeout(()=>{
    if(!document.activeElement?.matches('input,button:focus-visible')&&!view.hasAttribute('aria-busy'))hideBars()
  },6000);
}
function measureBars(){
  if(pageBody.classList.contains('reading')){fit();return}
  for(const [i,key] of ['--head','--foot'].entries())
    document.documentElement.style.setProperty(key,bars[i].offsetHeight+'px');
  fit();
}
measureBars();
if(window.ResizeObserver){
  const watch=new ResizeObserver(queueMeasure);
  for(const b of bars)watch.observe(b);
}
let measureFrame=0;
function queueMeasure(){
 if(measureFrame||document.hidden)return;
 measureFrame=requestAnimationFrame(()=>{measureFrame=0;const finish=profiles.rotate();measureBars();finish?.()});
}
window.addEventListener('resize',queueMeasure);
window.addEventListener('pageshow',queueMeasure);
document.addEventListener('visibilitychange',()=>{
 if(!document.hidden){queueMeasure();waitForReading()}
 else{cancelAnimationFrame(measureFrame);measureFrame=0;clearTimeout(idleTimer)}
});
for(const bar of bars){
  bar.addEventListener('pointerdown',()=>clearTimeout(idleTimer));
  bar.addEventListener('pointerup',waitForReading);
}
for(const dialog of document.querySelectorAll('dialog')){
  dialog.addEventListener('close',()=>{if(!dialog.open){revealBars();waitForReading()}});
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
 '<details id="guide"><summary>Жести й клавіші</summary><p>Торкніться сторінки, щоб сховати або повернути панелі. Двічі торкніться потрібного фрагмента, щоб збільшити його або відновити масштаб.</p><p>Гортайте одним пальцем ліворуч або праворуч. На збільшеній сторінці один палець пересуває зображення, а два змінюють масштаб.</p><p>На комп’ютері підведіть курсор до верхнього або нижнього краю, щоб повернути панелі. Клавіші ← → гортають сторінки, + і − змінюють масштаб, 0 скидає його, F вмикає режим читання, Esc повертає панелі. Пробіл показує або приховує панелі, Ctrl + F відкриває пошук, B додає або знімає закладку.</p></details>');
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
  turned=true;const target=Math.max(1,Math.min(m.pages.length,n+Math.sign(trackDistance)*stepPage()));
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



// Only the preview uses these preferences. Never save a half-rendered page.
const themeSwitch=$('darkTheme');
let resume=read('fullPagePosition',null),positionTimer;
// The old preview used automatic trimming. Only an explicit opt-in enables it here.
const trimSwitch=$('trimMargins');
let cropped=read('cropOptIn',false)===true,pageFrames=[];
trimSwitch.checked=cropped;
function refreshFrames(){
  pageFrames=m.pages.map(p=>cropped&&p.crop?p.crop:{x:0,y:0,width:p.width,height:p.height});
}
function setupPages(){
  indexSections();
  refreshFrames();
  if(resume&&Boolean(resume.cropped)!==cropped)resume=null;
  fitMode='height';
  if(resume&&Number.isFinite(resume.z)&&['height','width'].includes(resume.mode)){
    zoom=Math.max(.75,Math.min(5,resume.z));fitMode=resume.mode;
  }
  profiles.start();
}
function readingPoint(){
  if(!m||paper.hidden||view.hasAttribute('aria-busy')||!view.clientWidth||!view.clientHeight||!fitted||fitted.n!==n)return null;
  const w=view.clientWidth,h=view.clientHeight;
  return {p:n,cropped,z:zoom,mode:fitMode,w,h,layout:chosenLayout,left:view.scrollLeft,top:view.scrollTop,a:readAnchor(w/2,h/2)};
}
function storePosition(){
  const point=readingPoint();
  if(point){save('fullPagePosition',point);profiles.saveCurrent()}
}
function queuePosition(){clearTimeout(positionTimer);positionTimer=setTimeout(storePosition,140)}
function positionOnOpen(tracking,point){
  const saved=point??resume;resume=null;
  if(saved?.p===n&&Boolean(saved.cropped)===cropped&&saved.a&&Number.isFinite(saved.a.fx)&&Number.isFinite(saved.a.fy)){
    if(saved.layout===chosenLayout&&saved.z===zoom&&saved.mode===fitMode&&saved.w===view.clientWidth&&saved.h===view.clientHeight)view.scrollTo(saved.left,saved.top);
    else restoreAnchor(saved.a,view.clientWidth/2,view.clientHeight/2);
  }else if(!tracking)centerPageStart();
  queuePosition();
}
view.addEventListener('scroll',queuePosition,{passive:true});
window.addEventListener('pagehide',storePosition);
document.addEventListener('visibilitychange',()=>{if(document.hidden)storePosition()});
const syncTheme=()=>{themeSwitch.checked=document.body.classList.contains('dark')};
syncTheme();$('theme').addEventListener('click',syncTheme);
themeSwitch.onchange=()=>$('theme').click();


$('pinBars').checked=read('pinBars',false);
$('pinBars').onchange=()=>{save('pinBars',$('pinBars').checked);revealBars();waitForReading()};
function updateCounter(){
 const right=spread()&&m.pages[n]?pageName(n+1):'';
 const label=pageName(n)+(right.startsWith('с. ')&&pageName(n).startsWith('с. ')?'–'+right.slice(3):'');
 $('printed').textContent=label;
 $('jumpOpen').title=label+' · Перейти до сторінки';
 $('currentLabel').textContent=label;
 $('currentLabel').hidden=/^с\. \d+[aа]?(–\d+[aа]?)?$/iu.test(label);
 $('total').textContent=(right?n+'–'+(n+1):'Арк. '+n)+' / '+m.pages.length;
 $('jumpOpen').ariaLabel=label+', аркуш '+n+' із '+m.pages.length+'. Перейти до сторінки';
}
{
 const dialog=$('jump'),field=$('page'),note=$('jumpNote');
 const numeric=label=>/^\d+[aа]?$/iu.test(label);
 const canonical=label=>norm(label).replace(/^0+(?=\d)/,'').replace(/а$/,'a');
 let byLeaf=false;
 function promptPage(leaf){
   byLeaf=leaf;
   $('printMode').setAttribute('aria-pressed',String(!leaf));
   $('leafMode').setAttribute('aria-pressed',String(leaf));
   $('jumpLabel').textContent=leaf?'Номер аркуша':'Друкована сторінка';
   field.value=leaf?n:numeric(m.pages[n-1].label)?m.pages[n-1].label:'';
   field.removeAttribute('aria-invalid');
   note.textContent=leaf?'Від 1 до '+m.pages.length:'Введіть номер, надрукований у книзі.';
   field.focus({preventScroll:true});field.select();
 }
 $('jumpOpen').onclick=()=>{if(!m)return;dialog.showModal();promptPage(!numeric(m.pages[n-1].label))};
 $('jumpClose').onclick=()=>dialog.close();
 $('leafMode').onclick=()=>promptPage(true);
 $('printMode').onclick=()=>promptPage(false);
 field.oninput=()=>{field.removeAttribute('aria-invalid');note.textContent=''};
 $('jumpForm').onsubmit=e=>{
   e.preventDefault();
   const q=canonical(field.value);
   const target=byLeaf?(/^\d+$/.test(q)?Number(q):0):numeric(q)?m.pages.findIndex(p=>canonical(p.label)===q)+1:0;
   if(target<1||target>m.pages.length){
     note.textContent=byLeaf?'Виберіть аркуш від 1 до '+m.pages.length+'.':'Такої сторінки немає. Перевірте номер або виберіть «Аркуш».';
     field.setAttribute('aria-invalid','true');field.focus();return;
   }
   dialog.close();rememberJump(target);show(target);
 };
 function onBackdrop(e){
   if(e.target!==dialog)return false;
   const r=dialog.getBoundingClientRect();
   return e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom;
 }
 let startedOutside=false;
 dialog.onpointerdown=e=>{startedOutside=onBackdrop(e)};
 dialog.onpointercancel=()=>{startedOutside=false};
 dialog.onclick=e=>{
   if(startedOutside&&onBackdrop(e))dialog.close();
   startedOutside=false;
 };
 dialog.addEventListener('close',()=>{startedOutside=false});
}


trimSwitch.onchange=()=>{
  if(!m||paper.hidden||view.hasAttribute('aria-busy')){trimSwitch.checked=cropped;return}
  const anchor=readAnchor(view.clientWidth/2,view.clientHeight/2);
  const old=pageFrames[n-1];
  const x=old.x+anchor.fx*old.width,y=old.y+anchor.fy*old.height;
  cropped=trimSwitch.checked;
  save('cropOptIn',cropped);
  refreshFrames();
  const now=pageFrames[n-1];
  stage.querySelectorAll('.neighbor').forEach(el=>el.remove());
  fit();
  if(zoom===1&&!flowing())centerPageStart();
  else if(anchor.paired)restoreAnchor(anchor,view.clientWidth/2,view.clientHeight/2);
  else restoreAnchor({fx:(x-now.x)/now.width,fy:(y-now.y)/now.height},view.clientWidth/2,view.clientHeight/2);
  links(n,seq);paintHits();storePosition();
  trimSwitch.dispatchEvent(new Event('trimchange'));
};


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



/* Local vector glyphs. Browser-native inputs retain focus, keyboard and touch. */
(()=>{
 const glyphs={
   darkTheme:'<path fill="currentColor" stroke="none" d="M20.9 14.7A9.3 9.3 0 0 1 9.3 3.1a9.35 9.35 0 1 0 11.6 11.6Z"/><path d="M16.5 4v5m-2.5-2.5h5"/>',
   trimMargins:'<path d="M6 2v14a2 2 0 0 0 2 2h14M2 6h14a2 2 0 0 1 2 2v14"/>',
   showChapters:'<rect x="3" y="4" width="18" height="16" rx="2.5"/><path d="M9 4v16m3-11h5m-5 4h4"/>',
   showEdge:'<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M7 8h6m-6 4h4m-4 4h6m4-7v6" />',
   pinBars:'<path transform="rotate(38 12 12)" d="M7 3h10M9 3v7l-3 3v1h12v-1l-3-3V3m-3 11v7"/>',
   filters:'<circle cx="12" cy="12" r="4.4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.4 1.4m11.2 11.2L19 19M5 19l1.4-1.4M17.6 6.4 19 5"/>',
   guide:'<path d="M9 13V4.5a1.6 1.6 0 0 1 3.2 0V11 8a1.55 1.55 0 0 1 3.1 0v3-2a1.55 1.55 0 0 1 3.1 0v3-1a1.5 1.5 0 1 1 3 0v3c0 4-2.7 7-6 7h-2c-3 0-4.4-1.4-6-3.6L4 13c-1-1.8.8-3.3 2.4-2.2Z"/>',
   brightness:'<circle cx="12" cy="12" r="4.3"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>',
   contrast:'<circle cx="12" cy="12" r="8.5"/><path fill="currentColor" stroke="none" d="M12 3.5a8.5 8.5 0 0 1 0 17Z"/>',
   sharpness:'<path d="M12 3 2.7 20h18.6Z"/><path d="M12 3v17" />',
   saturation:'<path d="M12 2c-1 2-7 8-7 12a7 7 0 0 0 14 0c0-4-6-10-7-12Z"/><path d="M8.5 14a3.5 3.5 0 0 0 3.5 3.5"/>',
   warmth:'<path d="M14.5 13.2V5a2.5 2.5 0 0 0-5 0v8.2a4.6 4.6 0 1 0 5 0ZM12 10v7m6-12h2m-2 4h1"/>',
   reset:'<path d="M4 4v6h6M4.4 10A8 8 0 1 1 5 16"/>',
   down:'<path d="m6 9 6 6 6-6"/>',
 };
 function svg(name){
   return '<svg class="settingGlyph" aria-hidden="true" viewBox="0 0 24 24">'+glyphs[name]+'</svg>';
 }
 function decorate(el,name){
   el.insertAdjacentHTML('afterbegin','<span class="symbolTile '+name+'">'+svg(name)+'</span>');
 }
 for(const name of ['darkTheme','trimMargins','pinBars','showEdge','showChapters'])decorate($(name).closest('label'),name);
 for(const name of ['filters','guide']){
    const summary=$(name).querySelector('summary');
    decorate(summary,name);summary.insertAdjacentHTML('beforeend',svg('down'));
 }
 $('resetDisplay').insertAdjacentHTML('afterbegin',svg('reset'));
 for(const input of document.querySelectorAll('.adjust-row input')){
   const key=input.id.slice(7);
   input.closest('.adjust-row').querySelector('label').insertAdjacentHTML('afterbegin',svg(key));
 }
 $('guide').querySelectorAll('p').forEach(p=>p.remove());
 $('guide').insertAdjacentHTML('beforeend',
  '<div class="shortcuts">'+[
   ['Один дотик','Показати або сховати панелі'],
   ['Свайп','Гортати вбік або вгору й униз. У стрічці торкніться сторінки, щоб спинити рух.'],
   ['Нижня шкала','Затримайте повзунок, щоб побачити мініатюру. Торкніться номера сторінки, щоб скопіювати посилання.'],
   ['Повзунок праворуч','Увімкніть у налаштуваннях. Потягніть до потрібної сторінки й відпустіть.'],
   ['Shift + ← →','Перейти між розділами, коли вибрано нижню шкалу.'],
   ['Два пальці','Змінити масштаб'],
   ['Подвійний дотик','Збільшити ділянку або повернути масштаб'],
   ['← →','Гортати сторінки'],
   ['+  −  0','Змінити або скинути масштаб'],
   ['Ctrl + F','Відкрити пошук'],
   ['B','Додати або зняти закладку'],
   ['Повернення','Натисніть стрілку повернення, щоб перейти назад. Утримуйте її, щоб відкрити історію.'],
   ['F3 / Shift + F3','Наступний або попередній результат пошуку. Дотик до лічильника відкриває список.'],
   ['Пробіл','Показати або сховати панелі'],
   ['F / Esc','Увійти в режим читання або вийти']
  ].map(([key,help])=>'<div><span>'+key+'</span><span>'+help+'</span></div>').join('')+'</div>');
 $('filters').querySelector('.settings-note').textContent='Для перегляду рентгенограм і клінічних зображень виберіть «Оригінал».';
 $('i-prev').innerHTML='<path d="m14.75 5.5-6.1 6.1a.57.57 0 0 0 0 .8l6.1 6.1"/>';
 $('i-next').innerHTML='<path d="m9.25 5.5 6.1 6.1a.57.57 0 0 1 0 .8l-6.1 6.1"/>';
 $('i-close').innerHTML='<path d="M6 6l12 12M18 6 6 18"/>';
 $('i-search').innerHTML='<circle cx="10.3" cy="10.3" r="6.95"/><path d="m15.5 15.5 5.1 5.1"/>';
 $('i-back').innerHTML='<path d="m8.6 5-5.3 5.3 5.3 5.3M3.8 10.3H14a6.7 6.7 0 0 1 6.7 6.7v1.75"/>';
 $('i-full').innerHTML='<path d="M8.5 4H6a2 2 0 0 0-2 2v2.5M15.5 4H18a2 2 0 0 1 2 2v2.5M20 15.5V18a2 2 0 0 1-2 2h-2.5M4 15.5V18a2 2 0 0 0 2 2h2.5"/>';
 $('i-exit').innerHTML='<path d="M3 8.5h4a1.5 1.5 0 0 0 1.5-1.5V3M21 8.5h-4A1.5 1.5 0 0 1 15.5 7V3M3 15.5h4A1.5 1.5 0 0 1 8.5 17v4M21 15.5h-4a1.5 1.5 0 0 0-1.5 1.5v4"/>';
 $('i-settings').innerHTML='<path d="M3 7h2.75M11.25 7H21M3 17h9.75M18.25 17H21"/><circle cx="8.5" cy="7" r="2.75"/><circle cx="15.5" cy="17" r="2.75"/>';
 $('i-target').innerHTML='<circle cx="12" cy="12" r="7.2"/><circle cx="12" cy="12" r="2.2"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3"/>';
 $('i-collapse').innerHTML='<path d="m7.5 4 4.5 4.5L16.5 4M7.5 20l4.5-4.5 4.5 4.5M4 12h16"/>';
 const tabIcons={
   tabToc:'<path d="M9 6h11M9 12h11M9 18h11M4 6h.5M4 12h.5M4 18h.5"/>',
   tabSearch:'<use href="#i-search"/>',
   tabMarks:'<path d="M6 5.5A2.25 2.25 0 0 1 8.25 3.25h7.5A2.25 2.25 0 0 1 18 5.5v15l-6-3.8-6 3.8Z"/>'
 };
 for(const [id,glyph] of Object.entries(tabIcons)){
   $(id).insertAdjacentHTML('afterbegin','<svg aria-hidden="true" viewBox="0 0 24 24">'+glyph+'</svg>');
 }
 function syncColor(){
   document.querySelector('meta[name=theme-color]').content=document.body.classList.contains('dark')?'#0b151e':'#edf5fb';
 }
 $('theme').addEventListener('click',syncColor);syncColor();
})();



// An independent position handle. Do not render or request intervening PDFs while seeking.
const edgeSeek=(()=>{
  const root=document.createElement('div');
  root.id='fastNav';root.hidden=true;
  root.innerHTML=`
    <div id="fastGrip" role="slider" aria-label="Швидке гортання" aria-orientation="vertical" tabindex="-1" aria-valuemin="1" aria-valuenow="1">
      <span class="grip" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M5 9h14M5 15h14"/></svg></span>
      <div id="fastTip" aria-hidden="true"></div>
    </div>`;
  $('workspace').append(root);
  const grip=$('fastGrip'),pref=$('showEdge'),display=makeHint($('fastTip'));
  let drag=null,hideTimer=0,shown=0,lastPulse=0;
  function place(k){
    if(!m||k===shown)return;
    shown=k;
    const count=m.pages.length;
    const pct=100*(k-1)/Math.max(1,count-1);
    grip.style.setProperty('--at',pct+'%');
    grip.setAttribute('aria-valuemax',count);
    grip.setAttribute('aria-valuenow',k);
    grip.setAttribute('aria-valuetext',seekLabel(k));
    display(k);if(drag)miniature.queue($('fastTip'),k);
  }
  function dismiss(){
    clearTimeout(hideTimer);hideTimer=0;
    root.classList.remove('visible');
  }
  function expire(){
    const left=lastPulse+1450-performance.now();
    if(left>0)hideTimer=setTimeout(expire,Math.ceil(left));
    else dismiss();
  }
  function pulse(k){
    if(root.hidden||!m||drag||document.hidden||paper.hidden)return;
    place(k);
    lastPulse=performance.now();
    if(hideTimer||document.querySelector('dialog[open]'))return;
    root.classList.add('visible');
    hideTimer=setTimeout(expire,1450);
  }
  function sync(k){
    if(root.hidden||drag)return;
    if(grip.tabIndex<0)grip.tabIndex=0;
    if(shown&&k!==shown)pulse(k);else place(k);
  }
  function move(e){
    if(!drag||drag.id!==e.pointerId)return;
    const dy=e.clientY-drag.start;
    if(!drag.moved&&Math.abs(dy)<3)return;
    drag.moved=true;
    const page=drag.origin+Math.round(dy*(m.pages.length-1)/drag.range);
    place(Math.min(m.pages.length,Math.max(1,page)));
  }
  function finish(commit){
    if(!drag)return;
    const {id,moved}=drag,k=shown;
    miniature.clear($('fastTip'));drag=null;
    root.classList.remove('seeking');
    if(grip.hasPointerCapture(id))grip.releasePointerCapture(id);
    if(commit&&moved&&k!==n){
      if(Math.abs(n-k)>stepPage())rememberJump(k);
      show(k);
    }else scheduleFollow();
    pulse(n);
  }
  const cancel=()=>finish(false);
  grip.addEventListener('pointerdown',e=>{
    if(root.hidden||!e.isPrimary||e.button!==0||!m||drag)return;
    e.preventDefault();stopScrollTween();clearTimeout(hideTimer);hideTimer=0;
    grip.setPointerCapture(e.pointerId);
    drag={id:e.pointerId,start:e.clientY,origin:shown,range:Math.max(1,root.clientHeight-grip.offsetHeight)};
    root.classList.add('visible','seeking');miniature.queue($('fastTip'),shown);
  });
  grip.addEventListener('pointermove',move);
  grip.addEventListener('pointerup',e=>{
    if(e.pointerId!==drag?.id)return;
    move(e);finish(true);
  });
  for(const type of ['pointercancel','lostpointercapture'])grip.addEventListener(type,e=>{
    if(e.pointerId===drag?.id)cancel();
  });
  document.addEventListener('pointerdown',e=>{
    if(drag&&drag.id!==e.pointerId)cancel();
  },true);
  for(const type of ['blur','resize','pagehide'])window.addEventListener(type,cancel);
  document.addEventListener('visibilitychange',()=>{if(document.hidden){cancel();dismiss()}});
  grip.addEventListener('focus',()=>pulse(n));
  grip.addEventListener('keydown',e=>{
    if(!m||drag||e.altKey||e.metaKey||e.ctrlKey)return;
    const steps={ArrowDown:1,ArrowUp:-1,ArrowRight:1,ArrowLeft:-1,PageDown:10,PageUp:-10,Home:1-n,End:m.pages.length-n};
    if(!Object.hasOwn(steps,e.key))return;
    e.preventDefault();e.stopPropagation();
    const k=Math.min(m.pages.length,Math.max(1,n+steps[e.key]));
    pulse(k);if(k!==n)show(k);
  });
  view.addEventListener('pointermove',e=>{
    if(!root.hidden&&e.pointerType==='mouse'&&!e.buttons&&innerWidth-e.clientX<44)pulse(n);
  },{passive:true});
  function apply(){
    cancel();dismiss();shown=0;
    root.hidden=!pref.checked;
    grip.tabIndex=-1;
    view.classList.toggle('customScroll',pref.checked);
    if(m)sync(n);
  }
  pref.checked=read('rightSeekEnabled',false)===true;
  pref.onchange=()=>{save('rightSeekEnabled',pref.checked);apply()};
  apply();
  return {pulse,sync,get active(){return !!drag}};
})();


// Typography is a preference of this preview. Never use document zoom or change page frames.
const interfaceType=(()=>{
 const slider=$('uiSize'),less=$('uiLess'),more=$('uiMore'),reset=$('uiReset');
 const min=Number(slider.min),max=Number(slider.max),step=Number(slider.step);
 const initial=read('uiPercent',100);
 let percent=Number.isInteger(initial)&&initial>=min&&initial<=max&&(initial-min)%step===0?initial:100;
 function display(){
   slider.value=String(percent);
   const value=percent+'%';
   slider.setAttribute('aria-valuetext',value);
   slider.style.setProperty('--level',100*(percent-min)/(max-min)+'%');
   $('uiValue').textContent=value;
   reset.setAttribute('aria-label','Розмір тексту '+value+'. Повернути 100%');
   less.disabled=percent===min;
   more.disabled=percent===max;
   document.body.style.setProperty('--ui',String(percent/100));
   document.body.classList.toggle('larger-text',percent>110);
 }
 function setSize(value){
   const next=Math.max(min,Math.min(max,value));
   if(next===percent)return;
   percent=next;
   display();
   save('uiPercent',percent);
   // Reuse the reader's normal anchor-preserving bar measurement before closing settings.
   queueMeasure();
   requestAnimationFrame(()=>{if($('viewSettings').open)slider.dispatchEvent(new Event('uisized'))});
 }
 less.onclick=()=>setSize(percent-step);
 more.onclick=()=>setSize(percent+step);
 reset.onclick=()=>setSize(100);
 slider.oninput=()=>setSize(slider.valueAsNumber);
 display();
 return {restore(value){
   if(Number.isInteger(value)&&value>=min&&value<=max&&(value-min)%step===0){
     percent=value;display();save('uiPercent',percent);
   }
 }};
})();


// One reading position for the book. Only presentation preferences vary between orientations.
const profiles=(()=>{
 const split=$('byRotation'),opacity=$('panelOpacity'),compact=$('compactBars');
 const landscape=matchMedia('(orientation:landscape)');
 const axis=()=>landscape.matches?'landscape':'portrait';
 let current=axis(),lastWidth=innerWidth,lastSaved='',initialized=false;
 const validAlpha=x=>Number.isInteger(x)&&x>=50&&x<=100&&x%5===0;
 function tint(value){
   const level=validAlpha(value)?value:65;
   opacity.value=String(level);
   opacity.style.setProperty('--level',(level-50)*2+'%');
   opacity.setAttribute('aria-valuetext',level+'%');
   $('opacityText').textContent=level+'%';
   document.body.style.setProperty('--panel-alpha',level+'%');
   document.body.classList.toggle('thin-tint',level<70);
 }
 function density(on){
   compact.checked=on===true;
   document.body.classList.toggle('compact-bars',compact.checked);
 }
 function snapshot(){
   return {layout:chosenLayout,z:zoom,mode:fitMode,gap:spreadGap,text:$('uiSize').valueAsNumber,
           compact:compact.checked,alpha:opacity.valueAsNumber};
 }
 function saveCurrent(){
   if(!initialized||!split.checked)return;
   const data=snapshot(),signature=current+JSON.stringify(data);
   if(lastSaved===signature)return;
   save('view-'+current,data);lastSaved=signature;
 }
 function restore(data){
   if(!data||!['single','scroll','spread'].includes(data.layout)||!['width','height'].includes(data.mode)
      ||!Number.isFinite(data.z)||data.z<.75||data.z>5||!Number.isInteger(data.gap)||data.gap<0||data.gap>20
      ||!validAlpha(data.alpha)||typeof data.compact!=='boolean')return false;
   if(JSON.stringify(snapshot())===JSON.stringify(data))return false;
   chosenLayout=data.layout;fitMode=data.mode;zoom=data.z;
   spreadGap=data.gap;previousGap=spreadGap||2;syncGap();
   modeChoice.querySelector('input[value="'+chosenLayout+'"]').checked=true;
   density(data.compact);tint(data.alpha);interfaceType.restore(data.text);
   save('layout',chosenLayout);save('spreadGap',spreadGap);save('compactBars',compact.checked);save('panelAlpha',data.alpha);
   return true;
 }
 function start(){
   current=axis();lastWidth=innerWidth;initialized=true;
   if(split.checked&&restore(read('view-'+current,null)))measureBars();
 }
 function rotate(){
   if(!initialized)return;
   const next=axis();
   // The on-screen keyboard can change viewport aspect without any device rotation.
   if(innerWidth===lastWidth&&document.activeElement?.matches('#search,#page,#copyManual'))return;
   lastWidth=innerWidth;
   if(next===current)return;
   saveCurrent();current=next;lastSaved='';
   if(!split.checked)return;
   const ready=fitted&&!paper.hidden&&!view.hasAttribute('aria-busy');
   const anchor=ready?readAnchor(fitted.cw/2,fitted.ch/2):null;
   const layout=chosenLayout;
   if(!restore(read('view-'+current,null)))return;
   stopScrollTween();
   return ()=>{
     if(!ready)return;
     // Keep the same page. Never restore a different orientation's old page number.
     if(layout!==chosenLayout&&zoom===1)centerPageStart();
     else if(anchor){
       if(anchor.paired&&!spread()){anchor.paired=false;anchor.fx=clampUnit(anchor.fx*2)}
       restoreAnchor(anchor,view.clientWidth/2,view.clientHeight/2);
     }
     controls();queuePosition();
     if($('viewSettings').open)$('uiSize').dispatchEvent(new Event('uisized'));
   };
 }
 split.checked=read('byRotation',true)!==false;
 tint(read('panelAlpha',65));density(read('compactBars',false));
 opacity.oninput=()=>{tint(opacity.valueAsNumber);save('panelAlpha',opacity.valueAsNumber);saveCurrent()};
 compact.onchange=()=>{
   density(compact.checked);save('compactBars',compact.checked);saveCurrent();queueMeasure();
   requestAnimationFrame(()=>$('uiSize').dispatchEvent(new Event('uisized')));
 };
 split.onchange=()=>{save('byRotation',split.checked);lastSaved='';saveCurrent()};
 $('viewSettings').addEventListener('change',saveCurrent);
 $('viewSettings').addEventListener('close',saveCurrent);
 for(const target of [$('search'),$('page'),$('copyManual')])target.addEventListener('blur',queueMeasure);
 return {start,rotate,saveCurrent};
})();

// Only the preview keeps a small local list of places. A quick swipe through a page isn't a visit.
const recentPlaces=(()=>{
 const dialog=$('jump'),main=$('jumpMain'),history=$('historyView'),list=$('historyList');
 const saved=read('places',[]);
 let places=Array.isArray(saved)?saved.filter(point=>point&&Number.isInteger(point.p)&&point.p>0&&point.p<=293&&
   Number.isFinite(point.a?.fx)&&Number.isFinite(point.a?.fy)&&Number.isFinite(point.left)&&Number.isFinite(point.top)).slice(0,20):[];
 let timer=0,copyToken=0,confirmClear=false;
 function add(place){
   if(!place)return;
   places=[place,...places.filter(x=>x.p!==place.p)].slice(0,20);
   save('places',places);
 }
 function settled(k){
   clearTimeout(timer);
   timer=setTimeout(()=>{if(n===k&&!document.hidden)add(readingPoint())},1200);
 }
 function showList(){
   if(!m)return;
   if(panel.open)panel.close();
   ++copyToken;
   main.hidden=true;history.hidden=false;$('jumpTitle').textContent='Історія переходів';
   const items=document.createDocumentFragment();
   for(const place of places){
     if(place.p===n)continue;
     const row=document.createElement('button'),title=document.createElement('span'),page=document.createElement('span');
     row.type='button';title.textContent=sectionName(place.p);
     page.className='where';page.textContent=pageReference(place.p);row.append(title,page);
     row.onclick=()=>{
       dialog.close();findResults.close();rememberJump(place.p);show(place.p,place);
     };
     items.append(row);
   }
   confirmClear=false;
   $('historyClear').textContent='Очистити історію';
   $('historyClear').hidden=!items.childElementCount;
   if(!items.childElementCount){
     const empty=document.createElement('p');
     empty.textContent='Тут з’являться останні 20 місць читання.';items.append(empty);
   }
   list.replaceChildren(items);
   if(!dialog.open)dialog.showModal();
   dialog.scrollTop=0;list.scrollTop=0;$('jumpClose').focus({preventScroll:true});
 }
 $('historyOpen').onclick=showList;
 $('historyClear').onclick=()=>{
   if(!confirmClear){confirmClear=true;$('historyClear').textContent='Підтвердити очищення';return}
   clearTimeout(timer);places=[];save('places',places);jumps=[];controls();showList();
 };
 // A hold must not trigger the normal return on release, even with touch-synthesized clicks.
 // On a touch screen the synthesized click can land on the newly opened
 // modal or its backdrop. Consume just that click, never the next press.
 let heldClick=false;
 document.addEventListener('pointerdown',()=>{heldClick=false},true);
 document.addEventListener('click',e=>{
   if(!heldClick||e.detail===0)return;
   heldClick=false;e.preventDefault();e.stopImmediatePropagation();
 },true);
 function bindHold(button){
   let pending=null;
   const cancel=()=>{if(pending)clearTimeout(pending.timer);pending=null};
   const open=()=>{cancel();heldClick=true;showList()};
   button.setAttribute('aria-description','Утримуйте, щоб відкрити історію переходів');
   button.addEventListener('pointerdown',e=>{
     if(!e.isPrimary||e.button!==0||button.disabled)return;
     cancel();
     pending={id:e.pointerId,x:e.clientX,y:e.clientY,timer:setTimeout(open,480)};
   });
   button.addEventListener('pointermove',e=>{
     if(pending?.id===e.pointerId&&Math.hypot(e.clientX-pending.x,e.clientY-pending.y)>10)cancel();
   });
   for(const event of ['pointerup','pointerleave','pointercancel','lostpointercapture'])button.addEventListener(event,cancel);
   window.addEventListener('blur',cancel);
   document.addEventListener('visibilitychange',cancel);
   button.addEventListener('contextmenu',e=>{e.preventDefault();if(!dialog.open)open()});
   button.addEventListener('keydown',e=>{
     if(e.shiftKey&&e.key==='Enter'){e.preventDefault();if(!e.repeat)showList()}
   });
 }
 bindHold($('returnPage'));bindHold($('backJump'));
 const status=$('copyStatus'),manual=$('copyManual');
 function clearCopy(){
   ++copyToken;status.hidden=manual.hidden=true;manual.value='';status.textContent='';
 }
 function normal(){
   clearCopy();main.hidden=false;history.hidden=true;$('jumpTitle').textContent='Перейти до сторінки';
   const pair=spread()&&n<m.pages.length;
   $('copyRight').hidden=!pair;$('pairLabel').hidden=!pair;
   for(const [i,button] of [$('copyLink'),$('copyRight')].entries()){
     if(i&&!pair)continue;
     const p=n+i;
     const label=pageReference(p);
     button.querySelector('span').textContent=pair?label:'Копіювати посилання';
     button.setAttribute('aria-label','Копіювати посилання · '+label);
     button.onclick=()=>copy(p);
   }
 }
 async function copy(p){
   clearCopy();const token=copyToken;
   const url=new URL(location.pathname,location.origin);
   url.hash='p='+p;
   try{
     await navigator.clipboard.writeText(url.href);
     if(token!==copyToken||!dialog.open)return;
     status.textContent='Посилання скопійовано · '+pageReference(p);status.hidden=false;
   }catch{
     if(token!==copyToken||!dialog.open)return;
     status.textContent='Скопіюйте виділене посилання';status.hidden=false;
     manual.value=url.href;manual.hidden=false;manual.focus();manual.select();
   }
 }
 manual.onclick=()=>manual.select();
 $('jumpOpen').addEventListener('click',normal,true);
 dialog.addEventListener('close',()=>{if(!dialog.open)clearCopy()});
 return {add,settled};
})();
