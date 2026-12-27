from pathlib import Path
import json,shutil,sys
src=Path(__file__).parent
base=Path('dist/charnley')
out=base/'preview'
if '--lint' in sys.argv:
    out=Path('lint')
    shutil.copytree('ui',out,dirs_exist_ok=True)
else:
    shutil.copytree(base/'ao',out)
    pages=json.loads(Path('layout.json').read_text())
    manifest=json.loads((out/'manifest.json').read_text())
    for p,layout in zip(manifest['pages'],pages,strict=True):p.update(layout)
    (out/'reader-index.json').write_text(json.dumps(manifest,ensure_ascii=False,separators=(',',':')))
    shutil.copy('words.json',out)
    shutil.copytree('mini',out/'mini')
def read(f):return (src/f).read_text()
def patch(file,changes):
    text=(out/file).read_text()
    for a,b in changes:
        assert a in text,(file,a)
        text=text.replace(a,b)
    (out/file).write_text(text)
prefs='<div class="prefs"><label>Темна тема<input type="checkbox" role="switch" id="darkTheme"></label><label>Обрізати білі поля<input type="checkbox" role="switch" id="trimMargins" autocomplete="off"></label><label class="wideRailPref">Панель розділів<input type="checkbox" role="switch" id="showChapters" autocomplete="off" aria-controls="rail"></label><label>Повзунок праворуч<input type="checkbox" role="switch" id="showEdge" autocomplete="off" aria-controls="fastNav"></label><label>Закріпити панелі<input type="checkbox" role="switch" id="pinBars"></label></div>'
prefs+='''
<div id="uiText" role="group" aria-labelledby="uiTitle">
 <div class="uiTextHead">
  <label id="uiTitle" for="uiSize">Розмір тексту інтерфейсу</label>
  <button id="uiReset" type="button" aria-label="Повернути розмір тексту до 100%" title="Повернути 100%"><span id="uiValue">100%</span><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M4 4v6h6M4.4 10A8 8 0 1 1 5 16"/></svg></button>
 </div>
 <div class="gapRow">
  <button type="button" id="uiLess" aria-label="Зменшити текст інтерфейсу" aria-controls="uiSize">А−</button>
  <input id="uiSize" type="range" min="90" max="125" step="5" value="100" autocomplete="off">
  <button type="button" id="uiMore" aria-label="Збільшити текст інтерфейсу" aria-controls="uiSize">А+</button>
 </div>
</div>
<div class="settings-section-title" id="layoutTitle">Перегляд</div>
<div id="layoutMode" role="radiogroup" aria-labelledby="layoutTitle">
 <label><input name="layout" type="radio" value="single" autocomplete="off"><span><svg viewBox="0 0 28 24" aria-hidden="true"><rect x="6.5" y="2.5" width="15" height="19" rx="2.3"/><path d="M10.5 8h7m-7 4h7m-7 4h4"/></svg>Сторінка</span></label>
 <label><input name="layout" type="radio" value="spread" autocomplete="off"><span><svg viewBox="0 0 28 24" aria-hidden="true"><rect x="2" y="4" width="10" height="16" rx="1.8"/><rect x="16" y="4" width="10" height="16" rx="1.8"/><path d="M5.5 9h3m-3 4h3m11-4h3m-3 4h3"/></svg>Розворот</span></label>
 <label><input name="layout" type="radio" value="scroll" autocomplete="off"><span><svg viewBox="0 0 28 24" aria-hidden="true"><path d="M6 2v5a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V2M6 22v-7a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v7M10 5h8m-8 12h8m-8 4h5"/></svg>Стрічка</span></label>
</div>
<div id="gutter" hidden>
 <div class="adjust-label"><label for="spreadGap">Проміжок між сторінками</label><output id="gapValue" for="spreadGap"></output></div>
 <div class="gapRow"><button type="button" id="flushPages" aria-label="З’єднати сторінки впритул" title="З’єднати сторінки впритул"><svg viewBox="0 0 28 24" aria-hidden="true"><rect x="3" y="4" width="22" height="16" rx="2"/><path d="M14 4v16M6 12h5m-2-2 2 2-2 2m13-2h-5m2-2-2 2 2 2"/></svg></button>
 <input id="spreadGap" type="range" min="0" max="20" step="1" value="2" autocomplete="off"></div>
</div>'''
prefs=prefs.replace('<div class="settings-section-title" id="layoutTitle">',read('panels.html')+'<div class="settings-section-title" id="layoutTitle">')
patch('index.html',[
 ('</footer>',read('results.html')+'</footer>'),
 ('</button></div><button id="viewSettingsOpen"', '</button><button id="viewSettingsOpen"'),
 ('</button></div><input type="range" id="progress"', '</button></div></div><input type="range" id="progress"'),
 ('<div class="mark-group">','<div class="mark-group" role="group" aria-label="Закладка й налаштування">'),
 ('<span id="printed"></span><div class="count"><input id="page" type="number" min="1" value="1" inputmode="numeric" aria-label="Номер сторінки"><span id="total">/ —</span></div>', '<button class="count" id="jumpOpen" disabled aria-haspopup="dialog" title="Перейти до сторінки"><span id="printed"></span><span id="total"></span></button>'),
 ('</body>',read('jump.html')+'</body>'),
 ('#eef1f5','#0d1923'),('<body>','<body class="dark">'),('<title>','<title>Чарнлі · Тест · '),
 ('Вигляд сторінки','Налаштування читання'),
 ('id="pageHint" hidden role="status"', 'id="pageHint" hidden aria-hidden="true"'),
 ('id="progress" min="1"', 'id="progress" aria-keyshortcuts="Shift+ArrowRight Shift+ArrowLeft" min="1"'),
 ('<div class="settings-section-title">Відображення сторінки</div>','<details id="filters"><summary>Яскравість і контраст</summary>'),
 ('Відновити оригінал</button>','Відновити оригінал</button></details>'),
 ('<div id="links">','<div id="hits" aria-hidden="true"></div><div id="links">'),
 ('<div class="settings-content">','<div class="settings-content">'+prefs),
 ('charnley-722-20261226','charnley-preview-16')])
