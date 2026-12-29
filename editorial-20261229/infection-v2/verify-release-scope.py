#!/usr/bin/env python3
"""Fail-closed isolated Infection release verification. Local draft, no deploy invoked."""
import argparse,json,hashlib,pathlib,os,urllib.request,urllib.parse,concurrent.futures,time
P=pathlib.Path
SOURCE='5efd354266351de313b3f8afacff90d0da150733c633a226c6a4bd9c6a3149d1';REV=SOURCE[:12]
PRE_SOURCE='a176b629fd53f069971027330bc0ea49f77b4cbd2ef450f532e1fe731fbc050b'
OLD_BOOK='b5febf1080e956e6cc7c995925ec9830d638bd5d4bdfd318e18cc06a69047ba2'
APPROVED='6064027c74d8b9dfb79af658bf8c247f6e3a964ac0a1ef5af829bac9b3271a86'
SITE='https://famous37.github.io/operative-approaches-reader/'
def sha(p):
 with p.open('rb')as f:return {'bytes':p.stat().st_size,'sha256':hashlib.file_digest(f,'sha256').hexdigest()}
def enc(x):return json.dumps(x,ensure_ascii=False,sort_keys=True,separators=(',',':')).encode()
def canon(x):return hashlib.sha256(enc(x)).hexdigest()
def dump(p,x):p.parent.mkdir(parents=True,exist_ok=True);p.write_bytes(enc(x))
def load(p):return json.loads(p.read_bytes())
def total(x):return sum(v['bytes']for v in x.values())
def safe(s):
 p=pathlib.PurePosixPath(s);assert not p.is_absolute() and p.as_posix()==s and all(x not in ('.','..')for x in p.parts),s;return s
def inventory(root):
 result={}
 for dirpath,dirs,files in os.walk(root,followlinks=False):
  b=P(dirpath)
  assert all(not (b/d).is_symlink()for d in dirs)
  for f in files:
   p=b/f;assert p.is_file()and not p.is_symlink()
   result[safe(p.relative_to(root).as_posix())]=sha(p)
 return result
def split(z):return ({k:v for k,v in z.items()if k.startswith('infection/')},{k:v for k,v in z.items()if not k.startswith('infection/')})
def equal(a,b):
 err=[k for k in sorted(set(a)|set(b))if a.get(k)!=b.get(k)];assert not err,err[:100]
def anchors(outside):
 paths={k for k in outside if k.endswith('/ao/manifest.json')or k=='ao/manifest.json'}
 for m in list(paths):
  prefix=m[:-len('ao/manifest.json')]
  paths.update(x for x in (prefix+'index.html',prefix+'ao/index.html',prefix+'ao/chunks.json',prefix+'assets-index.json',prefix+'ready.json',prefix+'ao/reader-native.js',prefix+'ao/chunk-engine.js',prefix+'ao/style.css',prefix+'ao/reader-v16/reader-native.js',prefix+'ao/reader-v16/chunk-engine.js',prefix+'ao/reader-v16/style.css',prefix+'ao/reader-v16/lookup.js',prefix+'ao/reader-v16/layout.json')if x in outside)
 paths.update(k for k in ('index.html','ready.json','robots.txt','_pdfjs/build/pdf.mjs','_pdfjs/build/pdf.worker.mjs')if k in outside)
 return {k:outside[k]for k in sorted(paths)}
def live(mapping):
 nonce=str(time.time_ns())
 def one(kv):
  rel,want=kv;u=SITE+urllib.parse.quote(safe(rel),safe='/')+'?infection_check='+nonce;error=None
  for i in range(7):
   try:
    req=urllib.request.Request(u,headers={'Cache-Control':'no-cache','Accept-Encoding':'identity'})
    with urllib.request.urlopen(req,timeout=60)as r:
     assert r.geturl().startswith(SITE);digest=hashlib.sha256();n=0
     for b in iter(lambda:r.read(1024*1024),b''):digest.update(b);n+=len(b)
    got={'sha256':digest.hexdigest(),'bytes':n}
    if got==want:return rel,None
    error=str((got,want))
   except Exception as ex:error=repr(ex)
   time.sleep(min(25,2*(i+1)))
  return rel,error
 with concurrent.futures.ThreadPoolExecutor(max_workers=8)as e:bad={k:v for k,v in e.map(one,mapping.items())if v}
 assert not bad,bad
 print('PASS live exact bytes',len(mapping),flush=True)
