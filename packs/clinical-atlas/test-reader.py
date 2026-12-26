from playwright.sync_api import sync_playwright
import sys,json,urllib.request
root=sys.argv[1].rstrip('/')+'/'
base=root+'clinical-atlas/ao/'
m=json.load(urllib.request.urlopen(base+'manifest.json?v=20261226',timeout=30))
assert len(m['pages'])==481 and len(m['toc'])==348 and sum(p['links'] for p in m['pages'])==1249
assert m['source_sha256']=='fb15f94a44ce2022f62d60be484c5b78a966e880d38c75fbad5ec30452fe6bdc'
assert m['pages'][4]['label']=='Копірайт'
with sync_playwright() as pw:
 browser=pw.chromium.launch(args=['--no-sandbox'])
 for w in (390,1280):
  p=browser.new_page(viewport={'width':w,'height':860},has_touch=w<600,is_mobile=w<600)
  p.set_default_timeout(50000);errors=[];bad=[]
  p.on('pageerror',lambda e:errors.append(str(e)))
  p.on('response',lambda r:bad.append((r.status,r.url)) if r.status>=400 and '/clinical-atlas/' in r.url else None)
  def check(n):
   p.wait_for_selector(f'#paper.surface-ready #pageSurface[data-pdf-page="{n}"]')
   p.wait_for_function(f'document.querySelector("#page").value==="{n}"&&!document.querySelector("#viewport").hasAttribute("aria-busy")')
   assert '481' in p.inner_text('#total')
  def reveal():
   if p.locator('body').evaluate("(e)=>e.classList.contains('quiet')"):p.keyboard.press('Escape')
  def goto(n):
   reveal();p.locator('#page').fill(str(n));p.locator('#page').press('Enter');check(n)
  p.goto(base);check(1)
  if w<600:
   # Actual browser multitouch input, not invocations of private UI functions.
   c=p.context.new_cdp_session(p)
   def touch(kind,*points):
    c.send('Input.dispatchTouchEvent',dict(type='touch'+kind,touchPoints=[dict(x=x,y=y,id=i) for i,(x,y) in enumerate(points)]))
   touch('Start',(290,400))
   for i in range(1,7):touch('Move',(290-185*i/6,400))
   touch('End');check(2)
   p.wait_for_function("document.body.classList.contains('quiet')")
   p.wait_for_timeout(350);p.touchscreen.tap(175,400)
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
  goto(3);assert 'Півтитул' in p.inner_text('#printed')
  goto(5);assert 'Копірайт' in p.inner_text('#printed')
  goto(87);p.locator('#mark').click();assert p.get_attribute('#mark','aria-pressed')=='true'
  p.reload();check(87);assert p.get_attribute('#mark','aria-pressed')=='true'
  reveal();p.locator('#toc').click();p.locator('#panel[open]').wait_for()
  p.locator('#tabToc').click();p.locator('#search').fill('Від перекладача')
  hit=p.locator('#entries button:visible').filter(has_text='Від перекладача').first
  hit.wait_for();hit.click();check(2)
  reveal();p.locator('#toc').click();p.locator('#tabSearch').click();p.locator('#search').fill('остеохондрома');p.locator('#search').press('Enter')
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
  n=8
  p.goto(base+'#p='+str(n));p.reload();check(n)
  ln=p.locator('#links a[href^="#p="]').first;ln.wait_for(state='visible');target=int(ln.get_attribute('href').split('=')[-1]);ln.click();check(target)
  # The index must navigate to an actual printed page, not a mechanical physical offset.
  p.goto(base+'#p=475');check(475)
  ix=p.locator('#links a[href^="#p="]').first;ix.wait_for(state='visible')
  target=int(ix.get_attribute('href').split('=')[-1]);assert target!=475
  ix.click();check(target)
  print('INDEX PASS',w,'->',target,flush=True)
  for n in (17,63,117,122,139,252,354,475,481):
   p.goto(base+'#p='+str(n));check(n)
  p.keyboard.press('Escape');p.locator('#prev').click();check(480)
  assert p.evaluate('document.documentElement.scrollWidth <= innerWidth+1')
  assert not errors,errors
  assert not bad,bad[:3]
  print('READER PASS',w,481,'TOC, active-link, search, bookmark persistence, zoom, fullscreen, navigation',flush=True)
  p.close()
 browser.close()

