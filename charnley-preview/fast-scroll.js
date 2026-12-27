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
