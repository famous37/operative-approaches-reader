"""Index search hits without editing the source blocks."""
import pymupdf as fitz
import json, pathlib, re
base=pathlib.Path('dist/charnley')
m=json.loads((base/'ao/manifest.json').read_text())
print('manifest',m['linksEndpoint'],m['searchChunks'][0],(base/'ao/chunks.json').read_text()[:300])
words=[]
pages=[]
for pdf in sorted((base/'chunks').glob('*.pdf')):
    with fitz.open(pdf) as doc:
        for p in doc:
            i=len(pages)+1
            w,h=p.rect.width,p.rect.height
            assert abs(w-m['pages'][i-1]['width'])<.1 and abs(h-m['pages'][i-1]['height'])<.1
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
            pages.append(dict(caps=caps))
assert len(pages)==293 and len(words)==293
assert all(set(row)=={'caps'} for row in pages)
pathlib.Path('words.json').write_text(json.dumps(words,ensure_ascii=False,separators=(',',':')))
pathlib.Path('layout.json').write_text(json.dumps(pages,ensure_ascii=False,separators=(',',':')))


