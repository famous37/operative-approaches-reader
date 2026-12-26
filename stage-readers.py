"""Install verified, isolated reader packs, or verify their bytes at a deployed prefix."""
from pathlib import Path,PurePosixPath
from urllib.parse import urlsplit
import hashlib,json,os,sys,stat,zipfile,re
from concurrent.futures import ThreadPoolExecutor
BASE=Path(__file__).resolve().parent
books=json.loads((BASE/'release.json').read_bytes())['books']
H=lambda b:hashlib.sha256(b).hexdigest()
if sys.argv[1]=='live':
    import time,urllib.request
    url=sys.argv[2].rstrip('/')+'/'
    def live(t):
        path,sha,size=t
        for i in range(8):
            try:
                req=urllib.request.Request(url+path+'?review='+sha[:12],headers={'Cache-Control':'no-cache'})
                with urllib.request.urlopen(req,timeout=60) as response: data=response.read()
                assert len(data)==size and H(data)==sha,path
                return
            except Exception:
                if i==7:raise
                time.sleep(min(3*(i+1),10))
    inventory=[(slug+'/'+a['path'],a['sha256'],a['bytes']) for slug,book in books.items() for a in book['files']]
    with ThreadPoolExecutor(max_workers=6) as pool:list(pool.map(live,inventory))
    print('Live bytes verified for',len(inventory),'reader files across all new editions.')
    raise SystemExit
assert sys.argv[1]=='local'
dist=Path(sys.argv[2]);assert (dist/'_pdfjs/build/pdf.mjs').is_file()
for slug,b in books.items():
    assert re.fullmatch(r'[a-z]+(?:-[a-z]+)*',slug)
    # A new edition may not overwrite any existing file or subtree.
    p=dist/slug
    assert not p.exists() and not p.is_symlink(),p
    parts=sorted((BASE/'packs'/slug).glob('part-*.bin'))
    assert len(parts)==b['parts'] and [f.name for f in parts]==[f'part-{n:04d}.bin' for n in range(len(parts))]
    # Keep verified assembled package outside of the Pages artifact.
    from tempfile import TemporaryFile
    with TemporaryFile() as tmp:
        digest=hashlib.sha256()
        for f in parts:
            d=f.read_bytes();tmp.write(d);digest.update(d)
        assert tmp.tell()==b['bytes'] and digest.hexdigest()==b['pack_sha256']
        tmp.seek(0)
        with zipfile.ZipFile(tmp) as z:
            files={f"{slug}/"+a['path']:a for a in b['files']}
            assert len(z.namelist())==len(files) and set(z.namelist())==set(files)
            for item in z.infolist():
                name=item.filename;q=PurePosixPath(name)
                assert not q.is_absolute() and q.parts[0]==slug and '..' not in q.parts and '\\' not in name and ':' not in name
                assert not item.is_dir() and not stat.S_ISLNK(item.external_attr>>16)
                if name.lower().endswith('.pdf'):
                    assert re.fullmatch(re.escape(slug)+r'/chunks/\d{5}\.pdf',name),name
                data=z.read(item);a=files[name]
                assert len(data)==a['bytes'] and H(data)==a['sha256']
                dst=dist/q;dst.parent.mkdir(parents=True,exist_ok=True)
                with dst.open('xb') as f:f.write(data)
    j=lambda f:json.loads((p/f).read_bytes())
    m=j('ao/manifest.json');c=j('ao/chunks.json');n=b['pages']
    assert m['source_sha256']==b['source_sha256']
    assert len(m['pages'])==c['pages']==n and len(m['toc'])==b['bookmarks']
    assert all(1<=g['page']<=n for g in m['toc'])
    assert [i for ch in c['chunks'] for i in range(ch['first'],ch['last']+1)]==list(range(1,n+1))
    native=[a for a in b['files'] if a['path'].endswith('.pdf')]
    assert len(native)==len(c['chunks'])==len(m['searchChunks'])==b['chunks'] and len(native)>1
    for ch,text in zip(c['chunks'],m['searchChunks']):
        assert ch['last']-ch['first']+1<=32 and ch['url']==f"../chunks/{ch['first']:05}.pdf" and (p/ch['url'][3:]).stat().st_size==ch['bytes']
        assert text['start']==ch['first'] and text['src']==f"../text/{ch['first']:05}.json"
        assert len(j(text['src'][3:])['texts'])==ch['last']-ch['first']+1
    internal=external=0
    for i,page in enumerate(m['pages'],1):
        assert page['height']>0 and page['width']>0
        if not page['links']: continue
        links=j(f'ao/links/{i:05}.json')
        assert len(links)==page['links']
        for link in links:
            if 'page' in link:
                assert 1<=link['page']<=n;internal+=1
            else:
                assert urlsplit(link['url']).scheme in ('https','http','mailto');external+=1
    assert (internal,external)==(b['internal'],b['external'])
    print(slug,n,'pages;',len(native),'native chunks;',internal,'internal links;',external,'external links;',len(b['files']),'verified files.')
