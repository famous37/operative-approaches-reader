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
prefs='<div class="prefs"><label>Темна тема<input type="checkbox" role="switch" id="darkTheme"></label><label>Зменшити поля<input type="checkbox" role="switch" id="trimMargins"></label><label>Перегляд<select id="layoutMode"><option value="single">По сторінці</option><option value="scroll">Вертикально</option><option value="spread">Розворот</option></select></label></div>'
patch('index.html',[
 ('#eef1f5','#0d1923'),('<body>','<body class="dark">'),('<title>','<title>Чарнлі · Тест · '),
 ('<div id="links">','<div id="hits" aria-hidden="true"></div><div id="links">'),
 ('<div class="settings-content">','<div class="settings-content">'+prefs),
 ('charnley-722-20261226','charnley-preview-02')])
patch('chunk-engine.js',[
 ('async function open(n){','async function open(n){stopWarm();if(active&&active.n!==n)direction=Math.sign(n-active.n);'),
 ('const key=[n,width,height,density]', 'const geom=m.pages[n-1];const key=[n,width,height,density,geom.x,geom.y,geom.width,geom.height]'),
 ('const base=page.getViewport({scale:1});','const scale=width*density/geom.width;'),
 ('scale:width*density/base.width','scale,offsetX:-geom.x*scale,offsetY:-geom.y*scale'),
 ('Math.ceil(viewport.width)','Math.ceil(width*density)'),('Math.ceil(viewport.height)','Math.ceil(height*density)'),
 ('window.aoNative={attach:',read('engine.js')+'\nwindow.aoNative={neighbor,warm,attach:')])
file='reader-native.js'
text=(out/file).read_text()
idx=text.index('async function search(){')
text=text[:idx]+read('search.js')+'\n'+text[text.index("$('prev').onclick=",idx):]
(out/file).write_text(text+'\n'+read('features.js')+'\n'+read('layouts.js'))
patch(file,[
 ('charnley-ao-reader:v1:','charnley-preview:v1:'),('charnley-ao-display-v1','charnley-preview-display-v1'),
 ("matchMedia('(prefers-color-scheme: dark)').matches","true"),
 ('Слово, фраза або номер сторінки','Слово, сторінка або рис. 149'),
 ("json('manifest.json')","json('reader-index.json')"),(' m=data;', ' m=data;setupPages();'),
 ("const box=$('links');box.replaceChildren();","const geom=m.pages[p-1],box=$('links');box.replaceChildren();"),
 ('left:l.x*100','left:(l.x*geom.ow-geom.x)/geom.width*100'),('top:l.y*100','top:(l.y*geom.oh-geom.y)/geom.height*100'),
 ('width:l.w*100','width:l.w*geom.ow/geom.width*100'),('height:l.h*100','height:l.h*geom.oh/geom.height*100'),
 ('centerPageStart();status.hidden=true;lastVisible=target;', 'positionOnOpen();status.hidden=true;lastVisible=target;'),
 ('duration:215','duration:110'),('if(!motion.matches&&typeof paper.animate','if(!flowing()&&!motion.matches&&typeof paper.animate'),('      links(target,t);','      links(target,t);paintHits();window.aoNative.warm(target);'),
 ('updateFitControl();\n  if(!view.', 'updateFitControl();queuePosition();\n  if(!view.'),
 ("    resetMotion();const t=++seq;", "    $('hits').replaceChildren();resetMotion();const t=++seq;")])
patch(file,[
 ("async function links(p,t){const geom=m.pages[p-1],box=$('links');","async function links(p,t,box=$('links')){const geom=m.pages[p-1];"),
 ("if(t!==seq)return;for(const l of data)","if((t!==null&&t!==seq)||!box.isConnected)return;for(const l of data)"),
 ("const base=fitMode==='height'?Math.min(w,h*pw/ph):Math.min(w,pw);\n    width=Math.max(1,Math.round(base*zoom));height=Math.max(1,Math.round(width*ph/pw));\n    sw=Math.max(cw,Math.ceil(width+pl+pr));sh=Math.max(ch,Math.ceil(height+pt+pb));","({width,height,sw,sh}=geometry(w,h,pw,ph,pl,pt,pr,pb,cw,ch));"),
 ('function centerPageHorizontal(){','function centerPageHorizontal(){if(spread()&&m.pages[n]){view.scrollLeft=(view.scrollWidth-view.clientWidth)/2;return}'),
 ('  view.scrollTop=0;', '  view.scrollTop=flowing()&&positions.length?positions[n-1].top-fitted.pt:0;'),
 ('show(n+1)','show(n+stepPage())'),('show(n-1)','show(n-stepPage())'),
 ("show(n+dx)","show(n+dx*stepPage())"),("show(n+(k==='PageDown'?1:-1))","show(n+(k==='PageDown'?1:-1)*stepPage())"),
 ("const target=n+(dx<0?1:-1);","const target=Math.max(1,Math.min(m.pages.length,n+(dx<0?1:-1)*stepPage()));"),
 ('target=n+Math.sign(trackDistance)','target=Math.max(1,Math.min(m.pages.length,n+Math.sign(trackDistance)*stepPage()))'),
 ('const previous=lastVisible;', 'const previous=lastVisible,tracking=following;'),
 ('positionOnOpen();','positionOnOpen(tracking);'),('function positionOnOpen(){','function positionOnOpen(tracking){'),('else if(!following)centerPageStart()', 'else if(!tracking)centerPageStart()'),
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

