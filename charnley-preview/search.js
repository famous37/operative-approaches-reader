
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
function hitEntry(p,content,boxes){
 entry('',p);
 const btn=$('entries').lastElementChild.querySelector('button');
 btn.append(content);
 btn.onclick=()=>{
   clearTimeout(hitTimer);selectedHit={p,boxes};
   rememberJump(p);panel.close();
   Promise.resolve(show(p)).then(()=>{
     if(n!==p||!selectedHit)return;
     paintHits();
     const el=$('hits').firstElementChild;
     if(el)el.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'});
   });
 };
}
async function search(){
 const q=norm($('search').value),token=++searchSeq;
 $('entries').replaceChildren();$('entries').scrollTop=0;
 const note=$('note'),label=q.match(/^(?:с(?:тор)?\.?\s*)?(\d+[aа]?)$/u)?.[1]?.replace('а','a');
 if(label){saveQuery(q);
    const i=m.pages.findIndex(x=>String(x.label)===label);
    if(i>=0){entry('Друкована сторінка '+label,i+1);note.textContent='Аркуш '+(i+1)+' із '+m.pages.length;return}
 }
 if(q.length>1&&!label)saveQuery(q);const number=q.match(/^(?:рис(?:унок)?|мал(?:юнок)?|fig(?:ure)?|табл(?:иця)?|table|tab)\.?\s*№?\s*(\d+)$/u)?.[1];
 let count=0;
 if(number){
    m.pages.forEach((p,i)=>{
      for(const [title,box] of p.caps)if(title.match(/\d+/)?.[0]===number&&/^[тt]/iu.test(title)===/^[тt]/iu.test(q)){
        hitEntry(i+1,(/^[тt]/iu.test(q)?'Табл. ':'Рис. ')+number+' · '+sectionName(i+1),[box]);count++;break;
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
     hitEntry(i+1,fragment,boxes);count++;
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
