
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
