#!/usr/bin/env python3
"""Cold desktop/Android smoke against exact staged or deployed Charnley reader. Read-only."""
import os,re,sys,pathlib,json
from playwright.sync_api import sync_playwright
SHA='a3422a5e814f787ee93fda950a4adecaf71202eaa98fcd4353b3117c08f41f43';REV=SHA[:12];N=293;BASE=sys.argv[1].rstrip('/')+'/charnley/ao/';OLD='?v=charnley-20261226';CUR='?v='+REV
with sync_playwright() as pw:
 exe=os.environ.get('READER_CHROMIUM');local='/workspace/scratch/a22375e61426/medrev/reader-patch/charnley/browser-install/chrome-headless-shell-linux64/chrome-headless-shell';exe=exe or (local if pathlib.Path(local).is_file()else None)
 b=pw.chromium.launch(executable_path=exe,args=['--no-sandbox','--disable-dev-shm-usage'],headless=True,proxy={'server':os.environ['HTTPS_PROXY']} if BASE.startswith('https:') and os.environ.get('HTTPS_PROXY') else None)
 for mobile in (False,True):
  w=390 if mobile else 1280;c=b.new_context(viewport={'width':w,'height':844 if mobile else 860},is_mobile=mobile,has_touch=mobile,device_scale_factor=2.5 if mobile else 1,locale='uk-UA',ignore_https_errors=True);p=c.new_page();p.set_default_timeout(120000);errors=[];bad=[]
  p.on('pageerror',lambda e:errors.append(str(e)));p.on('response',lambda r:bad.append((r.status,r.url)) if r.status>=400 and ('charnley/'in r.url or '_pdfjs/'in r.url) else None)
  def wait(n):
   p.wait_for_function(f"typeof m!=='undefined'&&m&&m.source_sha256==='{SHA}'&&m.pages.length==={N}&&n==={n}&&!document.querySelector('#paper').hidden&&document.querySelector('#pageSurface')?.dataset.pdfPage===String({n})&&!document.querySelector('#viewport').hasAttribute('aria-busy')",timeout=90000);p.wait_for_timeout(200)
  def go(q,n):p.goto(BASE+q,wait_until='domcontentloaded');wait(n);assert p.url.endswith(CUR+'#p='+str(n)),p.url
  def click(sel):p.evaluate('revealBars()');p.wait_for_timeout(120);p.locator(sel).click()
  def query(term,n):
   click('#toc');p.locator('#tabSearch').click();p.locator('#search').fill(term);p.locator('#search').press('Enter');p.wait_for_function("document.querySelector('#note').textContent.includes('Знайдено сторінок')&&!document.querySelector('#note').textContent.includes('%')",timeout=120000)
   ref=p.evaluate(f'pageReference({n})');h=p.locator('#entries button:visible').filter(has=p.locator('.pnum',has_text=re.compile('^'+re.escape(ref)+'$')));assert h.count()==1,(term,n,ref,p.locator('#entries').inner_text()[:500]);h.first.click();wait(n)
  def link(page,target,rect,dest):
   go(CUR+'#p='+str(page),page);rows=p.evaluate(f"json(m.linksEndpoint+'{page:05}.json')");orig=p.evaluate(f'm.pages[{page-1}]');xx,yy,rr,bb=rect;want=(xx/orig['width'],yy/orig['height'],(rr-xx)/orig['width'],(bb-yy)/orig['height']);opts=[i for i,l in enumerate(rows)if l.get('page')==target and max(abs(l[k]-v)for k,v in zip(('x','y','w','h'),want))<.00005];assert len(opts)==1
   row=rows[opts[0]];assert max(abs(a-b)for a,b in zip(row['dest'],dest))<1e-6 and row['zoom']==0;p.wait_for_function(f'document.querySelectorAll("#links a").length==={len(rows)}',timeout=40000);a=p.locator('#links a').nth(opts[0]);assert a.get_attribute('href')=='#p='+str(target);a.click();wait(target);p.wait_for_timeout(300);point=p.evaluate("""d=>{const f=pageFrames[n-1],o=m.pages[n-1],b=anchorBox(false),r=view.getBoundingClientRect(),fx=clampUnit((d[0]*o.width-f.x)/f.width),fy=clampUnit((d[1]*o.height-f.y)/f.height),x=view.scrollLeft,y=view.scrollTop,mx=view.scrollWidth-view.clientWidth,my=view.scrollHeight-view.clientHeight;return {x,y,mx,my,ex:d[0]>0?Math.max(0,Math.min(mx,x+b.left+fx*b.width-r.left-view.clientLeft-8)):x,ey:d[1]>0?Math.max(0,Math.min(my,y+b.top+fy*b.height-r.top-view.clientTop-8)):0}}""",dest);assert abs(point['x']-point['ex'])<=3 and abs(point['y']-point['ey'])<=3,(page,target,dest,point)
  go(OLD+'#p=1',1);click('#next');wait(2);assert p.evaluate('m.toc.length')==69 and p.evaluate('m.pages.reduce((s,p)=>s+(Array.isArray(p.links)?p.links.length:p.links),0)')==875
  go(OLD+'#p=87',87);click('#mark');assert p.locator('#mark').get_attribute('aria-pressed')=='true';p.reload(wait_until='domcontentloaded');wait(87);assert p.locator('#mark').get_attribute('aria-pressed')=='true'
  p.evaluate('revealBars()')
  if mobile:p.locator('#viewSettingsOpen').click()
  p.locator('#plus').click();p.locator('#plus').click()
  if mobile:p.locator('#viewSettingsClose').click()
  p.wait_for_timeout(700)
  def highlighted(term,page,boxes=()):
   query(term,page);p.wait_for_function("document.querySelectorAll('#hits i').length>0&&selectedHit&&selectedHit.p===n",timeout=20000);actual=p.evaluate('selectedHit.boxes')
   for wanted in boxes:assert any(max(0,min(v[2],wanted[2])-max(v[0],wanted[0]))*max(0,min(v[3],wanted[3])-max(v[1],wanted[1]))>2 for v in actual),(term,page,wanted,actual)
  def negative(term,page):
   click('#toc');p.locator('#tabSearch').click();p.locator('#search').fill(term);p.locator('#search').press('Enter');p.wait_for_function("(document.querySelector('#note').textContent.includes('Знайдено сторінок')&&!document.querySelector('#note').textContent.includes('%'))||document.querySelector('#note').textContent.includes('Збігів немає')",timeout=120000)
   ref=p.evaluate(f'pageReference({page})');loc=p.locator('#entries button:visible').filter(has=p.locator('.pnum',has_text=re.compile('^'+re.escape(ref)+'$')));assert loc.count()==0,(term,page,p.locator('#entries').inner_text()[:500]);p.locator('#close').click()
  highlighted('Цю книгу написано',13);highlighted('Понад тридцять років',17)
  highlighted('тоді роблять пулюївський знімок',13,[[88.08,432.50,242.20,444.57]])
  highlighted('зріз 1 мм',22,[[240.51,480.71,273.46,490.23]])
  highlighted('передньо-задній та бічній',51,[[300.21,515.88,420.30,527.95]])
  highlighted('трьох точках',70,[[371.01,162.22,421.38,174.28],[59.62,175.30,74.99,187.36]])
  highlighted('⅛ дюйма',70,[[312.68,136.06,354.81,148.12]])
  highlighted('3 мм',70,[[361.17,136.06,383.12,148.12]])
  highlighted('ліжком близько 2 дюймів',129,[[54.54,305.91,173.15,317.98]])
  highlighted('5 см',129,[[179.50,305.91,199.40,317.98]])
  highlighted('шість випадків 30–35 градусів',87,[[65.48,190.06,137.39,202.12],[237.24,190.06,305.94,202.12]])
  highlighted('наколінок зірчастий чи поперечний без розходження',102,[[231.62,226.92,402.71,238.98],[231.63,241.09,309.69,253.15]])
  highlighted('середній вік 26 років',207,[[65.35,295.51,124.11,307.57],[281.15,295.51,319.12,307.57]])
  highlighted('ґрафт такий стійкий до інфекції',224,[[59.79,497.98,207.42,510.05]])
  highlighted('безпідкладковій техніці автор забороняє тугий натяг',293,[[61.86,288.82,293.06,300.22]])
  highlighted('кістковий або шкірний',293,[[192.82,628.82,293.31,640.22]])
  highlighted('ґрафт',293,[[88.29,628.82,186.81,640.22]])
  highlighted('вилучити',88);negative('видалити',88)
  negative('шість випадків 45–60 градусів',87);negative('плеснові кістки без розходження',102);negative('середній вік 128 градусів',207);negative('ліжком близько 2 мм',129);negative('автор забороняє сильний натяг',293)
  av=link(286,37,[132.8440399169922,109.99298095703125,142.54403686523438,120.56597900390625],[0,0]);assert p.evaluate('m.pages[36].native_label')=='21'
  f111=link(151,152,[54.546791076660156,422.44610595703125,70.89678955078125,433.3460998535156],[0.17243626849814264,0.4798401267959894]);assert p.evaluate('m.pages[151].native_label')=='136'
  f211=link(279,280,[318.7586975097656,439.0640563964844,331.6586608886719,447.6640319824219],[0.6591894526849691,0.2128142485789869]);assert p.evaluate('m.pages[279].native_label')=='264';click('#mark')
  f205=link(274,275,[58.492767333984375,509.65936279296875,74.84276580810547,520.5593872070312],[0.20406026817314277,0.1874258820818446])
  f8=link(21,23,[333.5953369140625,380.90576171875,339.04534912109375,391.8057556152344],[0.4810962916719893,0.8436465775747642])
  f176=link(244,245,[125.46369934082031,504.86578369140625,141.81369018554688,515.7658081054688],[0.45531783876394155,0.7712903602999045])
  assert p.evaluate("m.pages.slice(0,6).map(p=>p.native_label)")==['Обкладинка','Від перекладача','Півтитул','Порожня сторінка','Титульна сторінка','Копірайт']
  assert p.evaluate("m.pages[292].native_label")=='Примітки перекладача'
  expected_letters=[['Літера А', 286, [0.09401729633108148, 0.1372938642532551]], ['Літера Б', 286, [0.09401729633108148, 0.2520418136537214]], ['Літера В', 286, [0.09401729633108148, 0.31257813341617224]], ['Літера Г', 286, [0.09401729633108148, 0.788736947070076]], ['Літера Ґ', 286, [0.5170940614425807, 0.1734349760669653]], ['Літера Д', 286, [0.5170940614425807, 0.43274724578044016]], ['Літера Е', 286, [0.5170940614425807, 0.6920595408822815]], ['Літера Ж', 286, [0.5170940614425807, 0.7345253174320604]], ['Літера З', 286, [0.5170940614425807, 0.7769910790475061]], ['Літера І', 287, [0.09401729633108148, 0.3722109110836561]], ['Літера К', 287, [0.09401729633108148, 0.450817788993112]], ['Літера Л', 287, [0.5170940614425807, 0.19150547895693742]], ['Літера М', 287, [0.5170940614425807, 0.27011235686639334]], ['Літера Н', 287, [0.5170940614425807, 0.728200612373292]], ['Літера О', 288, [0.09401729633108148, 0.1734349760669653]], ['Літера П', 288, [0.09401729633108148, 0.3423945297170808]], ['Літера Р', 289, [0.09401729633108148, 0.2637876966106246]], ['Літера С', 289, [0.09401729633108148, 0.6676643075451745]], ['Літера Т', 289, [0.5170940614425807, 0.2637876966106246]], ['Літера У', 289, [0.5170940614425807, 0.5411705050564714]], ['Літера Ф', 289, [0.5170940614425807, 0.5836362816062503]], ['Літера Х', 290, [0.09401729633108148, 0.1372938642532551]], ['Літера Ц', 290, [0.09401729633108148, 0.17975964080303397]], ['Літера Ч', 290, [0.09401729633108148, 0.3667897929228543]], ['Літера Ш', 290, [0.09401729633108148, 0.4273260828166386]], ['Літера Щ', 290, [0.09401729633108148, 0.6504973362961358]], ['Літера A', 290, [0.09401729633108148, 0.6929630680429151]], ['Літера B', 290, [0.09401729633108148, 0.735428844592694]], ['Літера C', 290, [0.09401729633108148, 0.8321062507804884]], ['Літера D', 290, [0.5170940614425807, 0.1372938642532551]], ['Літера E', 290, [0.5170940614425807, 0.19783015414703936]], ['Літера F', 290, [0.5170940614425807, 0.2764370768594949]], ['Літера H', 290, [0.5170940614425807, 0.336973351818946]], ['Літера M', 290, [0.5170940614425807, 0.3794391731717246]], ['Літера P', 290, [0.5170940614425807, 0.4399754630655089]], ['Літера S', 290, [0.5170940614425807, 0.5005117828279597]], ['Літера T', 290, [0.5170940614425807, 0.5791186458030823]], ['Літера U', 290, [0.5170940614425807, 0.639654965565533]], ['Літера Y', 290, [0.5170940614425807, 0.7001912703936506]]]
  actual_letters=p.evaluate("m.toc.filter(t=>t.title.startsWith('Літера ')).map(t=>[t.title,t.page,t.dest,t.zoom])")
  assert len(actual_letters)==39
  for want,got in zip(expected_letters,actual_letters):
   assert got[:2]==want[:2] and got[3]==0 and max(abs(a-b)for a,b in zip(got[2],want[2]))<1e-6,(got,want)
  for name in ('Літера Б','Літера Р','Літера Y'):
   title,target,dest=next(x for x in expected_letters if x[0]==name)
   click('#toc');p.locator('#tabToc').click();p.locator('#search').fill(title)
   row=p.get_by_role('button',name=re.compile('^'+re.escape(title)+', '));row.wait_for(state='visible',timeout=30000);assert row.count()==1,(title,row.count());row.click();wait(target)
   p.wait_for_timeout(300);point=p.evaluate("""d=>{const f=pageFrames[n-1],o=m.pages[n-1],b=anchorBox(false),r=view.getBoundingClientRect(),fx=clampUnit((d[0]*o.width-f.x)/f.width),fy=clampUnit((d[1]*o.height-f.y)/f.height),x=view.scrollLeft,y=view.scrollTop,mx=view.scrollWidth-view.clientWidth,my=view.scrollHeight-view.clientHeight;return {x,y,ex:Math.max(0,Math.min(mx,x+b.left+fx*b.width-r.left-view.clientLeft-8)),ey:Math.max(0,Math.min(my,y+b.top+fy*b.height-r.top-view.clientTop-8))}}""",dest)
   assert abs(point['x']-point['ex'])<=3 and abs(point['y']-point['ey'])<=3,(title,point)
   if target==286:click('#mark')
  assert sorted(p.evaluate("JSON.parse(localStorage.getItem('charnley-ao-reader:v1:marks'))"))==[87,280,286]
  query('кістковий або шкірний',293);click('#mark');assert p.locator('#mark').get_attribute('aria-pressed')=='true'
  click('#prev');wait(292);click('#next');wait(293);p.reload(wait_until='domcontentloaded');wait(293);assert p.locator('#mark').get_attribute('aria-pressed')=='true'
  go(OLD+'#p=3',3);go(OLD+'#p=6',6);assert p.evaluate('m.pages[5].native_label')=='Копірайт'
  go(OLD+'&page=121',121);assert p.evaluate('document.documentElement.scrollWidth <= innerWidth+1');click('#full');p.wait_for_selector('body.reading');p.locator('#exitRead').click();p.wait_for_selector('body:not(.reading)');assert not errors,errors;assert not bad,bad
  print('READER PASS',w,N,SHA,'TOC69 links875 p286→37 exact folio21 p151→152 Fig111C p279→280 Fig211C 39 letter points table/compound/fraction highlights and negatives notes/bookmarks/fullscreen',flush=True);c.close()
 b.close()
