import os,pathlib,time,json,hashlib,sys
from playwright.sync_api import sync_playwright
P=pathlib.Path(__file__).parent;BASE=sys.argv[1].rstrip('/')+'/charnley/preview/';SHA='1ceac049c283761b29aabd5cdc2cf1b64e7f559ec9f8272c85d21283a21a8dfa';exe='/workspace/scratch/a22375e61426/medrev/reader-patch/charnley/browser-install/chrome-headless-shell-linux64/chrome-headless-shell';proof=[]
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=exe if pathlib.Path(exe).exists() else None,args=['--no-sandbox','--disable-dev-shm-usage'],headless=True,proxy={'server':os.environ['HTTPS_PROXY']} if BASE.startswith('https:') and os.environ.get('HTTPS_PROXY') else None)
 held=[]
 def context(mobile):
  w=390 if mobile else 1280; c=b.new_context(viewport={'width':w,'height':844 if mobile else 860},is_mobile=mobile,has_touch=mobile,device_scale_factor=2.5 if mobile else 1,locale='uk-UA',ignore_https_errors=True);p=c.new_page();p.set_default_timeout(45000);errors=[];bad=[];requests={}
  p.on('pageerror',lambda e:errors.append(str(e)));p.on('response',lambda r:bad.append((r.status,r.url)) if r.status>=400 and ('/charnley/'in r.url or '_pdfjs/'in r.url) else requests.update({r.url:r.status}));return c,p,errors,bad,requests,w
 def wait(p,n):p.wait_for_function(f"typeof m!=='undefined'&&m&&m.source_sha256==='{SHA}'&&m.pages.length===293&&n==={n}&&!document.querySelector('#paper').hidden&&document.querySelector('#pageSurface')?.dataset.pdfPage===String({n})&&!document.querySelector('#viewport').hasAttribute('aria-busy')",timeout=90000)
 def go(p,n):p.goto(BASE+'?v=charnley-preview-16#p='+str(n),wait_until='domcontentloaded');wait(p,n)
 def click(p,s):p.evaluate('revealBars()');p.wait_for_timeout(100);p.locator(s).click()
 def do_search(p):
  click(p,'#toc');p.locator('#tabSearch').click();p.locator('#search').fill('рис. 144');p.locator('#search').press('Enter');p.wait_for_function("document.querySelector('#note').textContent.includes('Знайдено')",timeout=90000);p.locator('#entries button:visible').first.click();wait(p,200)
 def check(x,phase):
  c,p,errors,bad,requests,w=x
  assert p.evaluate('m.source_sha256')==SHA;assert p.evaluate('m.pages.length')==293 and p.evaluate('m.toc.length')==69 and p.evaluate('m.pages.reduce((s,p)=>s+p.links,0)')==855
  q=sorted(requests);assert any('/charnley/chunks/' in k for k in q),q;assert any('/charnley/preview/reader-index.json' in k for k in q);assert not errors,errors;assert not bad,bad
  rec={'phase':phase,'width':w,'source':p.evaluate('m.source_sha256'),'pages':p.evaluate('m.pages.length'),'toc':p.evaluate('m.toc.length'),'links':p.evaluate('m.pages.reduce((s,p)=>s+p.links,0)'),'page':p.evaluate('n'),'mark':p.locator('#mark').get_attribute('aria-pressed'),'request_count':len(q),'legacy_chunks':[s for s in q if '/charnley/chunks/' in s],'errors':errors[:],'bad':bad[:]};proof.append(rec);print(rec,flush=True)
 for mobile in [False,True]:
  x=context(mobile);c,p,*_=x;go(p,87);click(p,'#mark');assert p.locator('#mark').get_attribute('aria-pressed')=='true';click(p,'#next');wait(p,88);do_search(p);go(p,87);assert p.locator('#mark').get_attribute('aria-pressed')=='true';check(x,'CI preserved preview cold+reload');held.append(x)
 for x in held:x[0].close()
 b.close()
