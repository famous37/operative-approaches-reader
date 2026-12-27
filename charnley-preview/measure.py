"""Index search hits without editing the source blocks."""
import pymupdf as fitz
from PIL import Image
import json, pathlib, re
base=pathlib.Path('dist/charnley')
m=json.loads((base/'ao/manifest.json').read_text())
print('manifest',m['linksEndpoint'],m['searchChunks'][0],(base/'ao/chunks.json').read_text()[:300])
words=[]
pages=[]
thumbs=pathlib.Path('mini')
thumbs.mkdir(exist_ok=True)
for pdf in sorted((base/'chunks').glob('*.pdf')):
    with fitz.open(pdf) as doc:
        for p in doc:
            i=len(pages)+1
            w,h=p.rect.width,p.rect.height
            assert abs(w-m['pages'][i-1]['width'])<.1 and abs(h-m['pages'][i-1]['height'])<.1
            # Optional display box only. The PDF and its page dimensions stay intact.
            # A tiny unfiltered overview, rendered from the same full page and never used as the reading surface.
            thumb=p.get_pixmap(matrix=fitz.Matrix(152/w,152/w),colorspace=fitz.csRGB,alpha=False)
            Image.frombytes('RGB',(thumb.width,thumb.height),thumb.samples).save(thumbs/f'{i}.webp','WEBP',quality=77,method=3)
            crop=None
            if i>1:
                pix=p.get_pixmap(matrix=fitz.Matrix(2,2),colorspace=fitz.csGRAY,alpha=False)
                im=Image.frombytes('L',(pix.width,pix.height),pix.samples)
                bbox=im.point(lambda x:255 if x<248 else 0).getbbox()
                if bbox:
                    x,y,r,b=[v/2 for v in bbox]
                    if r-x>w*.4 and b-y>h*.24:
                        left=max(0,min(x-9,w*.18))
                        top=max(0,min(y-9,h*.16))
                        right=min(w,max(r+9,w*.82))
                        bottom=min(h,max(b+9,h*.84))
                        if right-left<w-1 or bottom-top<h-1:
                            crop=dict(x=left,y=top,width=right-left,height=bottom-top)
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
            pages.append(dict(caps=caps,crop=crop))
assert len(pages)==293 and len(words)==293
assert all((thumbs/f'{i}.webp').stat().st_size>0 for i in range(1,len(pages)+1))
print('Verified miniature count',len(pages))
assert not pages[0]['crop'] and pages[207]['crop']
print('Optional bounds',sum(bool(row['crop']) for row in pages))
pathlib.Path('words.json').write_text(json.dumps(words,ensure_ascii=False,separators=(',',':')))
pathlib.Path('layout.json').write_text(json.dumps(pages,ensure_ascii=False,separators=(',',':')))


