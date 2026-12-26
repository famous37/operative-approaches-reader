"""Measure the margins and search hits without editing the source blocks."""
import pymupdf as fitz
import json, pathlib, re, statistics, collections
from PIL import Image
base=pathlib.Path('dist/charnley')
m=json.loads((base/'ao/manifest.json').read_text())
print('manifest',m['linksEndpoint'],m['searchChunks'][0],(base/'ao/chunks.json').read_text()[:300])
words=[]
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
            row=[]
            for x,y,r,b,t,*_ in p.get_text('words'):
                coords=[round(v) for v in (x,y,r,b)]
                if row and row[-1][0].endswith(('-', '\u00ad','‐')) and row[-1][1]>x and t[0].islower():
                    row[-1][0]=row[-1][0][:-1]+t
                    row[-1].extend(coords)
                else:row.append([t]+coords)
            words.append(row)
            lines=[]
            for b in p.get_text('dict',flags=fitz.TEXTFLAGS_DICT & ~fitz.TEXT_PRESERVE_IMAGES)['blocks']:
                for l in b.get('lines',[]):
                    s=''.join(z['text'] for z in l['spans']).strip()
                    if s:lines.append((s,[round(v,1) for v in l['bbox']]))
            caps=[(t[:32],b) for t,b in lines if re.search(r'^(?:Рис|Мал|Fig|Табл(?:иця)?|Table)\.?\s*\d+',t,re.I)]
            pages.append(dict(box=[round(v,2) for v in box],caps=caps))
assert len(pages)==293 and len(words)==293
print('margins',sum(d['box'][0]>1 for d in pages))
pathlib.Path('words.json').write_text(json.dumps(words,ensure_ascii=False,separators=(',',':')))
pathlib.Path('layout.json').write_text(json.dumps(pages,ensure_ascii=False,separators=(',',':')))


