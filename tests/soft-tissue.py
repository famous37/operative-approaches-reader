#!/usr/bin/env python3
"""Reader regression for CI staging and live deploy. Usage: python test-reader.py ROOT_URL [--output ui-results.json]. No private source PDF/local files."""
import sys,json,os,argparse,urllib.parse
from pathlib import Path
from playwright.sync_api import sync_playwright
HASH='1d108cf44e6f4059d407dc05f6beb9a41f783b39c45987299b5c66d91a6ac464'
parser=argparse.ArgumentParser()
parser.add_argument('rootURL');parser.add_argument('--output',default='soft-tissue-ui-results.json');args=parser.parse_args()
def url_for(url):
 u=urllib.parse.urlsplit(url);p=u.path.rstrip('/')
 if p.endswith('/soft-tissue/ao'):path=p+'/'
 elif p.endswith('/soft-tissue'):path=p+'/ao/'
 else:path=p+'/soft-tissue/ao/'
 return urllib.parse.urlunsplit((u.scheme,u.netloc,path,'',''))
URL=url_for(args.rootURL)
compare_js="""async n=>{
 const url=new URL('.',location.href), index=await (await fetch(new URL('chunks.json',url),{cache:'no-cache'})).json();
 if(index.source_sha256!=='1d108cf44e6f4059d407dc05f6beb9a41f783b39c45987299b5c66d91a6ac464')throw Error('Wrong source');
 const c=index.chunks.find(x=>n>=x.first&&n<=x.last);
 if(!c)throw Error('Missing chunk');
 const root=new URL('../../_pdfjs/',url),api=await import(new URL('build/pdf.mjs',root).href);
 api.GlobalWorkerOptions.workerSrc=new URL('build/pdf.worker.mjs',root).href;
 const href=new URL(c.url,url).href, hash=async d=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',d)),x=>x.toString(16).padStart(2,'0')).join('');
 let entry=window.__qaChunk;
 if(entry?.href!==href){
  if(entry)await entry.task.destroy();
  const bytes=new Uint8Array(await (await fetch(href,{cache:'no-cache'})).arrayBuffer());
  if(bytes.length!==c.bytes||await hash(bytes)!==c.sha256)throw Error('Wrong published block '+href);
  const options={data:bytes,password:'',cMapPacked:true,isEvalSupported:false,disableWorkerRendering:true,isOffscreenCanvasSupported:false,isImageDecoderSupported:false,useWorkerFetch:false,enableHWA:false};
  for(const [k,v] of Object.entries(index.assets||{}))options[k]=new URL(v,url).href;
  const task=api.getDocument(options),doc=await task.promise;
  if(doc.numPages!==c.last-c.first+1)throw Error('Incorrect block page count');
  entry=window.__qaChunk={href,doc,task};
 }
 const page=await entry.doc.getPage(n-c.first+1), surf=document.getElementById('pageSurface'),scale=Number(surf.dataset.pdfScale);
 let nativeCover=null;
 if(n===1){const o=await page.getOperatorList();const found=o.fnArray.some((fn,i)=>fn===api.OPS.paintImageXObject&&o.argsArray[i]?.[1]===2383&&o.argsArray[i]?.[2]===2175);
  if(!found)throw Error('Original 2383x2175 photograph not found in native PDF page operator list');
  if(surf.width<2383)throw Error('Original photograph not rendered at native width on maximum zoom: '+surf.width);
  nativeCover={width:2383,height:2175,source_dct_sha256:'3a7b0f5a8451c25254c99887cc25c713636886649dc013c391a6cfb50933b645',max_zoom:true};
 }
 if(surf.dataset.pdfPage!==String(n)||scale<3)throw Error('Reader not settled at native >=3x zoom: '+n+'/'+scale);
 const vp=page.getViewport({scale}),tmp=document.createElement('canvas');
 tmp.width=Math.ceil(vp.width);tmp.height=Math.ceil(vp.height);
 if(tmp.width!==surf.width||tmp.height!==surf.height)throw Error('Wrong rendered dimensions');
 const ctx=tmp.getContext('2d',{alpha:false});await page.render({canvasContext:ctx,canvas:tmp,viewport:vp,background:'rgb(255,255,255)'}).promise;
 const a=surf.getContext('2d',{alpha:false}).getImageData(0,0,surf.width,surf.height).data,b=ctx.getImageData(0,0,tmp.width,tmp.height).data;
 let changed=0,max=0,above12=0;for(let q=0;q<a.length;q+=4){const d=Math.max(Math.abs(a[q]-b[q]),Math.abs(a[q+1]-b[q+1]),Math.abs(a[q+2]-b[q+2]));if(d)changed++;if(d>12)above12++;max=Math.max(max,d)}
 const out={page:n,scale,width:surf.width,height:surf.height,dpr:devicePixelRatio,css_width:surf.clientWidth,reader_sha256:await hash(a),block_sha256:await hash(b),changed_pixels:changed,changed_above_12:above12,max_difference:max,source_chunk:c.url,native_cover:nativeCover};
 tmp.width=0;tmp.height=0;return out;
}"""
manifest_js=r"""async()=>{
 const root=new URL('.',location.href),m=await (await fetch(new URL('manifest.json',root),{cache:'no-cache'})).json(),c=await (await fetch(new URL('chunks.json',root),{cache:'no-cache'})).json();
 let internal=0,external=0;
 if(m.source_sha256!==c.source_sha256||m.pages.length!==337||m.toc.length!==344||c.chunks.length!==11)throw Error('manifest mismatch');
 for(let i=0;i<m.pages.length;i++)if(m.pages[i].links){
  const rows=await(await fetch(new URL(m.linksEndpoint+String(i+1).padStart(5,'0')+'.json',root))).json();
  if(rows.length!==m.pages[i].links)throw Error('link count');
  for(const row of rows){
   if(row.page){if(!Number.isInteger(row.page)||row.page<1||row.page>337)throw Error('bad destination');internal++}
   else if(row.url&&/^https:\/\//.test(row.url))external++;
   else throw Error('bad external link')
   if(row.x<-.001||row.y<-.001||row.x+row.w>1.001||row.y+row.h>1.001||row.w<0||row.h<0)throw Error('bad link rectangle');
  }
 }
 if(internal!==599||external!==3)throw Error('link totals');
 return {source_sha256:m.source_sha256,internal,external,pages:m.pages.length,toc:m.toc.length,chunks:c.chunks.length}
}"""
def wait_page(p,n):
 p.wait_for_function("n=>document.getElementById('pageSurface')?.dataset.pdfPage===String(n)&&!document.getElementById('viewport').hasAttribute('aria-busy')&&!document.getElementById('paper').hidden&&!document.getElementById('pageSurface').hidden&&document.getElementById('status').hidden",arg=n,timeout=120000)
 p.wait_for_timeout(250)
