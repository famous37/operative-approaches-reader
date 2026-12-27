"""Build v16 in a separate folder. Keep all older resource URLs and original PDF assets."""
from pathlib import Path
import os, re, html, json, shutil, hashlib, subprocess
from indexer import ROOT,books,site,enc
src=Path(__file__).parent
template=src/'template'
def sha(path):
    with path.open('rb') as f:return hashlib.file_digest(f,'sha256').hexdigest()
def read(f):return (template/f).read_text()
def replace(s,a,b):
    assert a in s,a
    return s.replace(a,b)
def between(s,a,b):
    i=s.index(a)
    return s[i:s.index(b,i+len(a))]
def data(p):return json.loads(p.read_bytes())
def install(slug,N):
    d=ROOT/slug
    out=d/'reader-v16'
    h=(d/'index.html').read_text()
    old=(d/('reader-native.js' if slug else 'reader.js')).read_text()
    if not slug:old+='\n'+(d/'ui.js').read_text()
    key=re.search(r"""\bKEY\s*=\s*['"]([^'"]+)""",old)
    if not key:key=re.search(r"""['"]([-\w.:]*operative[-\w.:]*:)['"]""",old)
    assert key,old[:415]
    key=key[1]
    display=re.search("const key='([^']*display[^']*)'",old)[1]
    pdf=(d/'chunk-engine.js').read_text()
    base=re.search(r"""new URL\(['"]([^'"]*)build/pdf.mjs""",pdf)[1]
    print('INSTALL',slug,N,key,display,base,flush=True)
    for file in ['build/pdf.mjs','build/pdf.worker.mjs']:assert (d/base/file).exists()
    m=data(d/'manifest.json')
    assert len(m['pages'])==len(data(out/'layout.json'))==N
    assert all(1<=t['page']<=N for t in m['toc'])
    title=re.search('<title>(.*?)</title>',h)[1]
    heading=re.search('<h1>(.*?)</h1>',h)
    head=read('index.html')
    head=re.sub('<title>.*?</title>',lambda _:'<title>'+title+'</title>',head)
    head=re.sub('<h1>.*?</h1>',lambda _:heading[0] if heading else '<h1>'+title+'</h1>',head)
    intro=re.search('</h1><p>(.*?)</p>',h)
    if intro:head=head.replace('переклад д-ра Василя Шлемка',intro[1])
    head=replace(head,'max="293"',f'max="{N}"')
    head=re.sub(r'((?:href|src)=")([^"]+)\?v=charnley-preview-16',r'\1reader-v16/\2?v=16',head)
    assert head.count('reader-v16/')==3
    js=read('reader-native.js')
    js=replace(js,'charnley-preview:v1:',key)
    js=replace(js,'charnley-preview-display-v2',display)
    js=replace(js,'length!==293','length!=='+str(N))
    js=replace(js,'point.p<=293','point.p<='+str(N))
    js=replace(js,"'mini/'+p","'reader-v16/mini/'+p")
    js=replace(js,'let wordIndex,selectedHit','let searchWorker,selectedHit')
    js=replace(js,'async function search(){','async function search(){\n searchWorker?.();')
    js=replace(js,between(js,' try{\n   wordIndex??=', 'function saveQuery('),(src/'stream.js').read_text()+'\n')
    js=replace(js,"json('reader-index.json').then(data=>{\n m=data;setupPages();", """Promise.all([json('manifest.json'),json('reader-v16/layout.json')]).then(([data,geometry])=>{
 m=data;
 m.pages.forEach((p,k)=>{
   const [w,h,b,caps]=geometry[k];
   if(Array.isArray(p.links)){
     p.links=p.links.map(l=>({...l,x:l.x/100,y:l.y/100,w:l.w/100,h:l.h/100}));
     p.label=k===0?'Обкладинка':k===1?'Передмова':String(k-1);
   }
   p.width=w;p.height=h;p.caps=caps;
   if(b)p.crop={x:b[0],y:b[1],width:b[2],height:b[3]};
 });
 if(read('chaptersEnabled',null)===null && read('railHidden',null)!==null)save('chaptersEnabled',!read('railHidden',true));
 setupPages();""")
    js=replace(js,'const data=await json(m.linksEndpoint','const data=Array.isArray(m.pages[p-1].links)?m.pages[p-1].links:await json(m.linksEndpoint')
    if slug in ['native','ao']:
        block=between(old,' m=data;', ' show(initial())' if slug=='native' else ' marks=marks.filter(')
        assert 'migrated' in block
        js=replace(js,' marks=marks.filter(',block[len(' m=data;'):]+'\n marks=marks.filter(')
    if slug=='ao':assert 'copyright6040Migrated' in js
    if slug=='native':
        # Preserve the R3 aliases for linked, pre-R3 page numbers.
        initial=between(old,'function initial(){','controls();json(')
        assert len(initial)<2200
        js=replace(js,"controls();Promise.all([json('manifest.json')",initial+"controls();Promise.all([json('manifest.json')")
        js=replace(js,between(js," const q=new URLSearchParams(location.search),h=", "}).catch(e=>{console.error(e);status.textContent")," show(initial());\n")
        js=replace(js,"if(p)show(+p[1])","if(m)show(initial())")
        # The native edition renumbered pages. Only unversioned external links use legacy numbers.
        js=replace(js,"'#p='+k","'#p='+k+'&r=3'")
        js=replace(js,"url.hash='p='+p;","url.hash='p='+p+'&r=3';")
        js=replace(js,"a.href='#p='+l.page;", "a.href='#p='+l.page+'&r=3';")
        js=replace(js,"Number(a.hash.slice(3))","Number(new URLSearchParams(a.hash.slice(1)).get('p'))")
        print('AO init preserved',initial[:650].replace('\n',' '),flush=True)
    assert "function reading(on)" in old and "function reading(on)" in js
    engine=replace(read('chunk-engine.js'),'../../_pdfjs/',base)
    engine=replace(engine,'1ceac049c283761b29aabd5cdc2cf1b64e7f559ec9f8272c85d21283a21a8dfa',m.get('source_sha256',''))
    if slug=='ao':engine=replace(engine,"new Set(['","new Set(['5f8f64cf6c2afd20ebeb8d2fe9615479da1ee059b5428c9e25a9b12caae85695','")
    (out/'reader-native.js').write_text(js)
    (out/'chunk-engine.js').write_text(engine)
    shutil.copy2(src/'lookup.js',out)
    shutil.copy2(template/'style.css',out)
    for file in out.glob('*.js'):subprocess.run(['node','--check',str(file)],check=True)
    (d/'index.html').write_text(head)
    idx=d.parent/'assets-index.json'
    if idx.exists() and d.parent.is_relative_to(ROOT):
        index=data(idx)
        rows={r['path']:r for r in index['files']}
        for file in [d/'index.html',*out.rglob('*')]:
            if not file.is_file():continue
            path=file.relative_to(d.parent).as_posix()
            rows[path]={'path':path,'bytes':file.stat().st_size,'sha256':sha(file)}
        index['files']=list(rows.values())
        idx.write_bytes(enc(index))
    return key
