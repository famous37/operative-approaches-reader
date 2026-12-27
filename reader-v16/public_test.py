"""Verify published book URLs including the AO landing page, without writing reader data outside an ephemeral context."""
from indexer import SITES
from playwright.sync_api import sync_playwright
def check(browser,repo,slug,total):
    url='https://famous37.github.io/'+repo+'/'+(slug+'/' if slug and slug!='native' else '')+'?v=16#p=2'
    p=browser.new_page(viewport={'width':390,'height':844},is_mobile=True,has_touch=True)
    p.set_default_timeout(18000)
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.on('response',lambda r:print('HTTP',r.status,r.url[:160]) if r.status>=400 else None)
    p.on('console',lambda e:print('Console',e.text[:180]) if e.type=='error' else None)
    def ready(k):
        p.wait_for_selector(f'#paper.surface-ready #pageSurface[data-pdf-page="{k}"]')
        p.wait_for_function("!view.hasAttribute('aria-busy')")
    try:
        p.goto(url,wait_until='domcontentloaded')
        if slug=='native':
            p.wait_for_url('**/native/**')
        ready(2)
        assert p.evaluate('m.pages.length')==total
        assert p.evaluate("""getComputedStyle(document.querySelector('footer')).backgroundColor==='rgba(0, 0, 0, 0)' && document.body.classList.contains('dark')""")
        session=p.context.new_cdp_session(p)
        p.focus('#viewport')
        for t,x in [('Start',300),('Move',265),('Move',199),('Move',140),('Move',84),('End',0)]:
            session.send('Input.dispatchTouchEvent',dict(type='touch'+t,touchPoints=[dict(x=x,y=411)] if x else []))
        ready(3)
        p.keyboard.press('ArrowLeft')
        ready(2)
        p.evaluate("revealBars()")
        p.click('#toc')
        p.wait_for_selector('.toc-node')
        assert p.evaluate("$('panel').getBoundingClientRect().right<=innerWidth+1")
        p.click('#close')
        assert not errors,errors
        print('LIVE-TOUCH',total,p.url,p.title(),flush=True)
    except Exception as ex:
        print('CHECK FAILED',url,p.url,repr(ex)[:300],errors,flush=True)
        return False
    finally:p.close()
    return True
with sync_playwright() as pw:
    browser=pw.chromium.launch()
    failed=[]
    for repo,items in sorted(SITES.items(),key=lambda x:x[0].startswith('ao-')):
        if repo=='ao-fracture-reader':
            import time,urllib.request
            for _ in range(30):
                try:
                    with urllib.request.urlopen('https://famous37.github.io/ao-fracture-reader/native/index.html?check='+str(time.time_ns()),timeout=10) as res:
                        if b'reader-v16/' in res.read():break
                except OSError:pass
                time.sleep(8)
        for slug,N in items.items():
            if not check(browser,repo,slug,N):failed.append((repo,slug,N))
    browser.close()
    assert not failed,failed
    print('VERIFIED 20 public books, swipe, keyboard, contents, original page counts')
