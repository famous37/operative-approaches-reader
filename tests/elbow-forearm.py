from playwright.sync_api import sync_playwright
from pathlib import Path
import json,os
BASE=Path(__file__).resolve().parent;URL=os.getenv('READER_URL','http://127.0.0.1:8793/elbow-forearm/ao/');OUT=BASE/'test-browser.json';results=[]
assert URL.startswith(('http://127.0.0.1:','http://localhost:','https://famous37.github.io/'))
def setup(page,n):
 page.goto(URL+'#p='+str(n),wait_until='domcontentloaded',timeout=60000)
 wait(page,n)
def wait(page,n):
 page.wait_for_function("n=>{const c=document.querySelector('#pageSurface');return c?.dataset.pdfPage===String(n)&&c.width>0&&!c.hidden&&!document.getElementById('viewport').hasAttribute('aria-busy')}", arg=n, timeout=60000)
 page.wait_for_timeout(500)
def size(page):
 return page.locator('#pageSurface').evaluate("c=>({w:c.width,h:c.height,cssW:c.clientWidth,cssH:c.clientHeight,scale:Number(c.dataset.pdfScale),page:Number(c.dataset.pdfPage),dpr:devicePixelRatio})")
def zoom(page,nclick=5):
 # On touch layout zoom controls can live in settings dock. Both actual buttons and keyboard are wired.
 for _ in range(nclick):page.locator('#plus').evaluate('(e)=>e.click()')
 page.wait_for_function("()=>Number(document.querySelector('#pageSurface').dataset.pdfScale)>2",timeout=20000)
 page.wait_for_timeout(850)
def compare(page,p):
 # Independent raw PDF.js chunk render at exact settled viewport scale. Compare actual visible surface pixels in corrected source patch.
 return page.evaluate("""async (p)=>{
 const cfg=await (await fetch('chunks.json')).json();
 const ch=cfg.chunks.find(x=>x.first<=p&&x.last>=p);
 const pdf=await import(new URL('../../_pdfjs/build/pdf.mjs',location.href));
 pdf.GlobalWorkerOptions.workerSrc=new URL('../../_pdfjs/build/pdf.worker.mjs',location.href).href;
 const options={data:new Uint8Array(await(await fetch(ch.url)).arrayBuffer()),password:'',cMapPacked:true,isEvalSupported:false,disableWorkerRendering:true,isOffscreenCanvasSupported:false,isImageDecoderSupported:false,useWorkerFetch:false,enableHWA:false};
 for(const [key,path]of Object.entries(cfg.assets))options[key]=new URL(path,location.href).href;
 const task=pdf.getDocument(options);const doc=await task.promise;const raw=await doc.getPage(p-ch.first+1);const s=document.querySelector('#pageSurface');const sc=Number(s.dataset.pdfScale);const viewport=raw.getViewport({scale:sc});const c=document.createElement('canvas');c.width=Math.ceil(viewport.width);c.height=Math.ceil(viewport.height);const ctx=c.getContext('2d',{alpha:false});
 await raw.render({canvasContext:ctx,canvas:c,viewport,background:'rgb(255,255,255)'}).promise;
 const r=p===183?[359,359,405,374]:[0,0,150,120];
 const x=Math.floor(r[0]*sc),y=Math.floor(r[1]*sc),w=Math.ceil((r[2]-r[0])*sc),h=Math.ceil((r[3]-r[1])*sc);
 let a=s.getContext('2d',{alpha:false}).getImageData(x,y,w,h).data,b=ctx.getImageData(x,y,w,h).data,diff=0,max=0;
 for(let j=0;j<a.length;j++){const d=Math.abs(a[j]-b[j]);if(d)diff++;max=Math.max(max,d)}
 const result={canvas:[s.width,s.height],raw:[c.width,c.height],matched:a.length===b.length&&!diff,componentDifferences:diff,max,patch:[w,h],scale:sc};
 await task.destroy();return result;
 }""",p)
with sync_playwright() as sp:
 opts={'headless':True,'args':['--no-sandbox']}
 if os.getenv('CHROMIUM_EXECUTABLE'):opts['executable_path']=os.environ['CHROMIUM_EXECUTABLE']
 browser=sp.chromium.launch(**opts)
 for label,kwargs in [('desktop',dict(viewport={'width':1440,'height':900},device_scale_factor=2)),('mobile',dict(viewport={'width':390,'height':844},device_scale_factor=3,is_mobile=True,has_touch=True))]:
  context=browser.new_context(**kwargs)
  page=context.new_page();errors=[]
  page.on('pageerror',lambda e:errors.append(str(e)))
  # Visit source restored vector page from exact PDF, then zoom hard and wait for true rerender.
  setup(page,183)
  initial=size(page);zoom(page,6);z=size(page)
  assert z['scale']>initial['scale']*1.15,(label,initial,z)
  comp=compare(page,183);assert comp['matched'],(label,comp)
  page.screenshot(path=str(BASE/f'test-{label}-183.png'))
  setup(page,7)
  page.wait_for_selector('#links a')
  assert page.locator('#links a').count()==10
  target=int(page.locator('#links a').first.get_attribute('href').split('=')[1])
  page.locator('#links a').first.evaluate('(e)=>e.click()');wait(page,target)
  # Search page with exact corrected terminology.
  page.locator('#quickSearch').evaluate('(e)=>e.click()');page.locator('#search').fill('рентґеноґрам');page.locator('#submitSearch').evaluate('(e)=>e.click()')
  page.wait_for_function("()=>document.querySelector('#note').textContent.startsWith('Знайдено сторінок:')",timeout=40000)
  found=page.locator('#note').inner_text();assert int(found.split(':')[1].strip().split()[0])>5,found
  page.locator('#close').evaluate('(e)=>e.click()')
  page.locator('#mark').evaluate('(e)=>e.click()');marked=page.locator('#mark').get_attribute('aria-pressed');assert marked=='true'
  setup(page,554);last=size(page)
  assert last['page']==554
  assert page.locator('#total').inner_text().strip()=='/ 554'
  assert not errors,(label,errors)
  result=dict(device=label,initial=initial,zoomed=z,pdf183comparison=comp,toc_link_target=target,search=found,bookmark_saved=marked,last=last,page_errors=errors)
  print(json.dumps(result,ensure_ascii=False),flush=True);results.append(result)
  context.close()
 browser.close()
OUT.write_text(json.dumps(results,ensure_ascii=False,indent=2))
