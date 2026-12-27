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

