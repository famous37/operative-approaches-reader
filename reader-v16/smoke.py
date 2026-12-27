from indexer import *
from playwright.sync_api import sync_playwright
keys=json.loads(Path('keys.json').read_bytes())
checks=json.loads(Path('checks.json').read_bytes())
def wait(k):
    p.wait_for_selector(f'#paper.surface-ready #pageSurface[data-pdf-page="{k}"]')
    p.wait_for_function("!view.hasAttribute('aria-busy')")
def fits(s):
    assert p.locator(s).evaluate_all("els=>els.length&&els.every(e=>e.getBoundingClientRect().right<=innerWidth+1&&e.getBoundingClientRect().left>=-1)"),s
def check(slug,N):
    global p
    errors=[]
    url='http://127.0.0.1:8124/dist/'+(slug+'/' if slug else '')
    p=browser.new_page(viewport={'width':390,'height':820},has_touch=True,is_mobile=True,reduced_motion='no-preference')
    p.set_default_timeout(25000)
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.on('console',lambda e:print('CONSOLE',e.text[:220]) if e.type=='error' else None)
    p.on('response',lambda r:print('HTTP',r.status,r.url[:150]) if r.status>=400 else None)
    if slug=='ao':
        def relay(route):
            path=urllib.parse.urlsplit(route.request.url).path
            assert re.fullmatch('/campbell-ua-data-[12]/chunks/[0-9]+.pdf',path)
            route.fulfill(response=p.request.get('https://famous37.github.io'+path))
        p.route('**/campbell-ua-data-*/chunks/*.pdf',relay)
    p.add_init_script("""{
       const key=%s;
       if(!localStorage.getItem(key+'page')){
         localStorage.setItem(key+'page','3');localStorage.setItem(key+'marks','[3]');
       }
    }"""%json.dumps(keys[slug]))
    try:
        p.goto(url);wait(3)
        assert p.evaluate("marks.includes(3)&&!cropped&&document.body.classList.contains('dark')")
        assert p.evaluate("getComputedStyle(document.querySelector('footer')).backgroundColor==='rgba(0, 0, 0, 0)'")
        fits('header,footer,#prev,#next,#viewSettingsOpen')
        p.click('#next');wait(4)
        p.click('#toc')
        p.wait_for_selector('#entries .toc-node')
        fits('#panel')
        p.click('#tabMarks')
        assert p.locator('#entries .entry-row').count()>=1
        p.click('#tabSearch')
        if slug in checks:
            k,word=checks[slug]
            p.fill('#search',word);p.press('#search','Enter')
            p.wait_for_selector('#entries .entry-row button')
            p.locator('#entries .entry-row button').first.click()
            p.wait_for_selector('#findBar:not([hidden])')
            p.click('#findClose')
        else:p.click('#close')
        p.evaluate('revealBars()')
        p.click('#viewSettingsOpen')
        p.check('#layoutMode input[value=spread]')
        p.click('#viewSettingsClose')
        p.wait_for_selector('.neighbor canvas')
        p.set_viewport_size({'width':1280,'height':810})
        p.wait_for_timeout(480)
        p.evaluate('revealBars()')
        fits('header,footer,#prev,#next,#viewSettingsOpen')
        p.click('#viewSettingsOpen');p.check('#layoutMode input[value=scroll]')
        p.click('#viewSettingsClose')
        p.wait_for_function("chosenLayout==='scroll' && !view.hasAttribute('aria-busy')")
        p.evaluate('revealBars()')
        p.click('#viewSettingsOpen');p.check('#layoutMode input[value=single]')
        p.click('#viewSettingsClose')
        p.wait_for_timeout(240)
        p.evaluate('(target)=>show(target)',N);wait(N)
        p.reload();wait(N)
        assert not errors,errors
        print('PASSED',slug or 'operative',N,'pages / bookmarks / search / 3 layouts / restoration',flush=True)
    except Exception:
        print('FAIL',slug,errors,p.evaluate("[document.title,document.querySelector('#status')?.textContent,document.querySelector('#note')?.textContent,location.href]"),flush=True)
        raise
    finally:p.close()
with sync_playwright() as pw:
    browser=pw.chromium.launch()
    for slug,N in books.items():check(slug,N)
    if 'native' in books:
        legacy=json.loads((ROOT/'native/manifest.json').read_bytes())['legacy']
        old=72
        k=legacy[old] if isinstance(legacy,list) else legacy[str(old)]
        p=browser.new_page(viewport={'width':390,'height':820},is_mobile=True)
        p.add_init_script("localStorage.setItem('ao-fracture-reader:v1:page','72');localStorage.setItem('ao-fracture-reader:v1:marks','[72]')")
        p.goto('http://127.0.0.1:8124/dist/native/')
        wait(k)
        assert p.evaluate('(k)=>marks.includes(k)',k)
        p.goto('http://127.0.0.1:8124/dist/native/#p=519')
        mapped=legacy[519] if isinstance(legacy,list) else legacy['519']
        wait(mapped)
        p.goto('http://127.0.0.1:8124/dist/native/#p=519&r=3')
        wait(519)
        p.reload()
        wait(519)
        print('AO prior mark restored, hash resolved',k,flush=True)
        p.close()
    browser.close()
