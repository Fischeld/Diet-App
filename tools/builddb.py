import json, sys, os, re, collections
src, out = sys.argv[1], sys.argv[2]
def num(x):
    try: v=float(x); return v if v==v and v>=0 else None
    except: return None
def r1(v): return ('%.1f' % v).rstrip('0').rstrip('.') if v is not None else ''
seen=set(); rows=[]
for l in open(src, encoding='utf-8'):
    d=json.loads(l); c=d['code'].strip()
    if not c.isdigit() or len(c)<8 or c in seen: continue
    name=re.sub(r'\s+',' ',d['product_name'].replace('|','/')).strip()
    if not name: continue
    ct=d['countries_tags'].lower(); st=d['stores'].lower()
    at='austria' in ct or (c.startswith(('90','91')) and len(c)==13)
    de='germany' in ct
    shopAT=any(s in st for s in ('billa','hofer','spar','penny','merkur','mpreis','interspar','eurospar'))
    if not (at or de or shopAT): continue
    k=num(d['energy-kcal_100g'])
    if k is None:
        kj=num(d['energy-kj_100g']); k = kj/4.184 if kj is not None else None
    if k is None or k>920: continue
    p,cb,f=num(d['proteins_100g']),num(d['carbohydrates_100g']),num(d['fat_100g'])
    if any(v is not None and v>100 for v in (p,cb,f)): continue
    if (p or 0)+(cb or 0)+(f or 0)>105: continue
    sv=num(d['serving_quantity']); sv = sv if sv and 1<=sv<=1500 else None
    fl=('H' if 'hofer' in st or 'aldi s' in st else '')+('B' if 'billa' in st else '')+('A' if at else '')
    scans=int(num(d['unique_scans_n']) or 0)
    seen.add(c)
    brand=d['brands'].split(',')[0].strip().replace('|','/')[:30]
    rows.append((c,name[:70],brand,round(k),r1(p),r1(cb),r1(f),r1(sv),fl,scans,at or shopAT))
print('rows',len(rows))
os.makedirs(out+'/b',exist_ok=True)
sh=collections.defaultdict(list)
for r in rows: sh[r[0][-2:]].append('|'.join(map(str,r[:9])))
for k,v in sh.items(): open(f'{out}/b/{k}.txt','w').write('\n'.join(sorted(v))+'\n')
srch=[r for r in rows if r[10] or r[9]>=5 or 'H' in r[8]]
srch.sort(key=lambda r:-(r[9]+(400 if r[10] else 0)+(800 if ('H' in r[8] or 'B' in r[8]) else 0)))
open(f'{out}/suche.txt','w').write('\n'.join('|'.join(map(str,r[:9])) for r in srch)+'\n')
print('search',len(srch), 'hofer',sum('H' in r[8] for r in rows),'billa',sum('B' in r[8] for r in rows),'at',sum('A' in r[8] for r in rows))
