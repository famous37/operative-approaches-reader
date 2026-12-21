"""Stage a UI-only update of the existing Pages site. Never fetch a source PDF."""
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import hashlib,json,shutil,subprocess,sys,zipfile
here=Path(__file__).resolve().parent
out=Path(sys.argv[1])
out.mkdir(parents=True,exist_ok=False)
(out/'chunks').mkdir()
host='https://famous37.github.io/operative-approaches-reader/'
def fetch(file,sha,url=None):
    path=out/file
    subprocess.run(['curl','-fsSL','--retry','3','--max-time','100',url or host+file,'-o',str(path)],check=True)
    if hashlib.sha256(path.read_bytes()).hexdigest()!=sha:
        raise ValueError('Unexpected bytes in '+file)
    return path
fetch('manifest.json','7e6b1d42c7e4ad0e7b0a81cf411a0ba34454287ee0ec9c4ebb2cc3aa2099ef9c')
fetch('search.json','415dfaed7d6e222a2df014931e6b2b6ce09576f8da15743ee3bedd7e5e52e0b6')
fetch('chunks.json','591e328e569d317e64e6df8d2a91d2f87e3dcb5bd51a08fb4b7eb35775adc4a1')
chunks=json.loads((out/'chunks.json').read_text())['chunks']
assert [p for c in chunks for p in range(c['first'],c['last']+1)]==list(range(1,490))
hashes={path:sha for sha,path in (line.split() for line in (here/'blocks.sha256').read_text().splitlines())}
assert len(hashes)==len(chunks)==123
def block(c):
    p=fetch(c['url'],hashes[c['url']])
    assert p.stat().st_size==c['bytes']
with ThreadPoolExecutor(6) as pool:
    list(pool.map(block,chunks))
dist=fetch('pdfjs.zip','55138aa33b5f1f6f68809895338b947f395f344eb6381d424b2420d6daa6a844',
           'https://github.com/mozilla/pdf.js/releases/download/v6.5.438/pdfjs-6.5.438-legacy-dist.zip')
with zipfile.ZipFile(dist) as z:
    for name in z.namelist():
        if name.startswith(('build/','web/cmaps/','web/standard_fonts/','web/wasm/','web/iccs/')) or name=='LICENSE':
            z.extract(name,out/'_pdfjs')
dist.unlink()
for name in ('index.html','style.css','reader.js','ui.js','chunk-engine.js'):
    shutil.copy2(here/name,out/name)
(out/'.nojekyll').touch()
assert set(out.rglob('*.pdf'))=={out/k for k in hashes}
print('Verified existing 123 blocks. No source document in deployment.')
