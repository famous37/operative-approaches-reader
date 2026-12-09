"""Real-browser checks for the new book; no tests are bypassed."""
import sys,subprocess,time,urllib.request
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
root=Path(sys.argv[1]).resolve()
server=subprocess.Popen([sys.executable,"-m","http.server","8765","--bind","127.0.0.1","--directory",str(root)],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
try:
    for _ in range(50):
        try:urllib.request.urlopen("http://127.0.0.1:8765/",timeout=1).close();break
        except OSError:time.sleep(.2)
    else:raise RuntimeError("Test server unavailable")
    with sync_playwright() as pw:
        engine=sys.argv[2];browser=getattr(pw,engine).launch()
        for width,height in [(320,640),(390,844),(800,360),(1440,900)]:
            ctx=browser.new_context(viewport={"width":width,"height":height},has_touch=width<900,reduced_motion="reduce")
            page=ctx.new_page();requests=[];errors=[]
            page.on("request",lambda r:requests.append(r.url));page.on("pageerror",lambda e:errors.append(str(e)))
            page.on("console",lambda m:print(engine,m.type,m.text,flush=True) if m.type in ("warning","error") else None)
            page.goto("http://127.0.0.1:8765/#p=11")
            expect(page.locator("#pageSurface")).to_have_attribute("data-pdf-page","11",timeout=60000)
            expect(page.locator("#viewport")).not_to_have_attribute("aria-busy","true")
            assert page.evaluate("m.pages.length===489&&m.toc.length===157")
            assert len({u for u in requests if u.endswith(".pdf")})==1
            assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
            page.locator("#toc").click();page.locator("#tocCollapse").click()
            expect(page.locator(".toc-tree")).to_be_visible()
            roots=page.locator(".toc-node").count();assert 1<roots<157
            page.locator(".toc-toggle").first.click();assert page.locator(".toc-node").count()>roots
            page.locator("#tocLocate").click();expect(page.locator("#tocLocation")).to_contain_text("11")
            page.locator("#search").fill("Трансоральний");expect(page.locator(".toc-tree")).to_contain_text("Трансоральний")
            page.locator("#close").click()
            page.locator("#quickSearch").click();page.locator("#search").fill("хребта");page.locator("#submitSearch").click()
            expect(page.locator("#note")).to_contain_text("Знайдено сторінок:",timeout=60000)
            assert page.locator("#entries button").count()>0
            page.locator("#close").click();page.locator("#mark").click()
            page.locator("#toc").click();page.locator("#tabMarks").click();expect(page.locator("#entries")).to_contain_text("11")
            page.locator("#close").click()
            initial=page.locator("#pageSurface").evaluate("e=>e.width")
            if not page.locator("#plus").is_visible():
                page.locator("#viewSettingsOpen").click();page.locator("#plus").click();page.locator("#viewSettingsClose").click()
            else:page.locator("#plus").click()
            page.wait_for_function("w=>document.querySelector('#pageSurface').width>w",arg=initial,timeout=30000)
            page.locator("#viewSettingsOpen").click();page.locator('[data-preset="text"]').click()
            expect(page.locator("#value-sharpness")).to_have_text("20%")
            page.locator("#resetDisplay").click();page.locator("#viewSettingsClose").click()
            page.locator("#page").fill("245");page.locator("#page").press("Enter")
            expect(page.locator("#pageSurface")).to_have_attribute("data-pdf-page","245",timeout=60000)
            page.reload();expect(page.locator("#pageSurface")).to_have_attribute("data-pdf-page","245",timeout=60000)
            for k in ("s","p","c"):
                assert page.evaluate("k=>!document.querySelector('#pageSurface').dispatchEvent(new KeyboardEvent('keydown',{key:k,ctrlKey:true,bubbles:true,cancelable:true}))",k)
            page.emulate_media(media="print");expect(page.locator("#book")).to_be_hidden()
            assert not errors,errors
            print("PASS",engine,width,height,flush=True);ctx.close()
        browser.close()
finally:server.terminate();server.wait(timeout=10)