engine=out/'chunk-engine.js'
core=engine.read_text()
core=core[:core.index('function cancelRender()')]+core[core.index('async function dispose('):core.index('async function invalidate(')]
core=core[:core.index('let surface=')]+core[core.index('const root='):]
engine.write_text(core+read('engine.js'))
file='reader-native.js'
text=(out/file).read_text()
text=text[:text.index(" const count=document.querySelector('.count');")]+text[text.index(" const before=controls;",text.index(" const count=document.querySelector('.count');")):]
idx=text.index('async function search(){')
text=text[:idx]+read('search.js')+'\n'+text[text.index("$('prev').onclick=",idx):]
(out/file).write_text(text+'\n'+read('features.js')+'\n'+read('layouts.js')+'\n'+read('controls.js')+'\n'+read('fast-scroll.js')+'\n'+read('typography.js')+'\n'+read('profiles.js')+'\n'+read('places.js'))
patch(file,[
 ("function hideBars(){","function hideBars(manual=false){if(!manual&&$('pinBars').checked)return;"),
 ("else hideBars();","else hideBars(true);"),
 ("if(!matchMedia('(pointer:coarse)').matches)return;","if($('pinBars').checked||!matchMedia('(pointer:coarse)').matches)return;"),
 ("panel.open||$('viewSettings').open","panel.open||$('jump').open||$('viewSettings').open"),
 ("$('printed').textContent=pageName(n);","updateCounter();"),
 ("$('page').max=m.pages.length;$('page').value=n;$('total').textContent='/ '+m.pages.length;","$('jumpOpen').disabled=false;"),
 ("$('page').onchange=()=>show($('page').value);$('page').onkeydown=e=>{if(e.key==='Enter')$('page').blur()};",""),
 ("if(m){$('page').ariaLabel='Номер аркуша'}",""),
 ("input.value=String(values[name]);","input.value=String(values[name]);input.style.setProperty('--level',100*(input.valueAsNumber-input.min)/(input.max-input.min)+'%');"),
 ('charnley-ao-reader:v1:','charnley-preview:v1:'),('charnley-ao-display-v1','charnley-preview-display-v2'),
 ("matchMedia('(prefers-color-scheme: dark)').matches","true"),
 ('Слово, фраза або номер сторінки','Пошук у книзі'),
 ('Введіть щонайменше два символи та натисніть «Знайти».','Введіть слово, номер сторінки або рисунка (наприклад, «рис. 149»).'),
 ("json('manifest.json')","json('reader-index.json')"),(' m=data;', ' m=data;setupPages();'),
 ("const p=m.pages[n-1],c=getComputedStyle(view);","const p=pageFrames[n-1],c=getComputedStyle(view);"),
 ("for(const id of ['minus','plus','fit']){","$('trimMargins').addEventListener('change',()=>queueMicrotask(()=>rememberPosition()));\n  for(const id of ['minus','plus','fit']){"),
 ("for(const l of data){","const orig=m.pages[p-1],frame=pageFrames[p-1];for(const l of data){"),
 ("left:l.x*100","left:(l.x*orig.width-frame.x)/frame.width*100"),("top:l.y*100","top:(l.y*orig.height-frame.y)/frame.height*100"),
 ("width:l.w*100","width:l.w*orig.width/frame.width*100"),("height:l.h*100","height:l.h*orig.height/frame.height*100"),
 ('centerPageStart();status.hidden=true;lastVisible=target;', 'positionOnOpen();status.hidden=true;lastVisible=target;'),
 ('duration:215','duration:110'),('if(!motion.matches&&typeof paper.animate','if(!flowing()&&!motion.matches&&typeof paper.animate'),('      links(target,t);','      links(target,t);paintHits();window.aoNative.warm(target);'),
 ('updateFitControl();\n  if(!view.', 'updateFitControl();queuePosition();\n  if(!view.'),
 ("    resetMotion();const t=++seq;", "    $('hits').replaceChildren();resetMotion();const t=++seq;")])
