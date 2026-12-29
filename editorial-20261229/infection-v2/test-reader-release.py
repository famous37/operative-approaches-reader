#!/usr/bin/env python3
"""Local reconstructed-dist and live cold smoke; exact restored-cover Osteotomies release only."""
import sys,json,os,pathlib,re
from playwright.sync_api import sync_playwright
SHA=os.environ['READER_SOURCE_SHA'];REV=SHA[:12];N=501
BASE=sys.argv[1].rstrip('/')+'/infection/ao/';OLD='?v=infection-20261226';CUR='?v='+REV
with sync_playwright() as pw:
 exe=os.environ.get('READER_CHROMIUM')
 if not exe:
  local='/workspace/scratch/a22375e61426/medrev/reader-patch/charnley/browser-install/chrome-headless-shell-linux64/chrome-headless-shell';exe=local if pathlib.Path(local).is_file() else None
 b=pw.chromium.launch(executable_path=exe,args=['--no-sandbox','--disable-dev-shm-usage'],headless=True)
 for mobile in (False,True):
  w=390 if mobile else 1280;c=b.new_context(viewport={'width':w,'height':844 if mobile else 860},is_mobile=mobile,has_touch=mobile,device_scale_factor=2.5 if mobile else 1,locale='uk-UA');p=c.new_page();p.set_default_timeout(45000);errors=[];bad=[]
  p.on('pageerror',lambda e:errors.append(str(e)));p.on('response',lambda r:bad.append((r.status,r.url)) if r.status>=400 and ('infection/'in r.url or '_pdfjs/'in r.url) else None)
  def wait(n):
   p.wait_for_function(f"typeof m!=='undefined'&&m&&m.source_sha256==='{SHA}'&&m.pages.length==={N}&&n==={n}&&!document.querySelector('#paper').hidden&&document.querySelector('#pageSurface')?.dataset.pdfPage===String({n})&&!document.querySelector('#viewport').hasAttribute('aria-busy')",timeout=90000)
   p.wait_for_timeout(200)
  def go(q,n):
   p.goto(BASE+q,wait_until='domcontentloaded');wait(n);assert p.url.endswith(CUR+'#p='+str(n)),p.url
  def click(sel):p.evaluate('revealBars()');p.wait_for_timeout(120);p.locator(sel).click()
  def link():
   a=p.locator('#links a[href^="#p="]').first;a.wait_for(state='visible');t=int(a.get_attribute('href').split('=')[-1]);a.click();wait(t);return t
  go(OLD+'#p=1',1);click('#next');wait(2)
  go(OLD+'#p=3',3);assert 'Медіяцентр' in p.locator('#printed').inner_text()
  go(OLD+'#p=60',60);click('#mark');assert p.locator('#mark').get_attribute('aria-pressed')=='true';p.reload(wait_until='domcontentloaded');wait(60);assert p.locator('#mark').get_attribute('aria-pressed')=='true'
  go(OLD+'#p=15',15);lt=link()
  go(CUR+'#p=1',1);click('#toc');p.locator('#tabSearch').click();p.locator('#search').fill('додатковий словник');p.locator('#search').press('Enter');p.wait_for_function("document.querySelector('#note').textContent.includes('Знайдено сторінок')&&!document.querySelector('#note').textContent.includes('%')",timeout=120000);h=p.locator('#entries button:visible').filter(has_text=re.compile(r'Арк\.\s*501\b|Додатковий словник'));assert h.count()>0;h.first.click();wait(501);gl=link()
  go(CUR+'#p=501',501);click('#mark');assert p.locator('#mark').get_attribute('aria-pressed')=='true';click('#prev');wait(500);click('#next');wait(501);p.reload(wait_until='domcontentloaded');wait(501);assert p.locator('#mark').get_attribute('aria-pressed')=='true'
  go(OLD+'&page=422',422);assert p.evaluate('document.documentElement.scrollWidth <= innerWidth+1')
  click('#full');p.wait_for_selector('body.reading');p.locator('#exitRead').click();p.wait_for_selector('body:not(.reading)')
  assert not errors,errors;assert not bad,bad
  print('READER PASS',w,N,SHA,'TOC, old literal URL, links',lt,gl,'search glossary, marks, fullscreen',flush=True);c.close()
 b.close()
