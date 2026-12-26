
// Only the preview uses these preferences. Never save a half-rendered page.
const trimSwitch=$('trimMargins'),themeSwitch=$('darkTheme');
let resume=read('position',null),positionTimer;
trimSwitch.checked=read('trim',true);
function pageGeometry(p){
  p.ow??=p.width;p.oh??=p.height;
  const [x,y,right,bottom]=trimSwitch.checked?p.box:[0,0,p.ow,p.oh];
  Object.assign(p,{x,y,width:right-x,height:bottom-y});
}
function setupPages(){
  m.pages.forEach(pageGeometry);
  if(resume&&Number.isFinite(resume.z)&&['height','width'].includes(resume.mode)){
    zoom=Math.max(.75,Math.min(5,resume.z));fitMode=resume.mode;
  }
}
function storePosition(){
  if(!m||paper.hidden||view.hasAttribute('aria-busy')||!view.clientWidth||!view.clientHeight||!fitted||fitted.n!==n)return;
  const w=view.clientWidth,h=view.clientHeight;
  save('position',{p:n,z:zoom,mode:fitMode,w,h,left:view.scrollLeft,top:view.scrollTop,a:readAnchor(w/2,h/2)});
}
function queuePosition(){clearTimeout(positionTimer);positionTimer=setTimeout(storePosition,140)}
function positionOnOpen(){
  const saved=resume;resume=null;
  if(saved?.p===n&&saved.a&&Number.isFinite(saved.a.fx)&&Number.isFinite(saved.a.fy)){
    if(saved.w===view.clientWidth&&saved.h===view.clientHeight)view.scrollTo(saved.left,saved.top);
    else restoreAnchor(saved.a,view.clientWidth/2,view.clientHeight/2);
  }else if(!following)centerPageStart();
  const current=document.querySelector('#parts [aria-current]');
  if(current&&$('rail').offsetWidth)current.scrollIntoView({block:'nearest',behavior:'instant'});
  queuePosition();
}
view.addEventListener('scroll',queuePosition,{passive:true});
window.addEventListener('pagehide',storePosition);
document.addEventListener('visibilitychange',()=>{if(document.hidden)storePosition()});
trimSwitch.onchange=()=>{
  if(!m||paper.hidden||view.hasAttribute('aria-busy')){trimSwitch.checked=!trimSwitch.checked;return}
  save('trim',trimSwitch.checked);
  const p=m.pages[n-1],a=readAnchor(view.clientWidth/2,view.clientHeight/2);
  const x=p.x+a.fx*p.width,y=p.y+a.fy*p.height;
  m.pages.forEach(pageGeometry);
  fit();restoreAnchor({fx:(x-p.x)/p.width,fy:(y-p.y)/p.height},view.clientWidth/2,view.clientHeight/2);
  links(n,seq);paintHits();queuePosition();
};
const syncTheme=()=>{themeSwitch.checked=document.body.classList.contains('dark')};
syncTheme();$('theme').addEventListener('click',syncTheme);
themeSwitch.onchange=()=>$('theme').click();