patch(file,[
 ("async function links(p,t){const box=$('links');","async function links(p,t,box=$('links')){"),
 ("if(t!==seq)return;const orig=m.pages","if((t!==null&&t!==seq)||!box.isConnected)return;const orig=m.pages"),
 ("const base=fitMode==='height'?Math.min(w,h*pw/ph):Math.min(w,pw);\n    width=Math.max(1,Math.round(base*zoom));height=Math.max(1,Math.round(width*ph/pw));\n    sw=Math.max(cw,Math.ceil(width+pl+pr));sh=Math.max(ch,Math.ceil(height+pt+pb));","({width,height,sw,sh}=geometry(w,h,pw,ph,pl,pt,pr,pb,cw,ch));"),
 ('function centerPageHorizontal(){','function centerPageHorizontal(){if(spread()&&m.pages[n]){view.scrollLeft=(view.scrollWidth-view.clientWidth)/2;return}'),
 ('  view.scrollTop=0;', '  view.scrollTop=flowing()&&positions.length?positions[n-1].top-fitted.pt:0;'),
 ('show(n+1)','show(n+stepPage())'),('show(n-1)','show(n-stepPage())'),
 ("if(view.scrollWidth>view.clientWidth+3)view.scrollLeft+=","if(zoom>1.01&&view.scrollWidth>view.clientWidth+3)view.scrollLeft+="),
 ("show(n+dx)","show(n+dx*stepPage())"),("show(n+(k==='PageDown'?1:-1))","show(n+(k==='PageDown'?1:-1)*stepPage())"),
 ("const target=n+(dx<0?1:-1);","const target=Math.max(1,Math.min(m.pages.length,n+(dx<0?1:-1)*stepPage()));"),
 ('target=n+Math.sign(trackDistance)','target=Math.max(1,Math.min(m.pages.length,n+Math.sign(trackDistance)*stepPage()))'),
 ('const previous=lastVisible;', 'const previous=lastVisible,tracking=following;'),
 ('positionOnOpen();','positionOnOpen(tracking);'),
 ("if(!flowing()&&!motion.matches&&typeof paper.animate","if(!flowing()&&!previous&&!motion.matches&&typeof paper.animate"),
 ("    if(!position||position.page", "    if(chosenLayout!==position?.layout||!position||position.page"),
 ("top:view.scrollTop,page:n,zoom", "top:view.scrollTop,page:n,zoom,layout:chosenLayout"),
 ("F вмикає режим читання, / відкриває пошук.","F вмикає режим читання, Esc повертає панелі. Пробіл показує або приховує панелі, Ctrl + F відкриває пошук, B додає або знімає закладку."),
 ("$('search').value='';list()", "$('search').value='';list();recentQueries()"),
 ("$('search').oninput=()=>{", "$('search').oninput=()=>{recentQueries();"),
 ("paper.style.setProperty('--ao-display-filter'","stage.style.setProperty('--ao-display-filter'"),
 ("view.removeAttribute('aria-busy')","view.removeAttribute('aria-busy');if(!paper.hidden){window.aoNative.schedule(n);if(flowing())scheduleFollow()}")])