def bars(p):
 if p.locator('body').evaluate("e=>e.classList.contains('quiet')||e.classList.contains('reading')"):p.keyboard.press('Escape');p.wait_for_timeout(200)
def act(p,s,mobile):
 x=p.locator(s)
 if mobile:x.tap(timeout=30000)
 else:x.click(timeout=30000)
def zoom3(p,mobile):
 bars(p)
 settings=not p.locator('#plus').is_visible()
 if settings:act(p,'#viewSettingsOpen',mobile)
 for i in range(8):
  old=float(p.locator('#pageSurface').get_attribute('data-pdf-scale'))
  if old>=3.0:break
  act(p,'#plus',mobile)
  p.wait_for_function("old=>Number(document.getElementById('pageSurface').dataset.pdfScale)>old+0.01",arg=old,timeout=60000)
 else:raise AssertionError('did not reach 3x zoom')
 if settings:act(p,'#viewSettingsClose',mobile)
 p.wait_for_timeout(450)
 assert float(p.locator('#pageSurface').get_attribute('data-pdf-scale'))>=3
def max_zoom(p,mobile):
 bars(p)
 settings=not p.locator('#plus').is_visible()
 if settings:act(p,'#viewSettingsOpen',mobile)
 for i in range(15):
  level=int(p.locator('#zoomValue').text_content().replace('%',''))
  if level>=500:break
  act(p,'#plus',mobile);p.wait_for_timeout(330)
 else:raise AssertionError('could not reach maximum zoom')
 if settings:act(p,'#viewSettingsClose',mobile)
 p.wait_for_timeout(1200)
 assert int(p.locator('#zoomValue').text_content().replace('%',''))>=500
 assert p.locator('#pageSurface').evaluate('c=>c.width')>=2383
def goto_page(p,n):
 bars(p);inp=p.locator('#page');inp.fill(str(n));inp.press('Enter');wait_page(p,n)
def fit(p,mobile):
 bars(p);settings=not p.locator('#fit').is_visible()
 if settings:act(p,'#viewSettingsOpen',mobile)
 act(p,'#fit',mobile)
 if settings:act(p,'#viewSettingsClose',mobile)
 p.wait_for_timeout(600)
def compare(p,n,mobile):
 zoom3(p,mobile);r=p.evaluate(compare_js,n)
 if r['changed_pixels'] or r['reader_sha256']!=r['block_sha256']:raise AssertionError(r)
 return r
