'use strict';
const books=[["clinical-atlas","Кольоровий атлас клінічної ортопедії",0,"/operative-approaches-reader/clinical-atlas/ao/"],["campbell","Оперативна ортопедія Кемпбелла",0,"/campbell-ua-reader/ao/?v=campbell-722"],["approaches","Хірургічні доступи в ортопедії та травматології",0,"/operative-approaches-reader/"],["strobel","Керівництво з артроскопічної хірургії",0,"/campbell-ua-data-1/strobel/ao/?v=strobel-722-20261225"],["ao","Принципи лікування переломів AO",1,"/ao-fracture-reader/"],["manual","Керівництво з внутрішньої фіксації AO-ASIF",1,"/campbell-ua-reader/manual/ao/?v=manual-722"],["trauma","Кольоровий атлас невідкладної травми",1,"/campbell-ua-data-1/trauma/ao/?v=reader-722"],["charnley","Закрите лікування поширених переломів",1,"/operative-approaches-reader/charnley/ao/"],["elbow","Посібник AO з лікування переломів. Лікоть і передпліччя",1,"/operative-approaches-reader/elbow-forearm/ao/"],["ankle","Лікування переломів стопи й надп’ятково-гомілкового суглоба",1,"/operative-approaches-reader/foot-ankle/ao/"],["tachdjian","Дитяча ортопедія Тахджяна",2,"/campbell-ua-data-2/tachdjian/ao/?v=tachdjian-722-20261225"],["rockwood","Роквуд і Вілкінс. Переломи у дітей",2,"/ao-fracture-reader/rockwood/ao/?v=reader-722"],["esin","Елястичний стабільний інтрамедулярний остеосинтез у дітей",2,"/campbell-ua-reader/esin/ao/?v=reader-722"],["solomin","Основні принципи зовнішньої фіксації за допомогою апарата Ілізарова",3,"/campbell-ua-reader/solomin/ao/?v=reader-722"],["nonunion","Лікування незрощень",3,"/ao-fracture-reader/nonunion/ao/?v=reader-722"],["osteotomies","Остеотомії при посттравматичних деформаціях",3,"/campbell-ua-data-1/osteotomies/ao/?v=osteotomies-20261226"],["infection","Засади лікування ортопедичної інфекції",4,"/operative-approaches-reader/infection/ao/?v=infection-20261226"],["diabetic-foot","Реконструкція діябетичної стопи",4,"/operative-approaches-reader/diabetic-foot/ao/"],["burn","Кольоровий атлас реконструктивної хірургії опіків",4,"/campbell-ua-data-1/burn/ao/?v=reader-722"],["soft-tissue","Лікування ушкоджень м’яких тканин в ортопедичній травматології",4,"/operative-approaches-reader/soft-tissue/ao/"]];
const groups=['Ортопедія та хірургічні доступи','Травматологія','Дитяча ортопедія','Реконструктивна хірургія','Інфекція та м’які тканини'];
const el=id=>document.getElementById(id),stage=el('stage'),main=document.querySelector('main'),input=document.querySelector('input'),home=document.title;
const installed=matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches;
const get=k=>{try{return localStorage.getItem('vs.library.'+k)}catch{return null}};
const put=(k,v)=>{try{localStorage.setItem('vs.library.'+k,v)}catch{}};
const getBook=id=>books.find(b=>b[0]===id);
let active,frame,save=()=>{},returnY=0,promptEvent;
function item(book,last=false){
 const a=document.createElement('a');a.href='#'+book[0];const span=document.createElement('span');
 if(last){const s=document.createElement('small');s.textContent='Продовжити читання';span.append(s)}
 span.append(book[1]);a.append(span);return a;
}
function catalog(){
 const last=getBook(get('last')),q=input.value.trim().toLowerCase(),list=el('catalog');
 el('recent').replaceChildren(...(last&&!q?[item(last,true)]:[]));list.replaceChildren();
 groups.forEach((label,i)=>{
  const match=books.filter(b=>b[2]===i&&b[1].toLowerCase().includes(q));
  if(!match.length)return;
  const h=document.createElement('h2'),s=document.createElement('section');h.textContent=label;
  for(const b of match)s.append(item(b));list.append(h,s);
 });
 if(!list.childElementCount)list.textContent='Спробуйте іншу назву';
}
function exit(){if(active){if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});history.replaceState(null,'',location.pathname+location.search);route()}}
function key(e){
 if(!active||e.ctrlKey||e.altKey||e.metaKey||e.repeat||e.target.closest('input,textarea,select,[contenteditable]')||e.target.ownerDocument.querySelector('dialog[open]'))return;
 if(e.key==='Escape'&&!document.fullscreenElement){e.stopImmediatePropagation();exit()}
 if(e.code==='KeyF'&&!installed&&stage.requestFullscreen){e.preventDefault();e.stopImmediatePropagation();if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});else stage.requestFullscreen({navigationUI:'hide'}).catch(()=>{})}
}
function bind(f,book){
 if(f!==frame)return;
 const w=f.contentWindow,d=f.contentDocument;if(!d)return;
 const view=d.getElementById('viewport'),paper=d.getElementById('paper'),page=d.getElementById('page');
 let start=null;
 d.addEventListener('keydown',key,true);
 d.addEventListener('touchstart',e=>{
  const t=e.touches[0];start=null;
  if(e.touches.length===1&&t.clientY<38&&Math.abs(t.clientX-w.innerWidth/2)<w.innerWidth*.23&&!e.target.closest('button,a,input,dialog'))start=[t.clientX,t.clientY];
 },{capture:true,passive:true});
 d.addEventListener('touchcancel',()=>start=null,true);
 d.addEventListener('touchend',e=>{const s=start,t=e.changedTouches[0];start=null;
  if(s&&t&&t.clientY-s[1]>88&&Math.abs(t.clientX-s[0])<40&&!e.touches.length)exit()
 },{capture:true,passive:true});
 if(!view||!paper||!page)return;
 if(!installed&&w.matchMedia('(pointer:fine)').matches)f.focus({preventScroll:true});
 let ready=false,tm,interacted=false;
 const interrupt=()=>{interacted=true;ready=true};
 for(const type of ['pointerdown','touchstart','keydown','wheel'])d.addEventListener(type,interrupt,{capture:true,passive:true,once:true});const id='position.'+book[0];
 const capture=()=>{
  if(!ready||(!interacted&&prev)||paper.hidden||!paper.clientWidth||f!==frame||!view.clientHeight)return;
  const p=Number(new URLSearchParams(w.location.hash.slice(1)).get('p')||page.value);
  if(!Number.isInteger(p)||p<1)return;
  const z=parseFloat(d.getElementById('zoomValue')?.textContent)/100;
  const v=view.getBoundingClientRect(),r=paper.getBoundingClientRect();
  if(!r.width||!r.height)return;
  put(id,JSON.stringify({p,z,sw:view.scrollWidth,sh:view.scrollHeight,cw:view.clientWidth,ch:view.clientHeight,left:view.scrollLeft,top:view.scrollTop,x:(v.left+view.clientWidth/2-r.left)/r.width,y:(v.top+view.clientHeight/2-r.top)/r.height,fit:d.getElementById('fit')?.getAttribute('aria-pressed')}));
 };
 save=capture;
 let prev;try{prev=JSON.parse(get(id))}catch{}
 let tries=0;
 const restore=()=>{
  if(f!==frame||interacted)return;
  if(++tries>360||!prev){ready=true;return}
  const sheet=d.getElementById('sheet');
  if(paper.hidden||!paper.clientWidth||Number(page.value)!==prev.p||(sheet&&sheet.tagName==='IMG'&&(!sheet.complete||sheet.naturalWidth<1||!sheet.clientWidth))){setTimeout(restore,90);return}
  try{
    const fit=d.getElementById('fit');
    if(fit&&prev.fit&&fit.getAttribute('aria-pressed')!==prev.fit&&fit.getAttribute('aria-pressed')!==null)fit.click();
    if(typeof w.zoomAt==='function'&&prev.z>=.75&&prev.z<=5)w.zoomAt(prev.z);
    const settle=()=>{
     if(interacted||f!==frame||paper.hidden||Number(page.value)!==prev.p)return;
     const v=view.getBoundingClientRect(),r=paper.getBoundingClientRect();
     if(!r.width||!r.height)return;
     if(Math.abs(prev.cw-view.clientWidth)<4&&Math.abs(prev.ch-view.clientHeight)<4&&Math.abs(prev.sw-view.scrollWidth)<6&&Math.abs(prev.sh-view.scrollHeight)<6){
       view.scrollTop=prev.top;view.scrollLeft=prev.left;
     }else if(Number.isFinite(prev.x)&&Number.isFinite(prev.y)){
       view.scrollLeft+=r.left+r.width*prev.x-v.left-view.clientWidth/2;
       view.scrollTop+=r.top+r.height*prev.y-v.top-view.clientHeight/2;
     }
    };
    if(sheet)sheet.addEventListener('load',()=>{requestAnimationFrame(()=>requestAnimationFrame(settle))},{once:true});
    settle();requestAnimationFrame(()=>requestAnimationFrame(settle));
    for(const ms of [110,450,1000,1800,3500,6500])setTimeout(settle,ms);
    setTimeout(()=>{ready=true},1280);
    return;
  }catch{}
  ready=true;
 };
 function later(){clearTimeout(tm);tm=setTimeout(capture,260)}
 view.addEventListener('scroll',later,{passive:true});
 for(const event of ['keyup','click','touchend','pointerup'])d.addEventListener(event,later,true);
 requestAnimationFrame(()=>requestAnimationFrame(restore));
}
function route(){
 const b=getBook(location.hash.slice(1));if(active===b)return;
 save();save=()=>{};frame?.remove();frame=null;
 if(!active)returnY=scrollY;
 active=b;main.hidden=!!b;stage.hidden=!b;document.body.classList.toggle('open',!!b);put('active',b?b[0]:'');
 document.title=b?b[1]:home;
 if(!b){catalog();scrollTo(0,returnY);return}
 put('last',b[0]);let p=0;try{p=JSON.parse(get('position.'+b[0]))?.p}catch{}
 const f=document.createElement('iframe');frame=f;f.title=b[1];f.allowFullscreen=true;f.src=b[3]+(Number.isInteger(p)&&p>0?'#p='+p:'');
 f.onload=()=>bind(f,b);stage.prepend(f);
}
el('back').onclick=exit;input.oninput=catalog;
addEventListener('hashchange',route);addEventListener('keydown',key,true);
addEventListener('pagehide',()=>save());document.addEventListener('visibilitychange',()=>{if(document.hidden)save()});
addEventListener('beforeinstallprompt',e=>{e.preventDefault();promptEvent=e;el('install').hidden=false});
el('install').onclick=()=>{if(promptEvent)promptEvent.prompt();el('install').hidden=true};
if(installed&&!location.hash&&getBook(get('active')))history.pushState(null,'','#'+get('active'));
catalog();route();
