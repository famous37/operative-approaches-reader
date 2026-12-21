'use strict';
const $=id=>document.getElementById(id);
const view=$('viewport'),paper=$('paper'),img=$('sheet'),status=$('status'),panel=$('panel');
let m=null,n=1,zoom=1,fitMode=matchMedia('(min-width:900px) and (min-height:650px)').matches?'height':'width',seq=0,tab='toc',marks=[],searchData=null,searchSeq=0;
const prefix='operative-approaches-v1:';
function read(k,fallback){try{return JSON.parse(localStorage.getItem(prefix+k))??fallback}catch{return fallback}}
function save(k,v){try{localStorage.setItem(prefix+k,JSON.stringify(v))}catch{}}
marks=read('marks',[]);if(!Array.isArray(marks))marks=[];
document.body.classList.toggle('dark',read('dark',matchMedia('(prefers-color-scheme: dark)').matches)===true);
function controls(){
  const total=m?.pages.length||0;
  $('page').value=n;$('page').max=total||1;$('total').textContent='/ '+(total||'—');
  $('prev').disabled=!m||n<=1;$('next').disabled=!m||n>=total;
  for(const id of ['toc','mark','fit','minus','plus'])$(id).disabled=!m;
  $('mark').textContent=marks.includes(n)?'★':'☆';$('mark').setAttribute('aria-pressed',String(marks.includes(n)));
}
function fit(){}
async function show(){}
function links(target,t){
  if(t!==seq)return;
  const layer=$('links');layer.replaceChildren();
  for(const l of m.pages[target-1].links||[]){
    const a=document.createElement('a');
    Object.assign(a.style,{left:l.x+'%',top:l.y+'%',width:l.w+'%',height:l.h+'%'});
    if(l.page){a.href='#p='+l.page;a.setAttribute('aria-label','Перейти · '+pageName(l.page));a.onclick=e=>{e.preventDefault();show(l.page)};}
    else if(/^https?:\/\//i.test(l.url||'')){a.href=l.url;a.target='_blank';a.rel='noopener noreferrer';a.setAttribute('aria-label','Зовнішнє посилання');}
    else continue;
    layer.append(a);
  }
}
const norm=s=>String(s??'').normalize('NFC').toLocaleLowerCase('uk').replace(/[’‘ʼ]/g,"'").replace(/\s+/g,' ').trim();
function entry(title,page,context='',remove=false){
  const row=document.createElement('div');row.className='entry-row';
  const go=document.createElement('button');go.type='button';const p=document.createElement('span');p.className='pnum';p.textContent=pageName(page)+' · арк. '+page;
  go.append(p,document.createTextNode(title));if(context){const s=document.createElement('small');s.style.display='block';s.style.color='var(--muted)';s.textContent=context;go.append(s)}
  go.onclick=()=>{if(n!==page){jumps.push(n);if(jumps.length>50)jumps.shift()}panel.close();show(page)};row.append(go);
  if(remove){const b=document.createElement('button');b.textContent='×';b.setAttribute('aria-label','Видалити закладку '+page);b.onclick=()=>{marks=marks.filter(x=>x!==page);save('marks',marks);controls();renderList()};row.append(b)}
  return row;
}
function renderList(){
  const el=$('entries');el.replaceChildren();if(!m)return;
  if(tab==='marks'){const sorted=[...new Set(marks)].filter(p=>p>=1&&p<=m.pages.length).sort((a,b)=>a-b);$('note').textContent='Закладок: '+sorted.length;for(const p of sorted)el.append(entry(sectionName(p),p,'',true));return}
  if(tab==='toc'){const q=norm($('search').value);const xs=m.toc.filter(x=>!q||norm(x.title).includes(q));$('note').textContent='Записів змісту: '+xs.length;for(const x of xs)el.append(entry(x.title,x.page));return}
  $('note').textContent='Введіть слово або фразу для пошуку в книзі.';
}
async function fullSearch(){
  const q=norm($('search').value),id=++searchSeq;if(!q){renderList();return}
  const page=q.match(/^(?:с(?:тор)?\.?\s*)?(\d{1,3})$/u);
  if(page&&+page[1]>0&&+page[1]<=m.pages.length-2){
    const sheet=Number(page[1])+2;
    $('entries').replaceChildren(entry(sectionName(sheet),sheet));
    $('note').textContent=pageName(sheet)+' · арк. '+sheet+' із '+m.pages.length;
    return;
  }
  $('note').textContent='Пошук…';
  try{
    if(!searchData){const r=await fetch('search.json');if(!r.ok)throw Error('search HTTP '+r.status);searchData=await r.json()}
    if(id!==searchSeq||tab!=='search')return;
    const hits=[];for(let i=0;i<searchData.length;i++){const original=searchData[i].replace(/\s+/g,' ').trim(),s=norm(original);if(s.includes(q)){const pos=s.indexOf(q);hits.push({page:i+1,context:original.slice(Math.max(0,pos-45),pos+q.length+90)})}}
    $('entries').replaceChildren();$('note').textContent='Знайдено сторінок: '+hits.length;
    let count=0;function append(){for(const h of hits.slice(count,count+100))$('entries').append(entry(sectionName(h.page),h.page,h.context));count+=100;if(count<hits.length){const b=document.createElement('button');b.textContent='Показати ще';b.onclick=()=>{b.remove();append()};$('entries').append(b)}}append();
  }catch(e){if(id===searchSeq)$('note').textContent='Не вдалося виконати пошук. Спробуйте ще раз.'}
}
function setTab(t){
  tab=t;searchSeq++;$('search').value='';
  for(const [id,k] of [['tabToc','toc'],['tabSearch','search'],['tabMarks','marks']])$(id).setAttribute('aria-pressed',String(t===k));
  $('searchForm').hidden=t==='marks';$('submitSearch').hidden=t!=='search';
  $('search').placeholder=t==='toc'?'Знайти у змісті':'Слово, фраза або номер сторінки';renderList();
}
$('toc').onclick=()=>{if(!panel.open)panel.showModal();setTab('toc')};
$('close').onclick=()=>panel.close();
$('tabToc').onclick=()=>setTab('toc');$('tabSearch').onclick=()=>setTab('search');$('tabMarks').onclick=()=>setTab('marks');
$('search').oninput=()=>{if(tab==='toc')renderList();else if(tab==='search'){searchSeq++;renderList()}};
$('searchForm').onsubmit=e=>{e.preventDefault();if(tab==='search')fullSearch();else renderList()};
$('theme').onclick=()=>{document.body.classList.toggle('dark');save('dark',document.body.classList.contains('dark'))};
$('prev').onclick=()=>show(n-1);$('next').onclick=()=>show(n+1);
$('page').onchange=()=>show(Number($('page').value));$('page').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();show(Number($('page').value));$('page').blur()}};
$('mark').onclick=()=>{marks=marks.includes(n)?marks.filter(x=>x!==n):[...marks,n];save('marks',marks);controls()};
function startPage(){const s=Number(new URLSearchParams(location.hash.slice(1)).get('s'));if(Number.isInteger(s)&&s>0&&s<=487)return s+2;const p=Number(new URLSearchParams(location.hash.slice(1)).get('p'));return Number.isInteger(p)&&p>=1?p:Number(read('page',1))||1}
window.addEventListener('hashchange',()=>{if(m)show(startPage())});
window.addEventListener('DOMContentLoaded',async()=>{
  try{const r=await fetch('manifest.json');if(!r.ok)throw Error('manifest '+r.status);m=await r.json();if(!m.pages?.length||!m.toc?.length)throw Error('invalid manifest');marks=marks.filter(x=>Number.isInteger(x)&&x>=1&&x<=m.pages.length);controls();await show(startPage())}
  catch(e){console.error(e);status.hidden=false;status.textContent='Не вдалося відкрити книгу. Оновіть сторінку.'}
});
controls();
