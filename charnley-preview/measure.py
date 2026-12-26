"""Measure the margins and illustrations without editing the source blocks."""
import pymupdf as fitz
import json, pathlib, re, statistics, collections
from PIL import Image
base=pathlib.Path('dist/charnley')
m=json.loads((base/'ao/manifest.json').read_text())
print('manifest',m['linksEndpoint'],m['searchChunks'][0],(base/'ao/chunks.json').read_text()[:300])
def panels(doc,p):
    if not p.get_images():return []
    result=[]
    for item in p.get_image_info(xrefs=True):
        if not item['xref']:continue
        a=fitz.Rect(item['bbox'])
        if min(a.width,a.height)<23:continue
        pix=fitz.Pixmap(doc,item['xref'])
        if pix.alpha:pix=fitz.Pixmap(pix,0)
        if pix.n>1:pix=fitz.Pixmap(fitz.csGRAY,pix)
        if pix.width>1200:pix.shrink(2)
        im=Image.frombytes('L',(pix.width,pix.height),pix.samples).point(lambda k:255 if k<196 else 0)
        sx,sy=a.width/im.width,a.height/im.height
        def cut(region,depth=0):
            sub=im.crop(region)
            bounds=sub.getbbox()
            if not bounds:return
            l,t,r,b=[v+region[i%2] for i,v in enumerate(bounds)]
            if (r-l)*sx<18 or (b-t)*sy<18:return
            if depth<6:
                xs,ys=im.crop((l,t,r,b)).getprojection()
                for axis,v,step in [(1,ys,sy),(0,xs,sx)]:
                    gaps=[g for g in re.finditer(b'\x00+',bytes(v)) if (g.end()-g.start())*step>=10 and min(g.start(),len(v)-g.end())*step>=26]
                    if gaps:
                        g=max(gaps,key=lambda x:x.end()-x.start())
                        u=[l,t,r,b];z=u.copy()
                        u[axis+2]=z[axis]=u[axis]+(g.start()+g.end())//2
                        cut(u,depth+1);cut(z,depth+1)
                        return
            q=fitz.Rect(a.x0+l*sx-4,a.y0+t*sy-4,a.x0+r*sx+4,a.y0+b*sy+4)&p.rect
            if q.get_area()>1200 and q.get_area()<p.rect.get_area()*.94:result.append([round(z,1) for z in q])
        cut([0,0,im.width,im.height])
    return result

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
            figs=panels(doc,p) if i>2 else []
            row=[]
            for x,y,r,b,t,*_ in p.get_text('words'):
                coords=[round(v) for v in (x,y,r,b)]
                if row and row[-1][0].endswith(('-', '\u00ad','‐')) and row[-1][1]>x and t[0].islower():
                    row[-1][0]=row[-1][0][:-1]+t
                    row[-1].extend(coords)
                else:row.append([t]+coords)
            words.append(row)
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
print('words',sum(map(len,words)),words[207][:5])
assert len(pages[207]['figs'])>=5
pathlib.Path('words.json').write_text(json.dumps(words,ensure_ascii=False,separators=(',',':')))
pathlib.Path('layout.json').write_text(json.dumps(pages,ensure_ascii=False,separators=(',',':')))


