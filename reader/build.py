"""Build the 489-page Ukrainian surgical approaches reader without rasterizing the PDF."""
import hashlib,json,secrets,shutil,sys,zipfile
from pathlib import Path
import pymupdf as fitz
pdf,dist,out=map(Path,sys.argv[1:4])
here=Path(__file__).resolve().parent
with pdf.open("rb") as f:
    assert hashlib.file_digest(f,"sha256").hexdigest()=="b6ee30228773c1299bca5af49cec87f5ed8ec8a74110e6efac63e7f5b1bf5181"
source=fitz.open(pdf)
assert len(source)==489
toc=[{"level":l,"title":t,"page":p} for l,t,p in source.get_toc() if 1<=p<=len(source)]
assert len(toc)==157
out.mkdir(parents=True,exist_ok=True)
for name in ("index.html","style.css","reader.js","ui.js","chunk-engine.js"):
    shutil.copy2(here/name,out/name)
pages=[];texts=[]
for p in source:
    rect=p.rect; links=[]
    for link in p.get_links():
        r=link["from"] & rect
        if r.is_empty:continue
        item={"x":100*r.x0/rect.width,"y":100*r.y0/rect.height,"w":100*r.width/rect.width,"h":100*r.height/rect.height}
        if link["kind"]==fitz.LINK_GOTO and 0<=link.get("page",-1)<len(source):item["page"]=link["page"]+1
        elif link["kind"]==fitz.LINK_URI and link.get("uri","").startswith(("https://","http://")):item["url"]=link["uri"]
        else:continue
        links.append(item)
    pages.append({"width":round(rect.width*3),"height":round(rect.height*3),"links":links})
    texts.append(p.get_text())
assert sum(bool(t.strip()) for t in texts)>450
(out/"manifest.json").write_text(json.dumps({"pages":pages,"toc":toc},ensure_ascii=False),encoding="utf-8")
(out/"search.json").write_text(json.dumps(texts,ensure_ascii=False),encoding="utf-8")
lib=out/"_pdfjs"
with zipfile.ZipFile(dist) as z:z.extractall(lib)
assert (lib/"build/pdf.mjs").is_file() and (lib/"build/pdf.worker.mjs").is_file()
for p in (lib/"web").glob("viewer.*"):
    if p.is_file():p.unlink()
assets={}
for name,key in [("cmaps","cMapUrl"),("standard_fonts","standardFontDataUrl"),("wasm","wasmUrl"),("iccs","iccUrl")]:
    match=next((p for p in lib.rglob(name) if p.is_dir()),None)
    if match:assets[key]=str(match.relative_to(out))+"/"
chunkdir=out/"chunks";chunkdir.mkdir(exist_ok=True)
# Split large illustrated blocks recursively. A single page can exceed the
# target size, but no additional pages are bundled with it in that case.
for target in (8_000_000,12_000_000,20_000_000):
    for p in chunkdir.glob("*.pdf"):p.unlink()
    chunks=[]
    def emit(start,end):
        dest=chunkdir/f"{start+1:04d}.pdf"
        sub=fitz.open();sub.insert_pdf(source,from_page=start,to_page=end-1,links=False,annots=False)
        samples={p:source[p].get_pixmap(matrix=fitz.Matrix(.75,.75),annots=False).samples for p in (0,48,49,244,488) if start<=p<end}
        sub.save(dest,garbage=4,deflate=True,clean=True,encryption=fitz.PDF_ENCRYPT_AES_256,owner_pw=secrets.token_hex(16),user_pw="",permissions=fitz.PDF_PERM_ACCESSIBILITY);sub.close()
        if dest.stat().st_size>target and end-start>1:
            dest.unlink()
            mid=(start+end)//2
            emit(start,mid);emit(mid,end);return
        with fitz.open(dest) as verify:
            assert len(verify)==end-start and not verify.needs_pass
            forbidden=fitz.PDF_PERM_PRINT|fitz.PDF_PERM_PRINT_HQ|fitz.PDF_PERM_COPY|fitz.PDF_PERM_MODIFY|fitz.PDF_PERM_ANNOTATE|fitz.PDF_PERM_FORM|fitz.PDF_PERM_ASSEMBLE
            assert not verify.permissions & forbidden
            for p,sample in samples.items():
                assert verify[p-start].get_pixmap(matrix=fitz.Matrix(.75,.75),annots=False).samples==sample, f"Visual regression on page {p+1}"
            for j in range(end-start):
                assert verify[j].rect==source[start+j].rect
                assert verify[j].get_text()==texts[start+j]
        chunks.append({"first":start+1,"last":end,"url":str(dest.relative_to(out)),"bytes":dest.stat().st_size})
    for start in range(0,len(source),4):
        emit(start,min(start+4,len(source)))
        if start%80==0:print("Verified through page",min(start+4,len(source)),flush=True)
    size=sum(p.stat().st_size for p in out.rglob("*") if p.is_file())
    print('Total site bytes:',size,'target block bytes:',target,flush=True)
    if size<950_000_000:break
else:raise RuntimeError("Pages hosting budget exceeded")
assert [p for c in chunks for p in range(c["first"],c["last"]+1)]==list(range(1,490))
(out/"chunks.json").write_text(json.dumps({"pages":len(source),"chunks":chunks,"assets":assets}),encoding="utf-8")
(out/".nojekyll").touch()
print("Verified",len(source),"pages,",len(toc),"outline items,",len(chunks),"blocks, max block",max(c["bytes"] for c in chunks),"bytes",flush=True)