def swipe(p,ctx):
 box=p.locator('#viewport').bounding_box();assert box
 y=box['y']+box['height']*.42
 x1=box['x']+box['width']*.80;x2=box['x']+box['width']*.20
 c=ctx.new_cdp_session(p)
 c.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':x1,'y':y,'id':0}]})
 for j in range(1,7):
  xx=x1+(x2-x1)*j/6;c.send('Input.dispatchTouchEvent',{'type':'touchMove','touchPoints':[{'x':xx,'y':y,'id':0}]});p.wait_for_timeout(18)
 c.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
 c.detach()
def main():
 result={'url':URL,'source_sha256':HASH,'devices':[]}
 with sync_playwright() as pw:
  options={'headless':True,'args':['--disable-dev-shm-usage']}
  if os.environ.get('CHROMIUM_EXECUTABLE'):options['executable_path']=os.environ['CHROMIUM_EXECUTABLE']
  browser=pw.chromium.launch(**options)
  for name,mob,vp,dpr in [('desktop',False,{'width':1365,'height':900},2),('mobile',True,{'width':390,'height':844},3)]:
   ctx=browser.new_context(viewport=vp,device_scale_factor=dpr,has_touch=mob,is_mobile=mob,color_scheme='light',reduced_motion='reduce')
   page=ctx.new_page();page.set_default_timeout(60000);errs=[];fail=[];page.on('pageerror',lambda e:errs.append(str(e)));page.on('requestfailed',lambda r:fail.append([r.url,r.failure]))
   page.goto(URL+'?page=218',wait_until='domcontentloaded');wait_page(page,218)
   if name=='desktop':result['manifest']=page.evaluate(manifest_js)
   goto_page(page,1);max_zoom(page,mob);cover=page.evaluate(compare_js,1)
   assert cover['changed_pixels']==0 and cover['reader_sha256']==cover['block_sha256'] and cover['native_cover']['width']==2383
   checks=[cover]
   goto_page(page,218);checks.append(compare(page,218,mob))
   link=page.locator('#links a[href="#p=337"]');assert link.count()==1
   link.scroll_into_view_if_needed();(link.tap() if mob else link.click())
   wait_page(page,337);checks.append(compare(page,337,mob))
   ext=page.locator('#links a[href^="https://labeling.pfizer.com/"]');assert ext.count()==2
   for a in ext.all():assert a.get_attribute('target')=='_blank' and 'noopener' in a.get_attribute('rel')
   goto_page(page,224);checks.append(compare(page,224,mob))
   borders=page.evaluate("()=>({viewport_width:innerWidth,document_width:document.documentElement.scrollWidth,viewport_height:innerHeight,document_height:document.documentElement.scrollHeight})")
   assert borders['document_width']<=borders['viewport_width']+1 and borders['document_height']<=borders['viewport_height']+1
   bars(page);act(page,'#toc',mob);act(page,'#tabToc',mob);page.locator('#search').fill('Примітка до фармакотерапії')
   toc=page.locator('#entries .toc-go');assert toc.count()==1
   (toc.first.tap() if mob else toc.first.click());wait_page(page,337)
   bars(page);act(page,'#toc',mob);act(page,'#tabSearch',mob);page.locator('#search').fill('сультаміцилін');act(page,'#submitSearch',mob)
   page.wait_for_function("document.getElementById('note').textContent.includes('Знайдено сторінок')",timeout=90000)
   entries=page.locator('#entries .entry-row');assert entries.count()>=2
   search_count=entries.count()
   act(page,'#close',mob);goto_page(page,224);bars(page);mark=page.locator('#mark')
   if mark.get_attribute('aria-pressed')!='true':act(page,'#mark',mob)
   page.reload(wait_until='domcontentloaded');wait_page(page,224);bars(page);assert mark.get_attribute('aria-pressed')=='true'
   if mob:
    fit(page,True)
    # Genuine CDP one-finger swipe (not JS calls to the reader's page function).
    swipe(page,ctx);wait_page(page,225)
   assert not errs,errs
   # Cache/network cancellations during navigation are expected; other request failures are not.
   fatal=[a for a in fail if not a[1] or 'ERR_ABORTED' not in a[1]]
   assert not fatal,fatal
   result['devices'].append({'device':name,'exact_browser_pixels_at_3x':checks,'external_links':2,'internal_jump':True,'toc_jump':True,'text_search_results':search_count,'saved_bookmark':True,'one_finger_swipe':mob,'document_bounds':borders,'page_errors':errs,'request_failures':fail})
   print(name,'PASS',flush=True);ctx.close()
  browser.close()
 Path(args.output).write_text(json.dumps(result,ensure_ascii=False,indent=2));print(json.dumps(result,ensure_ascii=False))
if __name__=='__main__':main()
