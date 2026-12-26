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
def read(f):return (src/f).read_text()
def patch(file,changes):
    text=(out/file).read_text()
    for a,b in changes:
        assert a in text,(file,a)
        text=text.replace(a,b)
    (out/file).write_text(text)
prefs='<div class="prefs"><label>Темна тема<input type="checkbox" role="switch" id="darkTheme"></label><label>Обрізати білі поля<input type="checkbox" role="switch" id="trimMargins" autocomplete="off"></label><label>Закріпити панелі<input type="checkbox" role="switch" id="pinBars"></label><label>Перегляд<select id="layoutMode"><option value="single">Одна сторінка</option><option value="scroll">Вертикально</option><option value="spread">Розворот</option></select></label></div>'
patch('index.html',[
 ('<span id="printed"></span><div class="count"><input id="page" type="number" min="1" value="1" inputmode="numeric" aria-label="Номер сторінки"><span id="total">/ —</span></div>', '<button class="count" id="jumpOpen" disabled aria-haspopup="dialog" title="Перейти до сторінки"><span id="printed"></span><span id="total"></span></button>'),
 ('</body>',read('jump.html')+'</body>'),
 ('#eef1f5','#0d1923'),('<body>','<body class="dark">'),('<title>','<title>Чарнлі · Тест · '),
 ('Вигляд сторінки','Налаштування читання'),
 ('<div class="settings-section-title">Відображення сторінки</div>','<details id="filters"><summary>Яскравість і контраст</summary>'),
 ('Відновити оригінал</button>','Відновити оригінал</button></details>'),
 ('<div id="links">','<div id="hits" aria-hidden="true"></div><div id="links">'),
 ('<div class="settings-content">','<div class="settings-content">'+prefs),
 ('charnley-722-20261226','charnley-preview-07')])
patch('chunk-engine.js',[
 ('async function open(n){','async function open(n){stopWarm();if(active&&active.n!==n)direction=Math.sign(n-active.n);'),
 ("const key=[n,width,height,density]","const key=[n,width,height,density,cropped]"),
 ("const base=page.getViewport({scale:1});\n  const viewport=page.getViewport({scale:width*density/base.width});","const {viewport,w,h}=renderFrame(page,n,width*density);"),
 ("Math.ceil(viewport.width)","Math.ceil(w)"),("Math.ceil(viewport.height)","Math.ceil(h)"),
 ('window.aoNative={attach:',read('engine.js')+'\nwindow.aoNative={neighbor,warm,attach:')])
file='reader-native.js'
text=(out/file).read_text()
text=text[:text.index(" const count=document.querySelector('.count');")]+text[text.index(" const before=controls;",text.index(" const count=document.querySelector('.count');")):]
idx=text.index('async function search(){')
text=text[:idx]+read('search.js')+'\n'+text[text.index("$('prev').onclick=",idx):]
(out/file).write_text(text+'\n'+read('features.js')+'\n'+read('layouts.js')+'\n'+read('controls.js'))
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
 ('Слово, фраза або номер сторінки','Слово, сторінка або рис. 149'),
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
 ("    if(!position||position.page", "    if(modeChoice.value!==position?.layout||!position||position.page"),
 ("top:view.scrollTop,page:n,zoom", "top:view.scrollTop,page:n,zoom,layout:modeChoice.value"),
 ("F вмикає режим читання, / відкриває пошук.","F вмикає режим читання, Esc повертає панелі. Пробіл показує або приховує панелі, Ctrl + F відкриває пошук, B додає або знімає закладку."),
 ("$('search').value='';list()", "$('search').value='';list();recentQueries()"),
 ("$('search').oninput=()=>{", "$('search').oninput=()=>{recentQueries();"),
 ("paper.style.setProperty('--ao-display-filter'","stage.style.setProperty('--ao-display-filter'"),
 ("view.removeAttribute('aria-busy')","view.removeAttribute('aria-busy');if(!paper.hidden){window.aoNative.schedule(n);if(flowing())scheduleFollow()}")])
patch('index.html',[('</form>', '</form><div id="recent" hidden></div>')])
patch('chunk-engine.js',[
 ("return r.json()});","return r.json()}).catch(e=>{configPromise=null;throw e});"),
 ("  return pdf;\n});","  return pdf;\n}).catch(e=>{enginePromise=null;throw e});"),
 ("window.devicePixelRatio||1,3,", "window.devicePixelRatio||1,zoom>1.01?3:2,")])
with (out/'style.css').open('a') as css:css.write('\n'+read('preview.css'))


# One scheduled resize per frame, shared by mobile browser chrome, bars and the viewport.
patch(file,[
 ("||'с. '+label;", "||(/^\\d+[aа]?$/iu.test(label)?'с. '+label:label);"),
 ("window.addEventListener('resize',fit);",""),
 ("controls();window.addEventListener('resize',()=>requestAnimationFrame(fit));","controls();"),
 ("const ro=new ResizeObserver(()=>requestAnimationFrame(fit));","const ro=new ResizeObserver(queueMeasure);"),
 ("const watch=new ResizeObserver(measureBars);","const watch=new ResizeObserver(queueMeasure);"),
 ("window.addEventListener('resize',measureBars);", """let measureFrame=0;
function queueMeasure(){
 if(measureFrame||document.hidden)return;
 measureFrame=requestAnimationFrame(()=>{measureFrame=0;measureBars()});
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
 ("if(modeChoice.value!==position?.layout||!position", "if(position?.width!==view.clientWidth||position?.height!==view.clientHeight||modeChoice.value!==position?.layout||!position"),
 ("top:view.scrollTop,page:n,zoom,layout:modeChoice.value","top:view.scrollTop,page:n,zoom,layout:modeChoice.value,width:view.clientWidth,height:view.clientHeight"),
 ("if(e.key==='Escape'&&!panel.open&&document.body", "if(e.key==='Escape'&&!document.querySelector('dialog[open]')&&document.body")
])