patch('index.html',[('</form><div id="tocTools"', '</form><div id="recent" hidden></div><div id="tocTools"')])
patch('chunk-engine.js',[
 ("return r.json()});","return r.json()}).catch(e=>{configPromise=null;throw e});"),
 ("  return pdf;\n});","  return pdf;\n}).catch(e=>{enginePromise=null;throw e});")])
with (out/'style.css').open('a') as css:css.write('\n'+read('preview.css')+'\n'+read('fast-scroll.css')+'\n'+read('typography.css')+'\n'+read('tools.css')+'\n'+read('surfaces.css'))


# One scheduled resize per frame, shared by mobile browser chrome, bars and the viewport.
patch(file,[
 ("const b=paper.getBoundingClientRect(),r=view.getBoundingClientRect();\n  return {fx:", """const b=anchorBox(),r=view.getBoundingClientRect();
  return {paired:!!b.paired,fx:"""),
 ("const b=paper.getBoundingClientRect(),r=view.getBoundingClientRect();\n  view.scrollLeft+=", """const b=anchorBox(a.paired),r=view.getBoundingClientRect();
  view.scrollLeft+="""),
 ("paper.style.translate=(edge?10:48)", "if(spread())return;paper.style.translate=(edge?10:48)"),
 ("if(!flowing()&&!previous", "if(!spread()&&!flowing()&&!previous"),
 ("$('trimMargins').addEventListener('change',()=>queueMicrotask(()=>rememberPosition()));", """$('trimMargins').addEventListener('change',()=>queueMicrotask(()=>rememberPosition()));
  $('gutter').addEventListener('gapchange',()=>rememberPosition());
  $('uiSize').addEventListener('uisized',()=>rememberPosition(centerAfterClose));"""),
 ("||'с. '+label;", "||(/^\\d+[aа]?$/iu.test(label)?'с. '+label:label);"),
 ("window.addEventListener('resize',fit);",""),
 ("controls();window.addEventListener('resize',()=>requestAnimationFrame(fit));","controls();"),
 ("const ro=new ResizeObserver(()=>requestAnimationFrame(fit));","const ro=new ResizeObserver(queueMeasure);"),
 ("const watch=new ResizeObserver(measureBars);","const watch=new ResizeObserver(queueMeasure);"),
 ("window.addEventListener('resize',measureBars);", """let measureFrame=0;
function queueMeasure(){
 if(measureFrame||document.hidden)return;
 measureFrame=requestAnimationFrame(()=>{measureFrame=0;const finish=profiles.rotate();measureBars();finish?.()});
}
window.addEventListener('resize',queueMeasure);
window.addEventListener('pageshow',queueMeasure);
document.addEventListener('visibilitychange',()=>{
 if(!document.hidden){queueMeasure();waitForReading()}
 else{cancelAnimationFrame(measureFrame);measureFrame=0;clearTimeout(idleTimer)}
});"""),
 ("if(pageBody.classList.contains('reading'))return;", "if(pageBody.classList.contains('reading')){fit();return}"),
 ("if(!m||paper.hidden)return;\n  const p=pageFrames[n-1]", "if(!m||paper.hidden||!view.clientWidth||!view.clientHeight)return;\n  const p=pageFrames[n-1]"),
 ("const a=resized?readAnchor(view.clientWidth/2,view.clientHeight/2):null;", "const a=resized?readAnchor(old.cw/2,old.ch/2):null;"),
 ("if(!m||panel.open||/INPUT|BUTTON|A/.test(e.target.tagName))return;if(e.key==='ArrowLeft')show(n-stepPage());if(e.key==='ArrowRight')show(n+stepPage())", "return"),
 (";document.addEventListener('keydown',e=>{return});",";"),
 ("$('mark').title=marks.includes(n)?'Прибрати закладку':'Додати закладку';","$('mark').title=marks.includes(n)?'Прибрати закладку':'Додати закладку';$('mark').setAttribute('aria-label',$('mark').title);"),
 ("const a=e.target.closest('#links a[href^=\"#p=\"]');","const a=e.target.closest('#links a[href^=\"#p=\"],.otherLinks a[href^=\"#p=\"]');"),
 ("if(chosenLayout!==position?.layout||!position", "if(position?.width!==view.clientWidth||position?.height!==view.clientHeight||chosenLayout!==position?.layout||!position"),
 ("top:view.scrollTop,page:n,zoom,layout:chosenLayout","top:view.scrollTop,page:n,zoom,layout:chosenLayout,width:view.clientWidth,height:view.clientHeight"),
 ("if(e.key==='Escape'&&!panel.open&&document.body", "if(e.key==='Escape'&&!document.querySelector('dialog[open]')&&document.body")
])