def main():
 ap=argparse.ArgumentParser();ap.add_argument('stage',choices=['pre','post-build','post-live']);ap.add_argument('--dist',type=P,default=P('dist'));ap.add_argument('--audit',type=P,default=P('audit'));ap.add_argument('--prior-proof',type=P);ap.add_argument('--new-map',type=P);ap.add_argument('--new-map-sha');ap.add_argument('--new-size',type=int);ap.add_argument('--check-live',action='store_true');a=ap.parse_args()
 if a.stage=='pre':
  full=inventory(a.dist);book,outside=split(full);assert total(full)==748988280 and len(book)==816 and total(book)==61323593 and total(outside)==687664687 and canon({k.removeprefix('infection/'):v for k,v in book.items()})==OLD_BOOK
  m=load(a.dist/'infection/ao/manifest.json');i=load(a.dist/'infection/assets-index.json')
  assert m['source_sha256']==i['source_sha256']==PRE_SOURCE and len(m['pages'])==i['pages']==500
  dump(a.audit/'full-before.json',full);dump(a.audit/'outside-before.json',outside);dump(a.audit/'prior-book.json',book);samples=anchors(outside);dump(a.audit/'sibling-live-baseline.json',samples)
  if a.check_live:live({**samples,**{k:v for k,v in book.items()if k.endswith(('/ao/manifest.json','/ao/chunks.json','/assets-index.json'))}})
  print('PASS exact full prior site',len(full),total(full),flush=True)
 elif a.stage=='post-build':
  full=inventory(a.dist);book,outside=split(full);baseline=load(a.audit/'outside-before.json');equal(outside,baseline);assert total(outside)==687664687
  want=load(a.new_map);assert canon(want)==a.new_map_sha and total(want)==a.new_size;equal(book,want)
  r=a.dist/'infection';m=load(r/'ao/manifest.json');c=load(r/'ao/chunks.json');i=load(r/'assets-index.json');ready=load(r/'ready.json')
  assert m['source_sha256']==c['source_sha256']==i['source_sha256']==ready['source_sha256']==SOURCE
  assert len(m['pages'])==c['pages']==i['pages']==ready['pages']==501 and len(m['toc'])==i['bookmarks']==ready['bookmarks']==60
  assert sum(x['links']for x in m['pages'])==i['links']==ready['links']==5262 and i['internal_links']==ready['internal_links']==5245 and i['external_links']==ready['external_links']==17
  assert m['approved_private_sha256']==c['approved_private_sha256']==i['approved_private_sha256']==ready['approved_private_sha256']==APPROVED
  assert len(c['chunks'])==16 and [n for x in c['chunks']for n in range(x['first'],x['last']+1)]==list(range(1,502))
  for q in c['chunks']:
   url=urllib.parse.urlsplit(q['url']);assert urllib.parse.parse_qs(url.query).get('rev')==[REV]
   expected=book['infection/chunks/'+str(q['first']).zfill(5)+'.pdf'];assert expected=={'bytes':q['bytes'],'sha256':q['sha256']}
  assert total(full)<998_000_000
  dump(a.audit/'infection-live-expected.json',book);dump(a.audit/'outside-after.json',outside);dump(a.audit/'size-after.json',{'files':len(full),'total':total(full),'book':total(book),'outside':total(outside),'outside_files':len(outside),'outside_sha256':canon(outside),'full_sha256':canon(full),'book_sha256':canon(book)})
  print('PASS isolated exact replacement',len(book),total(book),'outside',len(outside),total(full),flush=True)
 else:
  want=load(a.audit/'infection-live-expected.json');samples=load(a.audit/'sibling-live-baseline.json');report=load(a.audit/'size-after.json');assert canon(want)==report['book_sha256']and report['total']<998_000_000;equal(load(a.audit/'outside-before.json'),load(a.audit/'outside-after.json'));assert canon(load(a.audit/'outside-after.json'))==report['outside_sha256']
  assert not set(want)&set(samples);live({**want,**samples})
if __name__=='__main__':main()
