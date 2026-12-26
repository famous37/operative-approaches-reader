"""Measure the margins and illustrations without editing the source blocks."""
import pymupdf as fitz
import json, pathlib, re, statistics, collections
from PIL import Image
base=pathlib.Path('dist/charnley')
m=json.loads((base/'ao/manifest.json').read_text())
print('manifest',m['linksEndpoint'],m['searchChunks'][0],(base/'ao/chunks.json').read_text()[:300])
pages=[]; total=0; skipped=[]; counts=[]
for pdf in sorted((base/'chunks').glob('*.pdf')):
    with fitz.open(pdf) as doc:
        for p in doc:
            i=len(pages)+1
            w,h=p.rect.width,p.rect.height
            assert abs(w-m['pages'][i-1]['width'])<.1 and abs(h-m['pages'][i-1]['height'])<.1
            pix=p.get_pixmap(matrix=fitz.Matrix(2,2),colorspace=fitz.csGRAY,alpha=False)
            im=Image.frombytes('L',(pix.width,pix.height),pix.samples)
            bbox=im.point(lambda x:255 if x<248 else 0).getbbox()
            box=[0,0,w,h]
            if bbox and i>1:
                x,y,r,b=[v/2 for v in bbox]
                if r-x>w*.4 and b-y>h*.24:
                    box=[max(0,min(x-9,w*.18)),max(0,min(y-9,h*.16)),min(w,max(r+9,w*.82)),min(h,max(b+9,h*.84))]
            figs=[]
            for item in p.get_image_info():
                a=fitz.Rect(item['bbox']) & p.rect
                if a.is_empty or a.width<18 or a.height<18 or a.get_area()>w*h*.93 or i<=2:continue
                if any(a in fitz.Rect(other) for other in figs):continue
                figs.append([round(c,2) for c in a])
            figs.sort(key=lambda a:(round(a[1]/8),a[0]))
            lines=[]
            for b in p.get_text('dict',flags=fitz.TEXTFLAGS_DICT & ~fitz.TEXT_PRESERVE_IMAGES)['blocks']:
                for l in b.get('lines',[]):
                    s=''.join(z['text'] for z in l['spans']).strip()
                    if s:lines.append((s,[round(v,1) for v in l['bbox']]))
            caps=[(t[:32],b) for t,b in lines if re.search(r'^(?:Рис|Мал|Fig)\.?\s*\d+',t,re.I)]
            if caps and not figs:skipped.append(i)
            total+=len(figs);counts.append(len(figs))
            pages.append(dict(box=[round(v,2) for v in box],figs=figs,caps=caps))
            if i in [1,17,33,87,189,208,236,290]:print('SAMPLE',i,box,figs[:6],caps[:4],len(lines))
assert len(pages)==293
print('TOTAL',total,collections.Counter(counts),'captions',sum(len(r['caps']) for r in pages),'missing',skipped[:24])
print('margins',sum(d['box'][0]>1 for d in pages))
pathlib.Path('layout.json').write_text(json.dumps(pages,ensure_ascii=False,separators=(',',':')))

