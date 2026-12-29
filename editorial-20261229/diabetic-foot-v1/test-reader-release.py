#!/usr/bin/env python3
"""Cold desktop/Android smoke against exact staged or deployed Diabetic Foot reader. Read-only."""
import os,re,sys,pathlib,json
from playwright.sync_api import sync_playwright
SHA='234cd1baa6eb070034f499e94d8e051f291cc7f36f5b2f9377fa841abb11851d';REV=SHA[:12];N=178;BASE=sys.argv[1].rstrip('/')+'/diabetic-foot/ao/';OLD='?v=diabetic-foot-20261226';CUR='?v='+REV
with sync_playwright() as pw:
 exe=os.environ.get('READER_CHROMIUM');local='/workspace/scratch/a22375e61426/medrev/reader-patch/charnley/browser-install/chrome-headless-shell-linux64/chrome-headless-shell';exe=exe or (local if pathlib.Path(local).is_file()else None)
 b=pw.chromium.launch(executable_path=exe,args=['--no-sandbox','--disable-dev-shm-usage'],headless=True)
 for mobile in (False,True):
  w=390 if mobile else 1280;c=b.new_context(viewport={'width':w,'height':844 if mobile else 860},is_mobile=mobile,has_touch=mobile,device_scale_factor=2.5 if mobile else 1,locale='uk-UA');p=c.new_page();p.set_default_timeout(45000);errors=[];bad=[]
  p.on('pageerror',lambda e:errors.append(str(e)));p.on('response',lambda r:bad.append((r.status,r.url)) if r.status>=400 and ('diabetic-foot/'in r.url or '_pdfjs/'in r.url) else None)
  def wait(n):
   p.wait_for_function(f"typeof m!=='undefined'&&m&&m.source_sha256==='{SHA}'&&m.pages.length==={N}&&n==={n}&&!document.querySelector('#paper').hidden&&document.querySelector('#pageSurface')?.dataset.pdfPage===String({n})&&!document.querySelector('#viewport').hasAttribute('aria-busy')",timeout=90000);p.wait_for_timeout(200)
  def go(q,n):p.goto(BASE+q,wait_until='domcontentloaded');wait(n);assert p.url.endswith(CUR+'#p='+str(n)),p.url
  def click(sel):p.evaluate('revealBars()');p.wait_for_timeout(120);p.locator(sel).click()
  def query(term,n):
   click('#toc');p.locator('#tabSearch').click();p.locator('#search').fill(term);p.locator('#search').press('Enter');p.wait_for_function("document.querySelector('#note').textContent.includes('Знайдено сторінок')&&!document.querySelector('#note').textContent.includes('%')",timeout=120000)
   ref=p.evaluate(f'pageReference({n})');h=p.locator('#entries button:visible').filter(has=p.locator('.pnum',has_text=re.compile('^'+re.escape(ref)+'$')));assert h.count()==1,(term,n,ref,p.locator('#entries').inner_text()[:500]);h.first.click();wait(n)
  def link(page,target,rect,dest):
   go(CUR+'#p='+str(page),page);rows=p.evaluate(f"json(m.linksEndpoint+'{page:05}.json')");orig=p.evaluate(f'm.pages[{page-1}]');xx,yy,rr,bb=rect;want=(xx/orig['width'],yy/orig['height'],(rr-xx)/orig['width'],(bb-yy)/orig['height']);opts=[i for i,l in enumerate(rows)if l.get('page')==target and max(abs(l[k]-v)for k,v in zip(('x','y','w','h'),want))<.00005];assert len(opts)==1
   row=rows[opts[0]];assert max(abs(a-b)for a,b in zip(row['dest'],dest))<1e-6 and row['zoom']==0;p.wait_for_function(f'document.querySelectorAll("#links a").length==={len(rows)}',timeout=40000);a=p.locator('#links a').nth(opts[0]);assert a.get_attribute('href')=='#p='+str(target);a.click();wait(target)
  go(OLD+'#p=1',1);click('#next');wait(2);assert p.evaluate('m.toc.length')==205 and p.evaluate('m.pages.reduce((s,p)=>s+(Array.isArray(p.links)?p.links.length:p.links),0)')==1104
  go(OLD+'#p=90',90);click('#mark');assert p.locator('#mark').get_attribute('aria-pressed')=='true';p.reload(wait_until='domcontentloaded');wait(90);assert p.locator('#mark').get_attribute('aria-pressed')=='true'
  query('мікросудинні ускладнення',17);query('білок/креатинін',17);query('альбумін/креатинін',17);query('великим аніонним',17);query('непроліферативна',17);query('резекція головки однієї плеснової кістки',77);query('мітиглінід',19);query('пульс пальпаторно',77);query('клапоть-сокирка',101);query('пальце-плечовий індекс',178);query('тол-подібний рецептор',178);link(17,22,[372.6170654296875,521.860595703125,383.27703857421875,532.5206298828125],[0,0]);link(17,17,[227.0601348876953,433.9361572265625,240.3851318359375,445.73675537109375],[0.5093476328972953,0.08055555555555556]);link(175,86,[417.48541259765625,335.3572998046875,427.1854248046875,346.09521484375],[0.1011217844353918,0.6377867916666666]);
  query('короткий словник термінів',177);query('короткий словник термінів',178);click('#mark');assert p.locator('#mark').get_attribute('aria-pressed')=='true';click('#prev');wait(177);click('#prev');wait(176);click('#next');wait(177);click('#next');wait(178);p.reload(wait_until='domcontentloaded');wait(178);assert p.locator('#mark').get_attribute('aria-pressed')=='true'
  click('#toc');p.locator('#tabToc').click();p.locator('#search').fill('Короткий словник');h=p.locator('#entries button:visible').filter(has_text='Короткий словник');assert h.count()==1;h.first.click();wait(177)
  go(OLD+'&page=121',121);assert p.evaluate('document.documentElement.scrollWidth <= innerWidth+1');click('#full');p.wait_for_selector('body.reading');p.locator('#exitRead').click();p.wait_for_selector('body:not(.reading)');assert not errors,errors;assert not bad,bad
  print('READER PASS',w,N,SHA,'TOC205 links1104 p17→22/17 p175[71]→86 glossary177–178 search bookmarks fullscreen',flush=True);c.close()
 b.close()
