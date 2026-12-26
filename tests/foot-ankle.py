from playwright.sync_api import sync_playwright
import sys,json,urllib.request,os,threading,http.server,functools,shutil
from pathlib import Path
home=Path(__file__).resolve().parent
serv=None
if len(sys.argv)>1:root=sys.argv[1].rstrip('/')+'/'
else:
 class Quiet(http.server.SimpleHTTPRequestHandler):
  def log_message(self,*args):pass
 serv=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(home/'pack')))
 threading.Thread(target=serv.serve_forever,daemon=True).start()
 root=f'http://127.0.0.1:{serv.server_port}/'
base=root+'foot-ankle/ao/'
m=json.load(urllib.request.urlopen(base+'manifest.json?v=20261226',timeout=30))
assert len(m['pages'])==660 and len(m['toc'])==111 and sum(p['links'] for p in m['pages'])==2941
assert m['source_sha256']=='6d8658069af13f683c3c59b92e0c16aa6b5e8b2a7438bba231cc6fb712282b90' and m['pages'][6]['label']=='Копірайт'
result={}
with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM') or None,args=['--no-sandbox'])
 for w,dpr in ((390,3),(1280,2)):
  p=browser.new_page(viewport={'width':w,'height':860},device_scale_factor=dpr,has_touch=w<600,is_mobile=w<600)
  p.set_default_timeout(50000);errors=[];bad=[];warnings=[]
  p.on('pageerror',lambda e:errors.append(str(e)))
  p.on('console',lambda msg: warnings.append(msg.text) if msg.type in ('error','warning') else None)
  p.on('response',lambda r:bad.append((r.status,r.url)) if r.status>=400 and ('/foot-ankle/' in r.url or '/_pdfjs/' in r.url) else None)
  p.on('requestfailed',lambda r:bad.append((r.failure,r.url)) if '/foot-ankle/' in r.url else None)
  def check(n):
   p.wait_for_selector(f'#paper.surface-ready #pageSurface[data-pdf-page="{n}"]')
   p.wait_for_function(f'document.querySelector("#page").value==="{n}"&&!document.querySelector("#viewport").hasAttribute("aria-busy")')
   assert '660' in p.inner_text('#total'),p.inner_text('#total')
  def reveal():
   if p.locator('body').evaluate("(e)=>e.classList.contains('quiet')"):
    p.keyboard.press('Escape')
    if p.locator('body').evaluate("(e)=>e.classList.contains('quiet')"):
     p.mouse.move(w//2,1);p.wait_for_timeout(250)
  def goto(n):
   reveal()
   p.goto(base+'#p='+str(n));check(n)
  p.goto(base);check(1)
  assert 'Лікування переломів' in p.title()
  if w<600:
   c=p.context.new_cdp_session(p)
   def touch(kind,*points):
    c.send('Input.dispatchTouchEvent',dict(type='touch'+kind,touchPoints=[dict(x=x,y=y,id=i) for i,(x,y) in enumerate(points)]))
   touch('Start',(290,400))
   for i in range(1,7):touch('Move',(290-185*i/6,400))
   touch('End');check(2)
   p.wait_for_function("document.body.classList.contains('quiet')");p.wait_for_timeout(350);p.touchscreen.tap(175,400)
   p.wait_for_function("!document.body.classList.contains('quiet')",timeout=4000)
   old=float(p.get_attribute('#pageSurface','data-pdf-scale'))
   touch('Start',(140,420),(240,420))
   for i in range(1,6):touch('Move',(140-12*i,420),(240+12*i,420))
   touch('End');p.wait_for_function(f'Number(document.querySelector("#pageSurface").dataset.pdfScale)>{old*1.2}')
   p.reload();check(2);reveal();print('TOUCH PASS',w,flush=True)
  else:
   p.locator('#next').click();check(2)
  goto(7);assert 'Копірайт' in p.inner_text('#printed')
  goto(142);reveal();p.locator('#mark').click();assert p.get_attribute('#mark','aria-pressed')=='true'
  p.reload();check(142);assert p.get_attribute('#mark','aria-pressed')=='true'
  reveal();p.locator('#toc').click();p.locator('#panel[open]').wait_for()
  p.locator('#tabToc').click();p.locator('#search').fill('Від перекладача')
  hit=p.locator('#entries button:visible').filter(has_text='Від перекладача').first
  hit.wait_for();hit.click();check(2)
  reveal();p.locator('#toc').click();p.locator('#tabSearch').click();p.locator('#search').fill('рентґеноґрама');p.locator('#search').press('Enter')
  p.wait_for_function("document.querySelector('#note').textContent.includes('Знайдено сторінок:')")
  assert p.locator('#entries button:visible').count()>0
  p.locator('#close').click();goto(142);reveal()
  # High-DPR browser verifies actual current canvas resolution, not a static screen thumbnail.
  if w<600:
   p.locator('#viewSettingsOpen').click()
  # 5× is the established template's limit; repeated real clicks reach canvas size cap.
  for i in range(8):p.locator('#plus').click()
  if w<600:p.locator('#viewSettingsClose').click()
  p.wait_for_function('Number(document.querySelector("#pageSurface").dataset.pdfScale)>5.02')
  scale=float(p.get_attribute('#pageSurface','data-pdf-scale'))
  assert scale*320.3426>=1604 and scale*139.401>=698,(scale,'p142 native photo')
  result[w]={'dpr':dpr,'p142_actual_pdf_scale':scale,'p142_canvas_samples_over_native_photo':[int(scale*320.3426),int(scale*139.401)]}
  p.locator('#viewport').evaluate("(e)=>{e.scrollLeft=e.scrollWidth;e.scrollTop=e.scrollHeight*.55}")
  p.screenshot(path=str(home/f'hd-browser-{w}-142.png'))
  for n,nx,ny,wx,hy in ((500,1162,887,338.45398,302.40427),(508,1153,880,325.74515,288.9917)):
   goto(n);check(n);p.wait_for_function('Number(document.querySelector("#pageSurface").dataset.pdfScale)>5.02')
   s=float(p.get_attribute('#pageSurface','data-pdf-scale'))
   assert s*wx>=nx and s*hy>=ny,(n,s)
   result[w][f'p{n}_actual_pdf_scale']=s
  reveal();p.locator('#full').click();p.wait_for_selector('body.reading');p.locator('#exitRead').click();p.wait_for_selector('body:not(.reading)')
  # Test active printed TOC and subject index link jumps at normal layout.
  if w<600:
   reveal();p.locator('#viewSettingsOpen').click();p.locator('#fit').click();p.locator('#viewSettingsClose').click()
  else:
   reveal();p.locator('#fit').click()
  goto(18);ln=p.locator('#links a[href^="#p="]').first;ln.wait_for(state='visible');target=int(ln.get_attribute('href').split('=')[-1]);ln.click();check(target)
  goto(651);ix=p.locator('#links a[href^="#p="]').first;ix.wait_for(state='visible');target=int(ix.get_attribute('href').split('=')[-1]);assert target!=651;ix.click();check(target)
  result[w]['index_link_target']=target
  for n in (33,134,187,319,401,618,648,660):goto(n)
  reveal();p.locator('#prev').click();check(659)
  assert p.evaluate('document.documentElement.scrollWidth <= innerWidth+1')
  assert not errors,errors
  assert not bad,bad[:3]
  result[w]['page_errors']=errors;result[w]['http_failures']=bad;result[w]['console_diagnostics']=warnings[:20]
  print('READER PASS',w,result[w],flush=True)
  p.close()
 browser.close()
if serv:serv.shutdown()
(home/'browser-qa.json').write_text(json.dumps(result,ensure_ascii=False,indent=1),encoding='utf-8')