# Replace the legacy image loader, gesture rebound and per-page timing in the preview only.
text=(out/file).read_text()
def replace_block(start,end,body):
    global text
    i=text.index(start)
    text=text[:i]+body+text[text.index(end,i+len(start)):]
replace_block("function fit(){if(!m)return;const p=m.pages","async function links(","let fit,show;\n")
replace_block("async function show(p){","function entry(","")
replace_block("let touch=null;view.addEventListener","controls();json(","")
replace_block("  let busy=false, lastVisible=0","// Shared touch recognizer.",read("turns.js"))
replace_block("function settle(){","function tapZoom(", "")
replace_block("  }else if(g.type==='swipe'&&!motion.matches){","function flush(){","  }\n}\n")
text=text.replace("  window.aoNative.attach(surface);","").replace("settle();","").replace("paper.style.translate='';","")
text=text.replace("if(!m||paper.hidden||!view.clientWidth", "if(view.dataset.preparing||!m||paper.hidden||!view.clientWidth")
replace_block("uiProgress.oninput=", "$('page').addEventListener('focus'", read('navigation.js')+'\n')
replace_block("function sectionName(i){","function excerpt(","")
replace_block(" header.insertAdjacentHTML('afterbegin','<button id=\"expandRail", " $('toc').innerHTML=book", "")
replace_block(" const parts=[],buttons=[];", " $('allMarks').onclick=",read('rail.js')+'\n')
replace_block("  buttons.forEach((b,k)=>{","  if(!scrubbing)paintTrack(n);","  updateRail();\n")
replace_block("function drift(end){","const opts={capture:true,passive:false}",read("gestures.js")+"\n")
text=text.replace("e.target.closest('input,textarea,select,[contenteditable=", "e.target.closest('#fastGrip,input,textarea,select,[contenteditable=")
text=text.replace("if(!m||paper.hidden||!Number.isFinite(value))", "if(view.dataset.preparing||!m||paper.hidden||!Number.isFinite(value))")
text=text.replace("x.textContent='×';", """x.innerHTML='<svg aria-hidden="true"><use href="#i-close"/></svg>';""")
(out/file).write_text(text)

