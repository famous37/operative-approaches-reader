from playwright.sync_api import sync_playwright
import base64,hashlib
url='http://127.0.0.1:8124/charnley/preview/'
def ready(n):
    p.wait_for_selector(f'#paper.surface-ready #pageSurface[data-pdf-page="{n}"]')
    p.wait_for_function("!document.querySelector('#viewport').hasAttribute('aria-busy')")
def snap(key):
    p.wait_for_timeout(320)
    print('CHECK',key,p.evaluate("[n,innerWidth,view.clientWidth,view.scrollWidth]"))
    assert p.evaluate("['header','footer'].every(key=>{const el=document.querySelector(key);return el.getBoundingClientRect().right<=innerWidth+1})")
def inspect_ui(key,selector=None):
    p.wait_for_timeout(340)
    if selector:
        assert p.locator(selector).evaluate("(el)=>el.scrollWidth<=el.clientWidth+1 && el.getBoundingClientRect().right<=innerWidth+1"), key
    if key=='reading':
        inspect_ui('bar','header')
        inspect_ui('bottom','footer')
        return
    if key=='desktop' or key.startswith('foot') and key not in ['foot3201','foot4120','foot8440']:return
    data=p.locator(selector).screenshot(type='jpeg',quality=85)
    print("UILOOK"+key,base64.b64encode(data).decode())
def choose(layout):
    p.evaluate('revealBars()')
    p.click('#viewSettingsOpen')
    p.check('#layoutMode input[value="'+layout+'"]')
    p.click('#viewSettingsClose')
    p.wait_for_timeout(350)
def search(q):
    p.keyboard.press('Control+f')
    p.fill('#search',q)
    p.press('#search','Enter')
    try:p.wait_for_selector('.entry-row button')
    except Exception:
        print("Search state",p.evaluate("[panel.open,tab,searchSeq,$('note').textContent,$('search').value,document.activeElement.id]"))
        raise
    print(q,p.inner_text('#note'))
