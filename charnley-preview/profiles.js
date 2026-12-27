// One reading position for the book. Only presentation preferences vary between orientations.
const profiles=(()=>{
 const split=$('byRotation'),opacity=$('panelOpacity'),compact=$('compactBars');
 const landscape=matchMedia('(orientation:landscape)');
 const axis=()=>landscape.matches?'landscape':'portrait';
 let current=axis(),lastWidth=innerWidth,lastSaved='',initialized=false;
 const validAlpha=x=>Number.isInteger(x)&&x>=50&&x<=100&&x%5===0;
 function tint(value){
   const level=validAlpha(value)?value:75;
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
 tint(read('panelAlpha',75));density(read('compactBars',false));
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