patch(file,[
 ("$('trimMargins').addEventListener('change',()=>queueMicrotask(()=>rememberPosition()));","$('trimMargins').addEventListener('trimchange',()=>rememberPosition());"),
 ("dialog.addEventListener('close',()=>{revealBars();waitForReading()});","dialog.addEventListener('close',()=>{if(!dialog.open){revealBars();waitForReading()}});"),
 ("if(!m)return;initParts();","if(!m)return;"),
 ("$('mark').textContent=marked?'★':'☆';",""),
 ("$('mark').innerHTML=flag;", "if(!$('mark').firstElementChild)$('mark').innerHTML=flag;"),
 ("uiProgress.setAttribute('aria-valuetext','Сторінка '+n+' із '+m.pages.length);",""),
 ("pageName(node.page)","pageReference(node.page)"),
 ("title.textContent=pageName(n);","title.textContent=pageReference(n);"),
 ("num.textContent=m.pages[p-1].label;","num.textContent=pageReference(p);"),
 ("nodes.length+' пунктів змісту · '+roots.length+' основних розділів'","'У змісті — '+nodes.length+' пунктів'"),
 ("list.querySelector('[data-current=\"true\"]')?.scrollIntoView({block:'nearest',inline:'nearest'})","list.querySelector('[data-current=\"true\"]')?.scrollIntoView({block:'center',inline:'nearest'})"),
 ("pageName(p)+' · аркуш '+p+' із '+m.pages.length","seekLabel(p)"),
 ("if(a){jumps.push(n);if(jumps.length>50)jumps.shift()}","if(a)rememberJump(Number(a.hash.slice(3)))"),
 ("if(n!==node.page){jumps.push(n);if(jumps.length>50)jumps.shift()}","rememberJump(node.page);"),
 ("jumps.push(n);","jumps.push({p:n,place:readingPoint()});"),
 ("const p=jumps.pop();panel.close();show(p)","const {p,place}=jumps.pop();panel.close();show(p,place)"),
 ("pageName(jumps.at(-1))","pageName(jumps.at(-1).p)"),
 ("panel.onclose=()=>{searchSeq++}", "panel.onclose=()=>{if(!panel.open)searchSeq++}"),
 ("M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14M5 9l4 1m6 0 4-1","M12 6C9.6 4.3 6.7 3.9 3.5 4.5a1.3 1.3 0 0 0-1 1.3v11.4c0 .7.5 1.2 1.2 1.1 3.1-.6 6 .1 8.3 1.7 2.3-1.6 5.2-2.3 8.3-1.7.7.1 1.2-.4 1.2-1.1V5.8a1.3 1.3 0 0 0-1-1.3C17.3 3.9 14.4 4.3 12 6v14M6 8.6q1.5 0 2.7.5M18 8.6q-1.5 0-2.7.5"),
 ("M6 3h12a1 1 0 0 1 1 1v17l-7-4-7 4V4a1 1 0 0 1 1-1Z","M7.75 3.25h8.5a2.25 2.25 0 0 1 2.25 2.25v14.25a.65.65 0 0 1-1 .55L12 16.8l-5.5 3.5a.65.65 0 0 1-1-.55V5.5a2.25 2.25 0 0 1 2.25-2.25Z")
])

patch(file,[
 ("const {p,place}=jumps.pop();panel.close();show(p,place)", "const {p,place}=jumps.pop();panel.close();findResults.close();show(p,place)"),
 ("jumps.push({p:n,place:readingPoint()});", "const place=readingPoint();jumps.push({p:n,place});if(place)recentPlaces.add(place);"),
 ("if(jumps.length>50)jumps.shift()","if(jumps.length>20)jumps.shift()"),
])