with sync_playwright() as pw:
    browser=pw.chromium.launch()
    for w,h in [(390,844),(1280,840),(320,610)]:
        print('TEST',w,flush=True)
        errors=[]
        p=browser.new_page(viewport=dict(width=w,height=h),has_touch=w<700,is_mobile=w<700,device_scale_factor=1,color_scheme='light')
        p.on('pageerror',lambda e:(print('ERROR',e.stack[:600]),errors.append(str(e))))
        p.on('console',lambda e:print(e.type,e.text[:300]) if e.type=='error' else None)
        p.set_default_timeout(10000)
        p.add_init_script('''localStorage.setItem("charnley-preview:v1:trim","true");
          localStorage.setItem("charnley-preview:v1:position", JSON.stringify({p:208,z:3,mode:'width',a:{fx:.3,fy:.7}}));
          localStorage.setItem("charnley-preview-display-v1",JSON.stringify({contrast:135,warmth:20}));''')
        p.goto(url+'#p=208')
        ready(208)
        assert p.evaluate("document.body.classList.contains('dark')")
        assert p.evaluate('view.scrollWidth<=view.clientWidth+2')
        snap(str(w))
        assert p.evaluate("$('fastNav').hidden && $('fastGrip').tabIndex===-1 && !$('rail').offsetWidth && !$('parts').children.length")
        print('Chapters',w,p.evaluate("[chapters.length,sectionName(208),uiProgress.style.getPropertyValue('--cuts').length]"))
        assert p.evaluate("chapters.length>=16 && uiProgress.style.getPropertyValue('--cuts')!==''")
        if w==1280:
            bar=p.locator('#progress').bounding_box()
            p.mouse.move(bar['x']+bar['width']*.71,bar['y']+bar['height']/2)
            p.wait_for_selector('#pageHint')
            p.wait_for_selector('#pageHint .miniPage')
            assert p.evaluate("hint.querySelector('img').naturalWidth>=151")
            assert p.evaluate("n===208 && hint.textContent.includes(sectionName(208)) && !scrubbing")
            p.mouse.move(500,400)
            p.wait_for_selector('#pageHint',state='hidden')
            p.focus('#progress')
            other=p.evaluate('chapters[byPage[n]+1].page')
            p.keyboard.press('Shift+ArrowRight')
            ready(other)
            p.click('#returnPage')
            ready(208)
            print("Desktop chapter navigation and hover passed")
        assert p.evaluate('''async()=>{const orig=await (await fetch('manifest.json')).json();
          return zoom===1 && m.pages.length===293 && m.pages.every((g,i)=>!('box' in g)&&g.width===orig.pages[i].width&&g.height===orig.pages[i].height)
          && getComputedStyle($('pageSurface')).filter==='none' && !$('trimMargins').checked && pageFrames.every((g,i)=>g.width===orig.pages[i].width&&g.height===orig.pages[i].height)
          && paper.getBoundingClientRect().top>=document.querySelector('header').getBoundingClientRect().bottom-1
          && paper.getBoundingClientRect().bottom<=document.querySelector('footer').getBoundingClientRect().top+1}''')
        print('Original dimensions verified',w)
        if w==390:
            ref=browser.new_page(viewport=dict(width=w,height=h),has_touch=True,is_mobile=True,device_scale_factor=1)
            ref.goto(url.replace('/preview/', '/ao/')+'#p=208')
            ref.wait_for_selector('#pageSurface[data-pdf-page="208"]')
            def pixels(tab):
                return hashlib.sha256(tab.evaluate("document.querySelector('#pageSurface').toDataURL()").encode()).hexdigest()
            print('Compare original',pixels(ref),pixels(p))
            assert pixels(ref)==pixels(p)
            ref.close()
        original_bitmap=p.evaluate("document.querySelector('#pageSurface').toDataURL()")
        p.evaluate("revealBars()")
        p.click('#viewSettingsOpen')
        p.click('#trimMargins')
        p.click('#viewSettingsClose')
        p.wait_for_timeout(500)
        assert p.evaluate("cropped && pageFrames[207].width < m.pages[207].width && pageFrames[207].height < m.pages[207].height && n===208")
        assert p.evaluate("document.querySelector('#pageSurface').toDataURL()")!=original_bitmap
        p.reload()
        ready(208)
        assert p.is_checked('#trimMargins')
        assert p.evaluate('cropped && pageFrames[207].x>0 && pageFrames[0].x===0')
        p.evaluate("revealBars()")
        p.click('#viewSettingsOpen')
        p.click('#trimMargins')
        p.click('#viewSettingsClose')
        p.wait_for_timeout(550)
        assert p.evaluate("document.querySelector('#pageSurface').toDataURL()")==original_bitmap
        p.reload()
        ready(208)
        assert not p.is_checked('#trimMargins')
        print('Crop opt-in, persistence and full restoration passed',w)
        if w==390:
            inspect_ui('reading')
            p.click('#toc')
            inspect_ui('toc','#panel')
            p.click('#tabMarks')
            p.click('#close')
        p.click('#jumpOpen')
        if w==390:inspect_ui('jump','#jump')
        assert p.input_value('#page')=='192'
        p.fill('#page','999')
        p.press('#page','Enter')
        assert p.get_attribute('#page','aria-invalid')=='true'
        p.fill('#page','193')
        p.press('#page','Enter')
        ready(209)
        p.click('#jumpOpen')
        p.click('#leafMode')
        p.fill('#page','208')
        p.press('#page','Enter')
        ready(208)
        print('Jump by both numbers OK',w)
        p.focus('#viewport')
        if w==320:
            p.click('#viewSettingsOpen')
            inspect_ui('mini','#viewSettings')
            p.click('#viewSettingsClose')
            assert not errors
            p.close()
            continue
        if w==390:
            session=p.context.new_cdp_session(p)
            def touch(action,x):
                session.send('Input.dispatchTouchEvent',dict(type=action,touchPoints=[dict(x=x,y=411)] if x else []))
            touch('touchStart',300)
            for x in [265,199,140,84]:touch('touchMove',x)
            touch('touchEnd',None)
            ready(209)
            p.keyboard.press('ArrowLeft')
            ready(208)
            p.keyboard.press('Escape')
            print('Swipe OK')
        p.keyboard.press('b')
        assert p.get_attribute('#mark','aria-pressed')=='true'
        p.keyboard.press('b')
        p.keyboard.press('Space')
        assert p.evaluate("document.body.classList.contains('quiet')")
        p.keyboard.press('Space')
        p.keyboard.press('f')
        assert p.evaluate("document.body.classList.contains('reading')")
        p.keyboard.press('Escape')
        p.keyboard.press('ArrowRight')
        ready(209)
        search('рис. 149')
        p.locator('.entry-row button').first.click()
        ready(208)
        p.wait_for_selector('#hits i')
        search('femur')
        p.wait_for_selector('#entries mark')
        p.click('#close')
        p.focus('#viewport')
        # A folded chapters panel gives the desktop viewport more room.
        for _ in range(7):
            p.keyboard.press('Equal')
            if p.evaluate('zoom>2 && view.scrollWidth-view.clientWidth>=58 && view.scrollHeight-view.clientHeight>=133'):break
        print("Zoom",p.evaluate('[zoom,document.activeElement.tagName,view.scrollWidth,view.clientWidth]'))
        p.wait_for_timeout(360)
        original=p.evaluate('()=>{view.scrollTo(58,133);return [zoom,view.scrollLeft,view.scrollTop]}')
        p.wait_for_timeout(250)
        p.reload()
        ready(208)
        p.wait_for_timeout(360)
        restored=p.evaluate('[zoom,view.scrollLeft,view.scrollTop]')
        print('POSITION',original,restored)
        assert original==restored and original[0]>2 and original[1:]==[58,133]
        p.keyboard.press('0')
        p.evaluate("revealBars()")
        p.click('#viewSettingsOpen')
        if w==390:snap('settings')
        inspect_ui('main'+str(w),'#viewSettings')
        assert p.evaluate("getComputedStyle($('viewSettings')).backdropFilter.includes('blur(')")
        p.click('#filters summary')
        p.click('[data-preset="text"]')
        assert p.evaluate("$('adjust-contrast').style.getPropertyValue('--level')==='50%'")
        p.locator('#resetDisplay').scroll_into_view_if_needed()
        if w==390:inspect_ui('sliders','#viewSettings')
        p.click('#resetDisplay')
        p.click('#filters summary')
        p.click('#guide summary')
        assert p.locator('.shortcuts div').count()==15
        p.click('#guide summary')
        p.click('#darkTheme')
        assert not p.evaluate("document.body.classList.contains('dark')")
        p.click('#trimMargins')
        p.click('#pinBars')
        assert not p.is_checked('#showEdge')
        if w>=1000:
            assert not p.is_checked('#showChapters')
            p.check('#showChapters')
        else:assert not p.is_visible('#showChapters')
        if w==390:inspect_ui('light','#viewSettings')
        assert not p.evaluate("$('filters').open")
        p.click('#viewSettingsClose')
        p.reload()
        ready(208)
        assert not p.evaluate("document.body.classList.contains('dark')")
        assert p.is_checked('#pinBars')
        p.evaluate("hideBars()")
        assert not p.evaluate("document.body.classList.contains('quiet')")
        choose('scroll')
        p.wait_for_selector('[data-rendered="209"]')
        p.evaluate('view.scrollTop=positions[208].top-48')
        ready(209)
        if w>=760:
            assert p.is_checked('#showChapters') and p.is_visible('#rail')
            choose('spread')
            p.wait_for_selector('[data-rendered="210"]')
            p.keyboard.press('ArrowRight')
            ready(211)
            p.wait_for_selector('[data-rendered="212"]')
            snap('spread')
            p.evaluate('revealBars()')
            inspect_ui('desktop')
            assert p.evaluate("""()=>{
              const box=s=>document.querySelector(s).getBoundingClientRect();
              return box('#rail').top>box('header').bottom && box('#rail').bottom<=innerHeight
                && box('#parts [aria-current]').bottom<=box('#parts').bottom+1
                && box('#allMarks').top>=box('#parts').bottom-1;
            }""")
        p.evaluate("revealBars()")
        p.click('#viewSettingsOpen')
        p.click('#trimMargins')
        p.click('#viewSettingsClose')
        assert p.evaluate("!cropped")
        p.wait_for_timeout(350)
        print("After trim",p.evaluate("[n,view.scrollTop,positions[n-1]?.top,Array.from(stage.querySelectorAll('canvas'),c=>c.dataset.frame)]"))
        ready(211 if w>=760 else 209)
        p.wait_for_selector('[data-rendered="212"]' if w>=760 else '[data-rendered="210"]')
        choose('single')
        if w==390:
            p.context.set_offline(True)
            p.evaluate("location.hash='p=3'")
            p.wait_for_function("paper.hidden && !view.hasAttribute('aria-busy')")
            p.context.set_offline(False)
            ready(3)
            print('Reconnect OK')
        assert not errors,errors
        p.close()
    errors=[]
    p=browser.new_page(viewport=dict(width=412,height=892),is_mobile=True,has_touch=True,device_scale_factor=1)
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.set_default_timeout(8000)
    p.goto(url+'#p=13')
    ready(13)
    p.evaluate("revealBars();zoomAt(1.5)")
    for ww,hh in [(412,892),(320,568),(360,800),(600,900),(601,800),(844,390),(768,1024),(1024,768),(900,1440),(1440,900),(390,844)]:
        p.set_viewport_size(dict(width=ww,height=hh))
        p.evaluate("revealBars()")
        p.wait_for_timeout(330)
        for back in [False,True]:
            p.evaluate("(back)=>{jumps=back?[{p:208}]:[];controls()}",back)
            result=p.evaluate("""()=>{
               const box=id=>$(id).getBoundingClientRect(),a=box('printed'),button=box('jumpOpen'),
                 footer=document.querySelector('footer').getBoundingClientRect(),c=getComputedStyle($('printed'));
               return [n===13,zoom===1.5,a.width>40,a.left>=box('prev').right-1,a.right<=box('next').left+1,
                 a.left>=button.left-1,a.right<=button.right+1,box('viewSettingsOpen').right<=footer.right+1,
                 c.textOverflow==='ellipsis' && c.overflow==='hidden' && c.whiteSpace==='nowrap',
                 innerWidth>412||$('printed').scrollWidth>$('printed').clientWidth,
                 $('jumpOpen').title.includes($('printed').textContent),$('total').scrollWidth<=$('total').clientWidth+1,
                 document.querySelector('header').getBoundingClientRect().right<=innerWidth+1];
            }""")
            print('LABEL',ww,hh,back,result,p.inner_text('#printed'))
            if ww in [412,320,844,1024]:inspect_ui('foot'+str(ww)+str(int(back)),'footer')
            assert all(result),result
        if ww in [320,844,1024]:
            p.click('#jumpOpen')
            assert p.inner_text('#currentLabel')==p.inner_text('#printed')
            inspect_ui('name'+str(ww),'#jump')
            p.click('#jumpClose')
            p.click('#viewSettingsOpen')
            inspect_ui('panel'+str(ww),'#viewSettings')
            p.click('#viewSettingsClose')
    assert not errors,errors
    p.close()
    p=browser.new_page(viewport=dict(width=390,height=844),has_touch=True,is_mobile=True,device_scale_factor=1)
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.set_default_timeout(10000)
    p.goto(url+'#p=17')
    ready(17)
    def check_gap(expected):
        p.wait_for_selector('[data-rendered="18"]')
        state=p.evaluate("""()=>{
           const a=paper.getBoundingClientRect(),b=stage.querySelector('.neighbor').getBoundingClientRect();
           return [n,b.left-a.right,b.top-a.top,b.height-a.height,+$('spreadGap').value,
               getComputedStyle($('pageSurface')).boxShadow,stage.classList.contains('joined')];
        }""")
        print("SPREAD",expected,state)
        assert state==[17,expected,0,0,expected,'none',expected==0]
    choose('spread')
    check_gap(2)
    p.evaluate("revealBars()")
    p.click('#viewSettingsOpen')
    inspect_ui('spreadGap','#viewSettings')
    p.focus('#spreadGap')
    p.keyboard.press('End')
    check_gap(20)
    p.keyboard.press('ArrowLeft')
    check_gap(19)
    p.click('#flushPages')
    check_gap(0)
    p.click('#flushPages')
    check_gap(19)
    p.click('#flushPages')
    p.click('#viewSettingsClose')
    p.reload()
    ready(17)
    check_gap(0)
    p.evaluate('revealBars()')
    inspect_ui('spreadBar','footer')
    p.click('#viewSettingsOpen')
    inspect_ui('joined','#viewSettings')
    p.click('#viewSettingsClose')
    for ww,hh in [(320,610),(844,390),(768,1024),(1280,840),(390,844)]:
        p.set_viewport_size(dict(width=ww,height=hh))
        p.wait_for_timeout(410)
        check_gap(0)
        assert p.evaluate("view.scrollWidth<=view.clientWidth+1")
    point="""()=>{const r=stage.querySelector('.neighbor').getBoundingClientRect();return r.x+r.width*.5}"""
    before=p.evaluate(point)
    p.evaluate("""()=>{const r=stage.querySelector('.neighbor').getBoundingClientRect();zoomAt(2,r.x+r.width*.5,r.y+r.height*.5)}""")
    p.wait_for_timeout(420)
    check_gap(0)
    after=p.evaluate(point)
    print('Right page center before/after zoom',before,after)
    assert abs(after-before)<=1 and p.evaluate("zoom===2 && view.scrollLeft>0")
    p.evaluate("zoomAt(3,view.clientWidth*.75,view.clientHeight/2);view.scrollTop=50")
    p.evaluate('revealBars()')
    inspect_ui('glass','footer')
    p.evaluate("zoom=1;fit();centerPageStart()")
    p.wait_for_timeout(450)
    p.evaluate('hideBars(true)')
    p.wait_for_timeout(350)
    data=p.screenshot(type='jpeg',quality=90,clip=dict(x=100,y=345,width=190,height=150))
    print("UILOOKseam",base64.b64encode(data).decode())
    from PIL import Image
    from io import BytesIO
    edge=p.evaluate("paper.getBoundingClientRect().right")
    sample=Image.open(BytesIO(p.screenshot(clip=dict(x=round(edge)-2,y=365,width=4,height=90)))).convert('L')
    assert min(sample.getextrema())>220,sample.getextrema()
    print("Seam luminance",sample.getextrema())
    p.keyboard.press('ArrowRight')
    ready(19)
    p.wait_for_selector('[data-rendered="20"]')
    p.evaluate("show(293)")
    ready(293)
    assert p.evaluate("!stage.querySelector('.neighbor')&&!stage.classList.contains('joined')")
    choose('single')
    assert p.evaluate("$('gutter').hidden")
    assert not errors,errors
    print("Joined spread, zoom, rotation, paging and persistence passed")
    p.close()
    # Follow the visible pixels at every paint, including abandoned turns.
    p=browser.new_page(viewport=dict(width=412,height=880),has_touch=True,is_mobile=True)
    p.on('pageerror',lambda e:(print("ERROR",e),errors.append(str(e))))
    p.set_default_timeout(9000)
    p.goto(url+'#p=17')
    ready(17)
    for mode in ['single','spread','scroll']:
        if mode!='single':choose(mode)
        p.evaluate('show(17)')
        ready(17)
        p.wait_for_timeout(650)
        if mode=='scroll':p.wait_for_selector('.neighbor [data-rendered="18"]')
        step=2 if mode=='spread' else 1
        log=p.evaluate("""async step=>{
          let frames=0,missing=0,shift=0,tears=0,stopped=false,scroll=[],seen=new Set();
          const start=performance.now();
          const loop=()=>{
            if(stopped)return;
            const main=$('pageSurface'),k=Number(main?.dataset.pdfPage);
            if(!main||!main.width||paper.hidden||stage.hidden)missing++;
            if(paper.style.translate||getComputedStyle(paper).transform!=='none')shift++;
            if(spread()&&+stage.querySelector('.neighbor canvas')?.dataset.rendered!==k+1)tears++;
            frames++;seen.add(k);scroll.push(view.scrollTop);requestAnimationFrame(loop);
          };
          loop();
          await show(17+step);
          const ms=performance.now()-start;
          await new Promise(resolve=>setTimeout(resolve,280));
          stopped=true;
          return {frames,missing,shift,tears,ms,seen:[...seen],monotone:scroll.every((x,i)=>!i||x>=scroll[i-1]-1)};
        }""",step)
        print('MOTION',mode,log)
        assert log['frames']>1 and log['missing']==log['shift']==log['tears']==0 and log['monotone']
        assert log['seen']==[17,17+step]
        p.evaluate("""async step=>{await Promise.all([2,3,1,4,2].map(x=>show(17+x*step)))}""",step)
        ready(17+step*2)
        p.wait_for_timeout(330)
        assert p.evaluate("k=>n===k&&+$('pageSurface').dataset.pdfPage===k&&!document.querySelector('.outgoing')",17+step*2)
        if mode=='scroll':
            p.evaluate("view.scrollTop=positions[19].top-33")
            ready(20)
            assert p.evaluate("Math.abs(view.scrollTop-(positions[19].top-33))<2")
        if mode=='spread':
            p.emulate_media(reduced_motion='reduce')
            p.evaluate("show(23)")
            ready(23)
            assert p.evaluate("!document.querySelector('.outgoing')")
            p.emulate_media(reduced_motion='no-preference')
    assert not errors,errors
    p.close()
    # Genuine touch input via Chromium, including capture outside the thumb.
    p=browser.new_page(viewport=dict(width=390,height=844),is_mobile=True,has_touch=True)
    p.on("pageerror",lambda e:(print("ERROR",e),errors.append(str(e))))
    p.set_default_timeout(7500)
    p.goto(url+'#p=17')
    ready(17)
    session=p.context.new_cdp_session(p)
    def finger(action,x=0,y=0):
        points=[] if action in ('End','Cancel') else [dict(x=x,y=y)]
        session.send("Input.dispatchTouchEvent",dict(type="touch"+action,touchPoints=points))
    def flick():
        finger('Start',180,614)
        for y in [560,451,324,200]:finger('Move',180,y)
        finger('End')
    def handle():
        return p.evaluate("""()=>{const r=$('fastGrip').getBoundingClientRect();
           return [r.left+r.width/2,r.top+r.height/2,$('fastNav').offsetHeight-r.height]}""")
    flick()
    ready(18)
    assert p.evaluate("$('fastNav').hidden && !$('fastNav').classList.contains('visible') && !edgeSeek.active")
    p.evaluate('revealBars()')
    p.click('#viewSettingsOpen')
    p.check('#showEdge')
    p.click('#viewSettingsClose')
    p.reload()
    ready(18)
    assert p.evaluate("$('showEdge').checked && !$('fastNav').hidden")
    p.evaluate('show(17)')
    ready(17)
    flick()
    ready(18)
    p.wait_for_selector('#fastNav.visible')
    x,y,travel=handle()
    print("Vertical page swipe",x,y,travel)
    assert 340<x<=370 and travel>500
    assert p.evaluate('''()=>{
        const r=document.querySelector('#fastGrip .grip').getBoundingClientRect(),g=$('fastGrip').getBoundingClientRect();
        return r.right===innerWidth && r.width<=16 && r.height<=36 && g.width>=44 && g.height>=44;
    }''')
    finger('Start',x,y)
    for i in range(1,6):finger('Move',x-18*i,y+travel*190/292*i/5)
    p.wait_for_selector('#fastNav.seeking')
    p.wait_for_function("+$('fastGrip').getAttribute('aria-valuenow')===208")
    assert p.evaluate("getComputedStyle($('fastNav'),'::before').right==='0px'")
    p.wait_for_selector('#fastTip .miniPage')
    assert p.evaluate("$('fastTip').getBoundingClientRect().left>=0")
    assert p.evaluate("$('fastTip').querySelector('img').src.endsWith('/mini/208.webp')")
    print("Tip",p.evaluate("[n,$('fastGrip').getAttribute('aria-valuenow'),$('fastTip').textContent]"))

    data=p.screenshot(clip=dict(x=0,y=int(y+travel*190/292)-72,width=390,height=144),type='jpeg',quality=88)
    print("UILOOKgrip",base64.b64encode(data).decode())
    assert p.evaluate("n===18 && +$('fastGrip').getAttribute('aria-valuenow')===208 && $('fastTip').textContent.includes('192')")
    finger('End')
    ready(208)
    assert p.evaluate('jumps.at(-1).p===18')
    x,y,_=handle()
    finger('Start',x,y)
    finger('Move',x-60,20)
    finger('Cancel')
    p.wait_for_function("!edgeSeek.active")
    assert p.evaluate("n===208 && + $('fastGrip').getAttribute('aria-valuenow')===208")
    p.wait_for_function("getComputedStyle($('fastGrip')).pointerEvents==='none'")
    print("Touch seek, preview, cancellation and auto-hide passed")
    choose('spread')
    flick()
    ready(210)
    assert p.evaluate("stage.querySelector('.neighbor canvas').dataset.rendered==='211'")
    x,y,_=handle()
    p.mouse.move(x,y)
    p.mouse.down()
    p.mouse.move(x-60,15,steps=5)
    p.mouse.up()
    ready(1)
    p.focus('#fastGrip')
    p.keyboard.press('End')
    ready(293)
    p.keyboard.press('Home')
    ready(1)
    p.focus('#viewport')
    print("Spread swipe, mouse and keyboard seek passed")
    choose('scroll')
    p.evaluate('show(70)')
    ready(70)
    p.wait_for_timeout(380)
    start=p.evaluate('view.scrollTop')
    flick()
    p.wait_for_timeout(290)
    moved=p.evaluate('view.scrollTop')-start
    print("Fling distance",moved)
    assert moved>540 and p.evaluate("$('fastNav').classList.contains('visible')")
    x,y,_=handle()
    finger('Start',x,y)
    p.wait_for_selector('#fastNav.seeking')
    held=p.evaluate('view.scrollTop')
    finger('Move',x-60,830)
    p.wait_for_timeout(160)
    assert p.evaluate("view.scrollTop")==held
    finger('End')
    ready(293)
    p.wait_for_timeout(300)
    assert p.evaluate("n===293 && + $('fastGrip').getAttribute('aria-valuenow')===293")
    x,y,_=handle()
    finger('Start',x,y)
    finger('Move',x-65,10)
    finger('End')
    ready(1)
    p.wait_for_timeout(310)
    assert p.evaluate("n===1 && view.scrollTop===0")
    print("Continuous fling, stop, capture and endpoints passed")
    p.evaluate("revealBars()")
    p.click('#viewSettingsOpen')
    p.uncheck('#showEdge')
    p.click('#viewSettingsClose')
    p.evaluate('show(70)')
    ready(70)
    p.wait_for_timeout(340)
    p.evaluate("view.scrollTop=positions[69].top+32;revealBars()")
    p.wait_for_timeout(360)
    original=p.evaluate("[n,view.scrollTop]")
    assert original[0]==70 and p.evaluate("$('fastNav').hidden")
    bar=p.locator('#progress').bounding_box()
    y=bar['y']+bar['height']/2
    def horizontal(k):return bar['x']+2.5+(bar['width']-5)*(k-1)/292
    seq_before=p.evaluate("seq")
    finger('Start',horizontal(70),y)
    for k in [100,140,154,178,208]:finger('Move',horizontal(k),y)
    p.wait_for_function("!hint.hidden && hint.textContent.includes('XIII.')")
    p.wait_for_selector('#pageHint .miniPage')
    assert p.evaluate("hint.querySelector('img').src.endsWith('/mini/'+uiProgress.value+'.webp')")
    print("Bottom hint",p.evaluate("[n,seq,uiProgress.value,hint.textContent]"))
    assert p.evaluate("seq") == seq_before
    assert p.evaluate('''()=>{
       const k=uiProgress.valueAsNumber,r=hint.getBoundingClientRect();
       return scrubbing && n===70 && Math.abs(k-208)<=1 && hint.innerText.includes(sectionName(k)) &&
         hint.innerText.includes(pageName(k)) && hint.innerText.includes(k+' / 293') &&
         r.left>=0 && r.right<=innerWidth && r.bottom<uiProgress.getBoundingClientRect().top;
    }''')
    target=int(p.input_value('#progress'))
    data=p.screenshot(clip=dict(x=0,y=566,width=390,height=278),type='jpeg',quality=90)
    print("UILOOKseek",base64.b64encode(data).decode())
    finger('End')
    ready(target)
    assert p.locator('.miniPage').count()==0
    assert p.evaluate("hint.hidden && !scrubbing && seq") == seq_before+1
    p.click('#returnPage')
    ready(70)
    p.wait_for_timeout(260)
    assert p.evaluate('[n,view.scrollTop]')==original
    print('Chapter preview, single commit and exact return passed',original)
    p.reload()
    ready(70)
    assert p.evaluate("$('fastNav').hidden && !$('showEdge').checked")
    assert not errors,errors
    p.close()

    # Typography should be personal to this preview and independent of the page settings.
    p=browser.new_page(viewport=dict(width=390,height=844),has_touch=True,is_mobile=True)
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.set_default_timeout(6000)
    p.goto(url+'#p=104')
    ready(104)
    p.evaluate("revealBars();zoomAt(1.5)")
    p.wait_for_timeout(360)
    def sizes():
        return p.evaluate("""()=>['#tabToc','#tabSearch','#tabMarks','#tocLocate','#uiTitle','#pageHint strong'].map(s=>parseFloat(getComputedStyle(document.querySelector(s)).fontSize))""")
    def fits(selector):
        bad=p.locator(selector).evaluate_all("""els=>els.filter(el=>el.clientWidth>0 && el.scrollWidth>el.clientWidth+1)
           .map(el=>[el.id||el.className,el.textContent.slice(0,24),el.scrollWidth,el.clientWidth])""")
        if bad: print("TYPE overflow",bad[:8],flush=True)
        assert not bad,(selector,bad[:5])
    default=sizes()
    print('TYPE default',default)
    assert default==[15,15,15,14,15,14]
    assert p.input_value('#uiSize')=='100'
    p.click('#viewSettingsOpen')
    p.click('#uiLess')
    assert p.input_value('#uiSize')=='95'
    p.click('#uiMore')
    p.press('#uiSize','End')
    assert p.is_disabled('#uiMore') and p.inner_text('#uiValue')=='125%'
    assert sizes()==[value*1.25 for value in default]
    p.click('#viewSettingsClose')
    assert p.evaluate("[n,zoom,chosenLayout,cropped]")==[104,1.5,'single',False]
    p.reload()
    ready(104)
    assert p.input_value('#uiSize')=='125' and p.evaluate("zoom===1.5")
    for ww,hh in [(320,568),(390,844),(844,390),(1280,840)]:
        p.set_viewport_size(dict(width=ww,height=hh))
        p.evaluate('revealBars()')
        p.wait_for_timeout(320)
        print('TYPE 125%',ww,hh,sizes())
        assert sizes()==[value*1.25 for value in default]
        assert p.evaluate("""()=>getComputedStyle($('fastTip').querySelector('strong')).fontSize==='17.5px'""")
        fits('header, footer, #total, #toc, #quickSearch')
        p.click('#viewSettingsOpen')
        fits('#viewSettings,.settings-content,.prefs label,#uiText,#uiReset,#layoutMode span,.dialogtop')
        if ww==320:inspect_ui('typeSettings','#viewSettings')
        p.click('#filters summary')
        fits('#viewSettings,.presets button,.adjust-label,#resetDisplay')
        p.click('#filters summary')
        p.click('#viewSettingsClose')
        p.click('#toc')
        p.click('#tabToc')
        p.wait_for_selector('.toc-go-title')
        fits('#panel, #panel .tabs button, #tocTools button, #tocLocation, #entries, .toc-go, .toc-page')
        assert p.evaluate("""()=>[...document.querySelectorAll('.toc-page')].some(el=>el.textContent==='Арк. 13') &&
         [...document.querySelectorAll('.toc-page')].some(el=>el.textContent==='с. 88')""")
        p.click('#tocCollapse')
        if ww==320:inspect_ui('typeToc','#panel')
        p.click('#tabSearch')
        p.fill('#search','рис. 149')
        p.click('#submitSearch')
        p.wait_for_selector('.entry-row .pnum')
        fits('#searchForm, #submitSearch, #entries, .entry-row, .entry-row button, .entry-row .pnum')
        if ww==390:inspect_ui('typeSearch','#panel')
        p.click('#tabMarks')
        fits('#panel .tabs button')
        p.click('#tabToc')
        p.click('#close')
        assert p.evaluate("[n,zoom,chosenLayout,cropped]")==[104,1.5,'single',False]
    p.evaluate('revealBars()')
    p.click('#viewSettingsOpen')
    p.press('#uiSize','Home')
    assert p.is_disabled('#uiLess') and p.input_value('#uiSize')=='90'
    assert all(abs(a-b*.9)<.01 for a,b in zip(sizes(),default))
    p.click('#uiReset')
    assert p.input_value('#uiSize')=='100' and sizes()==default
    p.click('#viewSettingsClose')
    p.reload()
    ready(104)
    assert p.input_value('#uiSize')=='100' and p.evaluate("zoom===1.5 && !cropped")
    p.evaluate("localStorage.setItem(KEY+'uiPercent','5000')")
    p.reload()
    ready(104)
    assert p.input_value('#uiSize')=='100'
    assert not errors,errors
    p.set_viewport_size(dict(width=320,height=568))
    choose('spread')
    p.evaluate('rememberJump(208);show(208)')
    ready(208)
    p.evaluate('revealBars()')
    p.click('#viewSettingsOpen')
    p.press('#uiSize','End')
    p.click('#viewSettingsClose')
    p.wait_for_timeout(320)
    print('TYPE narrow spread',p.inner_text('#printed'),p.inner_text('#total'))
    assert p.is_visible('#returnPage') and p.inner_text('#printed')=='с. 192–193'
    inspect_ui('typeSpread','footer')
    fits('footer, #printed, #total')
    assert not errors,errors
    print('TYPE scale limits, reset, tabs, contents, search, page settings and reload passed')
    p.close()

    # Test entry points by interaction, including actual touch events and clipboard refusal.
    p=browser.new_page(viewport=dict(width=440,height=856),has_touch=True,is_mobile=True,device_scale_factor=1)
    p.set_default_timeout(7000)
    errors=[]
    p.on('pageerror',lambda e:(print("ERROR",e.stack[:500]),errors.append(str(e))))
    p.context.grant_permissions(['clipboard-write','clipboard-read'])
    p.add_init_script("""Object.defineProperty(navigator,'connection',{value:Object.assign(new EventTarget(),{saveData:true,effectiveType:'4g',downlink:10})})""")
    p.goto(url+'?page=75&ignore=this#p=75')
    ready(75)
    assert p.locator('#recent').count()==1
    p.wait_for_timeout(550)
    assert p.evaluate("!nativePages.cached(pagePlan(76)[0])")
    p.evaluate("navigator.connection.saveData=false;navigator.connection.dispatchEvent(new Event('change'))")
    p.wait_for_function('!!nativePages.cached(pagePlan(76)[0])')
    print('EXTRA Adaptive warming honored Save-Data and resumed after change')
    p.click('#toc')
    assert p.evaluate("['tocLocation','note'].map(x=>getComputedStyle($(x)).fontSize)")==['14px','13px']
    inspect_ui('location','#panel')
    p.click('#close')
    search('рис. 149')
    p.locator('.entry-row button').first.click()
    ready(208)
    p.wait_for_selector('#hits i')
    assert p.inner_text('#findIndex')=='1 із 2' and p.is_disabled('#findPrev')
    inspect_ui('result','#findBar')
    p.click('#findNext')
    ready(209)
    assert p.inner_text('#findIndex')=='2 із 2' and p.is_disabled('#findNext')
    p.keyboard.press('Shift+F3')
    ready(208)
    p.click('#findCount')
    assert p.input_value('#search')=='рис. 149' and p.locator('.matchCurrent').count()==1
    p.locator('.entry-row button').last.click()
    ready(209)
    p.click('#findClose')
    assert not p.is_visible('#findBar') and not p.locator('#hits i').count()
    session=p.context.new_cdp_session(p)
    back=p.locator('#returnPage').bounding_box()
    finger('Start',back['x']+back['width']/2,back['y']+back['height']/2)
    p.wait_for_selector('#historyView')
    finger('End')
    p.wait_for_timeout(120)
    print('EXTRA Hold release',p.evaluate("[n,$('jump').open,$('historyList').innerText]"))
    assert p.evaluate("n===209 && $('jump').open")
    assert p.locator('#historyList button').count()<=20
    inspect_ui('places','#jump')
    p.locator('#historyList button').filter(has_text='с. 59').first.click()
    ready(75)
    p.click('#returnPage')
    ready(209)
    print('EXTRA Search traversal, result list, hold, history and one-tap return passed')
    p.click('#jumpOpen')
    p.click('#copyLink')
    p.wait_for_selector('#copyStatus')
    direct=p.evaluate('navigator.clipboard.readText()')
    print('EXTRA Copy',direct,p.inner_text('#copyStatus'))
    assert direct==url+'#p=209'
    p.click('#jumpClose')
    opened=browser.new_page()
    opened.goto(direct)
    opened.wait_for_selector('#pageSurface[data-pdf-page="209"]')
    opened.close()
    p.bring_to_front()
    choose('spread')
    p.evaluate("Object.defineProperty(navigator,'clipboard',{value:undefined})")
    p.click('#jumpOpen')
    p.click('#copyRight')
    assert p.input_value('#copyManual')==url+'#p=210'
    inspect_ui('share','#jump')
    p.click('#jumpClose')
    print('EXTRA Exact links, right leaf and clipboard fallback passed')
    choose('single')
    def settings():
        p.evaluate('revealBars()')
        p.click('#viewSettingsOpen')
        if not p.evaluate("$('panelPrefs').open"):p.click('#panelPrefs summary')
    def rotate(w,h):
        p.set_viewport_size(dict(width=w,height=h))
        p.wait_for_timeout(475)
        print('EXTRA rotate',w,p.evaluate("[n,chosenLayout,zoom,spreadGap,$('uiSize').value,$('compactBars').checked,$('panelOpacity').value]"))
    def profile():
        return p.evaluate("[n,chosenLayout,zoom,spreadGap,$('uiSize').valueAsNumber,$('compactBars').checked,$('panelOpacity').valueAsNumber]")
    p.evaluate('revealBars()')
    old=p.locator('header').bounding_box()['height']+p.locator('footer').bounding_box()['height']
    settings()
    assert p.is_checked('#byRotation')
    assert 'повороту екрана' in p.inner_text('#rotationHelp')
    assert 'рентгенограм' not in p.inner_text('#rotationHelp')
    assert 'рентгенограм' in p.text_content('#filters .settings-note')
    print('EXTRA Reader preferences and image adjustment help are distinct')
    p.press('#panelOpacity','End')
    p.check('#compactBars')
    p.click('#uiMore')
    p.locator('#panelPrefs summary').scroll_into_view_if_needed()
    inspect_ui('profile','#viewSettings')
    p.click('#viewSettingsClose')
    p.wait_for_timeout(300)
    assert p.locator('header').bounding_box()['height']+p.locator('footer').bounding_box()['height']<old
    assert p.evaluate("getComputedStyle(document.querySelector('header')).backgroundColor").startswith('rgb(')
    assert profile()==[209,'single',1,2,105,True,100],profile()
    rotate(856,440)
    choose('spread')
    settings()
    p.uncheck('#compactBars')
    p.press('#panelOpacity','Home')
    p.press('#uiSize','End')
    p.click('#flushPages')
    p.click('#viewSettingsClose')
    p.evaluate('zoomAt(1.5)')
    p.wait_for_timeout(300)
    assert profile()==[209,'spread',1.5,0,125,False,50],profile()
    assert p.evaluate("getComputedStyle(document.querySelector('header')).backgroundColor").endswith(', 0.5)')
    rotate(440,856)
    assert profile()==[209,'single',1,2,105,True,100],profile()
    p.evaluate('revealBars()')
    p.click('#next')
    ready(210)
    rotate(856,440)
    assert profile()==[210,'spread',1.5,0,125,False,50],profile()
    p.reload()
    ready(210)
    assert profile()==[210,'spread',1.5,0,125,False,50],profile()
    settings()
    p.uncheck('#byRotation')
    p.click('#viewSettingsClose')
    rotate(320,568)
    assert profile()==[210,'spread',1.5,0,125,False,50],profile()
    settings()
    fits('#viewSettings,.settings-content,#panelPrefs,#panelPrefs label,#panelPrefs summary,.opacityControl')
    p.click('#viewSettingsClose')
    p.click('#jumpOpen')
    fits('#jump,#jumpActions,#jumpActions button')
    p.click('#historyOpen')
    fits('#jump,#historyView,#historyList,#historyList button')
    p.click('#jumpClose')
    assert not errors,errors
    print('EXTRA Independent orientations, shared progress, compact mode and opacity passed')
    p.close()

    # Content must clear the system gesture area, even with a changing bottom inset.
    p=browser.new_page(viewport=dict(width=440,height=854),has_touch=True,is_mobile=True,device_scale_factor=1)
    errors=[]
    p.set_default_timeout(8000)
    p.on('pageerror',lambda e:(print('ERROR',e.stack[:420]),errors.append(str(e))))
    p.goto(url+'#p=105')
    ready(105)
    session=p.context.new_cdp_session(p)
    def inset(size):
        try:
            session.send('Emulation.setSafeAreaInsetsOverride',{'insets':{'bottom':size}})
        except Exception as exc:
            print('SURFACE Using CSS inset fixture',str(exc)[:100])
        if not p.evaluate("(x)=>parseFloat(getComputedStyle(document.body).getPropertyValue('--system-bottom'))===x",size):
            p.evaluate("(x)=>document.documentElement.style.setProperty('--system-bottom',x+'px')",size)
        p.wait_for_timeout(320)
    inset(34)
    p.evaluate('revealBars()')
    def safe(selector,bottom):
        rect=p.locator(selector).bounding_box()
        assert rect and rect['x']>=-1 and rect['x']+rect['width']<=p.viewport_size['width']+1,(selector,rect)
        assert rect['y']+rect['height']<=p.viewport_size['height']-bottom+1,(selector,rect,bottom)
    def lower(key):
        data=p.screenshot(clip=dict(x=0,y=p.viewport_size['height']-184,width=p.viewport_size['width'],height=184),type='jpeg',quality=88)
        print('UILOOK'+key,base64.b64encode(data).decode())
    safe('footer',34)
    fits('footer,.toolbar,.nav-group,.mark-group,#total')
    assert p.evaluate("""()=>{
      const footer=document.querySelector('footer'),c=getComputedStyle(footer);
      return c.backgroundColor==='rgba(0, 0, 0, 0)' && c.backgroundImage==='none' &&
        c.backdropFilter==='none' && getComputedStyle(footer.querySelector('.nav-group')).backdropFilter.includes('blur') &&
        $('jumpOpen').offsetWidth>95 && $('viewSettingsOpen').offsetWidth>=44;
    }""")
    lower('clearDock')
    p.click('#toc')
    p.wait_for_timeout(280)
    assert p.evaluate("parseFloat(getComputedStyle(document.querySelector('footer')).opacity)===0")
    safe('#panel',34)
    p.evaluate("$('entries').scrollTop=$('entries').scrollHeight")
    p.wait_for_timeout(240)
    safe('#entries .toc-node:last-child',34)
    lower('screenBottom')
    print('SURFACE mobile safe area',p.evaluate("[innerHeight,$('panel').getBoundingClientRect().bottom,document.querySelector('#entries .toc-node:last-child').getBoundingClientRect().bottom]"))
    p.click('#tabSearch')
    p.wait_for_timeout(280)
    assert p.evaluate("getComputedStyle(document.querySelector('#panel .tabs'),'::before').transform!=='none'")
    p.click('#tabMarks')
    p.click('#tabToc')
    p.click('#theme')
    inspect_ui('navLight','#panel')
    p.click('#close')
    p.wait_for_timeout(250)
    p.click('#mark')
    lower('dockLight')
    p.click('#viewSettingsOpen')
    safe('#viewSettings',34)
    p.wait_for_timeout(240)
    safe('#viewSettings',34)
    p.click('#viewSettingsClose')
    p.emulate_media(reduced_motion='reduce')
    p.click('#toc')
    p.click('#tabSearch')
    motion=p.evaluate("""()=>[
       getComputedStyle($('panel')).animationName,
       getComputedStyle(document.querySelector('#panel .tabs'),'::before').transitionDuration,
       getComputedStyle(document.querySelector('footer')).transitionDuration
    ]""")
    print('SURFACE Reduced motion',motion)
    assert motion==['none','0s','0s'],motion
    p.click('#close')
    p.set_viewport_size(dict(width=320,height=568))
    inset(24)
    p.evaluate('revealBars()')
    safe('footer',24)
    p.click('#toc')
    safe('#panel',24)
    fits('#panel,#tocTools,.tabs,.tabs button,#entries')
    p.click('#close')
    p.set_viewport_size(dict(width=844,height=390))
    inset(16)
    p.evaluate('revealBars()')
    safe('footer',16)
    p.click('#toc')
    safe('#panel',16)
    fits('#panel,#tocTools,.tabs,.tabs button,#entries')
    p.click('#close')
    assert not errors,errors
    print('SURFACE Clear dock, gesture strip, last row, tabs, themes, motion preferences and rotation passed')
    p.close()
    browser.close()
print('All preview checks passed.')
