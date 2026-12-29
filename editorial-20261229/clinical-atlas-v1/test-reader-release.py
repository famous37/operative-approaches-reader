#!/usr/bin/env python3
"""Cold desktop/Android smoke against exact staged or deployed Clinical Atlas reader. Read-only."""
import os,re,sys,pathlib,json
from playwright.sync_api import sync_playwright
SHA='41e08c0d9338b647e4d52c5711f613ff8b1229d8529d55fa1bfecb67e7c6d28c';REV=SHA[:12];N=483;BASE=sys.argv[1].rstrip('/')+'/clinical-atlas/ao/';OLD='?v=clinical-atlas-20261226';CUR='?v='+REV
with sync_playwright() as pw:
 exe=os.environ.get('READER_CHROMIUM');local='/workspace/scratch/a22375e61426/medrev/reader-patch/charnley/browser-install/chrome-headless-shell-linux64/chrome-headless-shell';exe=exe or (local if pathlib.Path(local).is_file()else None)
 b=pw.chromium.launch(executable_path=exe,args=['--no-sandbox','--disable-dev-shm-usage'],headless=True,proxy={'server':os.environ['HTTPS_PROXY']} if BASE.startswith('https:') and os.environ.get('HTTPS_PROXY') else None)
 for mobile in (False,True):
  w=390 if mobile else 1280;c=b.new_context(viewport={'width':w,'height':844 if mobile else 860},is_mobile=mobile,has_touch=mobile,device_scale_factor=2.5 if mobile else 1,locale='uk-UA',ignore_https_errors=True);p=c.new_page();p.set_default_timeout(45000);errors=[];bad=[]
  p.on('pageerror',lambda e:errors.append(str(e)));p.on('response',lambda r:bad.append((r.status,r.url)) if r.status>=400 and ('clinical-atlas/'in r.url or '_pdfjs/'in r.url) else None)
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
  go(OLD+'#p=1',1);click('#next');wait(2);assert p.evaluate('m.toc.length')==349 and p.evaluate('m.pages.reduce((s,p)=>s+(Array.isArray(p.links)?p.links.length:p.links),0)')==1252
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
  highlighted('710 пулюївських знімків',6);highlighted('спеціялізація',6,[[276.76,250.77,293.39,264.09],[57,264.97,106.10,278.29]])
  highlighted('короткими кінцівками',16,[[202.31,718.11,274.47,728.65],[195.59,730.11,216.1,740.65]])
  highlighted('антигеном HLA-B27',106,[[188.25,208.41,284.53,221.73]])
  highlighted('дегенерація спинного мозку',114,[[501.69,392.48,545.4,405.80],[309,406.68,407.15,420]])
  highlighted('референтна ділянка',135);highlighted('Z-оцінка висоти',139);highlighted('Осифікувальний міозит 1%',368,[[306.14,387.06,402.98,398.02],[472.69,388.95,483.22,397.45]])
  highlighted('п’ястково-фаланґові',478,[[57,129.30,141.25,140.41]])
  highlighted('Нью-Йоркськими критеріями критерій',481,[[352.09,360.69,490.74,372.87],[57,376.19,97.83,388.37]])
  highlighted('одним клінічним',481,[[322.04,376.19,401.65,388.37]])
  highlighted('SC і SSP позначають',481,[[427.63,559.19,525.64,571.37]])
  highlighted('першого плеснофаланґового суглоба',482);highlighted('трихоринофаланґова дисплазія',483,[[340.98,528.91,477.58,540.20]])
  negative('Осифікувальний міозит 3-4%',368);negative('критеріями першоджерело',481);negative('відомофологічні',6);negative('прямий скостенілі',242)
  link(475,260,[138.79290771484375,226.7791748046875,151.64759826660156,234.87921142578125],[0,0]);assert p.evaluate('m.pages[259].native_label')=='256'
  link(479,377,[309,601.17919921875,321.854736328125,609.2791748046875],[0,0]);assert p.evaluate('m.pages[376].native_label')=='374'
  link(349,349,[209.82618713378906,692.978759765625,233.31100463867188,702.6912841796875],[0.5190441568165371,0.8718013870061383])
  link(443,443,[262.0114440917969,409.4647521972656,280.35833740234375,419.17724609375],[0.5190466094603488,0.516665384047554])
  link(13,14,[179.4163818359375,452.2837219238281,192.62538146972656,461.9962158203125],[0.7761856504243514,0.5037005965372])
  assert p.evaluate("m.pages.slice(0,5).map(p=>p.native_label)")==['Обкладинка','Від перекладача','Півтитул','Титульна сторінка','iv']
  assert p.evaluate("m.pages.slice(-2).map(p=>p.native_label)")==['Словник 1','Словник 2']
  query('короткий словник термінів',482);query('короткий словник термінів',483);click('#mark');assert p.locator('#mark').get_attribute('aria-pressed')=='true';click('#prev');wait(482);click('#prev');wait(481);click('#next');wait(482);click('#next');wait(483);p.reload(wait_until='domcontentloaded');wait(483);assert p.locator('#mark').get_attribute('aria-pressed')=='true'
  click('#toc');p.locator('#tabToc').click();p.locator('#search').fill('Короткий словник');h=p.locator('#entries button:visible').filter(has_text='Короткий словник');assert h.count()==1;h.first.click();wait(482)
  go(OLD+'&page=121',121);assert p.evaluate('document.documentElement.scrollWidth <= innerWidth+1');click('#full');p.wait_for_selector('body.reading');p.locator('#exitRead').click();p.wait_for_selector('body:not(.reading)');assert not errors,errors;assert not bad,bad
  print('READER PASS',w,N,SHA,'TOC349 links1252 p475→260 p479→377 p349+443 figures glossary482–483 search highlights negatives bookmarks fullscreen',flush=True);c.close()
 b.close()