def run():
    baseline={p:sha(p) for p in ROOT.rglob('*') if p.is_file() and 'reader-v16' not in p.parts and p not in [ROOT/b/'index.html' for b in books] and p.name!='assets-index.json'}
    Path('entries.json').write_bytes(enc({(ROOT/b/'index.html').relative_to(ROOT).as_posix():sha(ROOT/b/'index.html') for b in books}))
    keys={b:install(b,n) for b,n in books.items()}
    assert len(set(keys.values()))==len(keys)
    Path('keys.json').write_bytes(enc(keys))
    for p,s in baseline.items():assert sha(p)==s,p
    print('Verified unchanged original assets',len(baseline),site,flush=True)
    size=sum(x.stat().st_size for x in ROOT.rglob('*') if x.is_file())
    print('Site size',size)
    assert size<1024**3
if __name__=='__main__':run()
if __name__=='__main__':
    expected={}
    for slug,N in books.items():
        for file in ['index.html','manifest.json','reader-v16/reader-native.js','reader-v16/layout.json','reader-v16/mini/'+str(N)+'.webp','reader-v16/text-0.bin']:
            p=ROOT/slug/file
            expected[p.relative_to(ROOT).as_posix()]=sha(p)
    Path('expected.json').write_bytes(enc(expected))
