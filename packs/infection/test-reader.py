from playwright.sync_api import sync_playwright
import sys,json,urllib.request
root=sys.argv[1].rstrip('/')+'/'
base=root+'infection/ao/'
m=json.load(urllib.request.urlopen(base+'manifest.json?v=20261226',timeout=30))
assert len(m['pages'])==500 and len(m['toc'])==59 and sum(p['links'] for p in m['pages'])==4321
assert m['source_sha256']=='a176b629fd53f069971027330bc0ea49f77b4cbd2ef450f532e1fe731fbc050b'
# The sanitized public media page has a generic instruction and no credential.
s=json.load(urllib.request.urlopen(base+m['searchChunks'][0]['src'],timeout=30))
assert 'власний код' in s['texts'][2] and not __import__('re').search(r'\b[A-Z0-9]{4}(?:-[A-Z0-9]{4}){3}\b',s['texts'][2])
with sync_playwright() as pw:
 browser=pw.chromium.launch(args=['--no-sandbox'])
 for w in (390,1280):
  p=browser.new_page(viewport={'width':w,'height':860},has_touch=w<600,is_mobile=w<600)
  p.set_default_timeout(50000);errors=[];bad=[]
  p.on('pageerror',lambda e:errors.append(str(e)))
  p.on('response',lambda r:bad.append((r.status,r.url)) if r.status>=400 and '/infection/' in r.url else None)
  def check(n):
   p.wait_for_selector(f'#paper.surface-ready #pageSurface[data-pdf-page="{n}"]')
   p.wait_for_function(f'document.querySelector("#page").value==="{n}"&&!document.querySelector("#viewport").hasAttribute("aria-busy")')
   assert '500' in p.inner_text('#total')
  def reveal():
   if p.locator('body').evaluate("(e)=>e.classList.contains('quiet')"):p.keyboard.press('Escape')
  def goto(n):
   reveal();p.locator('#page').fill(str(n));p.locator('#page').press('Enter');check(n)
  p.goto(base+'#p=1');check(1)
  if w<600:
   # Actual browser multitouch input, not invocations of private UI functions.
   c=p.context.new_cdp_session(p)
   def touch(kind,*points):
    c.send('Input.dispatchTouchEvent',dict(type='touch'+kind,touchPoints=[dict(x=x,y=y,id=i) for i,(x,y) in enumerate(points)]))
   touch('Start',(290,400))
   for i in range(1,7):touch('Move',(290-185*i/6,400))
   touch('End');check(2)
   p.wait_for_function("document.body.classList.contains('quiet')")
   p.touchscreen.tap(175,400)
   p.wait_for_function("!document.body.classList.contains('quiet')",timeout=4000)
   old=float(p.get_attribute('#pageSurface','data-pdf-scale'))
   touch('Start',(140,420),(240,420))
   for i in range(1,6):touch('Move',(140-12*i,420),(240+12*i,420))
   touch('End')
   p.wait_for_function(f'Number(document.querySelector("#pageSurface").dataset.pdfScale)>{old*1.2}')
   p.reload();check(2);reveal()
   print('TOUCH PASS',w,'swipe pinch auto-hide',flush=True)
  else:
   p.locator('#next').click();check(2)
  goto(3);assert 'Медіяцентр' in p.inner_text('#printed')
  goto(7);assert 'Копірайт' in p.inner_text('#printed')
  goto(87);p.locator('#mark').click();assert p.get_attribute('#mark','aria-pressed')=='true'
  p.reload();check(87);assert p.get_attribute('#mark','aria-pressed')=='true'
  reveal();p.locator('#toc').click();p.locator('#panel[open]').wait_for()
  p.locator('#tabToc').click();p.locator('#search').fill('Від перекладача')
  hit=p.locator('#entries button:visible').filter(has_text='Від перекладача').first
  hit.wait_for();hit.click();check(2)
  reveal();p.locator('#toc').click();p.locator('#tabSearch').click();p.locator('#search').fill('біоплівка');p.locator('#search').press('Enter')
  p.wait_for_function("document.querySelector('#note').textContent.includes('Знайдено сторінок:')")
  assert p.locator('#entries button:visible').count()>0
  p.locator('#close').click();goto(87)
  p.locator('#viewSettingsOpen').click()
  if w<600:
   old=float(p.get_attribute('#pageSurface','data-pdf-scale'));p.locator('#plus').click();p.locator('#viewSettingsClose').click()
  else:
   p.locator('#viewSettingsClose').click();old=float(p.get_attribute('#pageSurface','data-pdf-scale'));p.locator('#plus').click()
  p.wait_for_function(f'Number(document.querySelector("#pageSurface").dataset.pdfScale)>{old}')
  reveal();p.locator('#full').click();p.wait_for_selector('body.reading');p.locator('#exitRead').click();p.wait_for_selector('body:not(.reading)')
  n=next(i+1 for i,x in enumerate(m['pages']) if x['links']>0)
  p.goto(base+'#p='+str(n));p.reload();check(n)
  ln=p.locator('#links a[href^="#p="]').first;ln.wait_for(state='visible');target=int(ln.get_attribute('href').split('=')[-1]);ln.click();check(target)
  for n in (100,103,109,210,274,277,453,474,500):
   p.goto(base+'#p='+str(n));check(n)
  p.keyboard.press('Escape');p.locator('#prev').click();check(499)
  assert p.evaluate('document.documentElement.scrollWidth <= innerWidth+1')
  assert not errors,errors
  assert not bad,bad[:3]
  print('READER PASS',w,500,'TOC, active-link, search, bookmark persistence, zoom, fullscreen, navigation',flush=True)
  p.close()
 browser.close()

