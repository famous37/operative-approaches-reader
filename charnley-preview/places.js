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
