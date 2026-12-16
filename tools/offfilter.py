import sys, csv, json
csv.field_size_limit(10**9)
r = csv.reader(sys.stdin, delimiter='\t', quoting=csv.QUOTE_NONE)
h = next(r); ix = {k:i for i,k in enumerate(h)}
F = ['code','product_name','brands','stores','countries_tags','serving_quantity','quantity','energy-kcal_100g','energy-kj_100g','proteins_100g','carbohydrates_100g','fat_100g','sugars_100g','fiber_100g','unique_scans_n','categories_tags','product_name_de' ]
F=[f for f in F if f in ix]
out = open(sys.argv[1],'w'); n=m=0
for row in r:
    n+=1
    if len(row) < len(h)-5: continue
    g = lambda k: row[ix[k]] if ix[k] < len(row) else ''
    c = g('code'); ct = g('countries_tags').lower(); st = g('stores').lower()
    at = 'austria' in ct or (c.startswith(('90','91')) and len(c)==13) or ('germany' in ct)
    shop = any(s in st for s in ('billa','hofer','spar','lidl','penny','merkur','aldi'))
    if not (at or shop): continue
    if not g('energy-kcal_100g') and not g('energy-kj_100g'): continue
    out.write(json.dumps({k:g(k) for k in F}, ensure_ascii=False)+'\n'); m+=1
    if m % 5000 == 0: print(n, m, file=sys.stderr, flush=True)
print('done', n, m, file=sys.stderr)
