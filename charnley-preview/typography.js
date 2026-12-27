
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

