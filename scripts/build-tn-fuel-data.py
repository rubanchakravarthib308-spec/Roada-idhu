#!/usr/bin/env python3
"""Generate Tamil Nadu-only offline station data from the pinned CC BY 4.0 CSV.
Usage: python3 scripts/build-tn-fuel-data.py <fuel_outlets_india.csv.gz>
No network calls, personal fields or live lookup. See FUEL-DATA.md.
"""
import csv, gzip, hashlib, json, math, pathlib, sys, collections
PIN = "82d60a212244dbc9e410655bdac7562c1f549cd963a2d0bdd1b54cfcf034272a"
if len(sys.argv) != 2: raise SystemExit(__doc__)
path = pathlib.Path(sys.argv[1])
if hashlib.sha256(path.read_bytes()).hexdigest()!=PIN:
    raise SystemExit("Unrecognized source snapshot; review provenance before changing pin.")
root=pathlib.Path(__file__).resolve().parents[1]
out=root/'src'/'fuelData';out.mkdir(parents=True,exist_ok=True)
brands={'iocl':'IndianOil','bpcl':'BPCL','hpcl':'HPCL','jio':'Jio-bp'}
mapping={'petrol':1,'premium_petrol':1,'e20':1,'diesel':2,'premium_diesel':2,'cng':4,'lpg':8,'ev_charging':16}
rows=[];counts=collections.Counter();total=0;excluded=collections.Counter();ids=set();date=collections.Counter()
with gzip.open(path,'rt',newline='',encoding='utf-8') as f:
 for r in csv.DictReader(f):
  if r['state'].strip().casefold()!='tamil nadu': continue
  total+=1
  if not r['lat'] or not r['lon']: excluded['missing coordinate']+=1;continue
  try: lat,lon=float(r['lat']),float(r['lon'])
  except ValueError: excluded['invalid coordinate']+=1;continue
  if not (math.isfinite(lat) and math.isfinite(lon) and 7.9<=lat<=13.7 and 76.0<=lon<=80.6): excluded['outside broad Tamil Nadu bounding box']+=1;continue
  source=r['source']
  if source not in brands: raise ValueError('unknown source')
  id=source+'-'+r['source_id']
  if id in ids: raise ValueError('duplicate source ID')
  ids.add(id)
  name=' '.join(r['name'].split()).strip()
  display=(brands[source]+' · '+name if name else brands[source]+' fuel outlet')[:100]
  mask=0
  for s in r['fuels'].split(';'): mask|=mapping.get(s.strip(),0)
  rows.append([id,display,round(lat,5),round(lon,5),mask]);counts[source]+=1;date[r['scraped_at']]+=1
rows.sort(key=lambda x:x[0])
for p in out.glob('tn-*.ts'): p.unlink()
size=500
for i in range(0,len(rows),size):
 chunk=rows[i:i+size]
 data='\n'.join('  '+json.dumps(r,ensure_ascii=False,separators=(',',':'))+',' for r in chunk)
 fn=out/f'tn-{i//size:02d}.ts'
 fn.write_text('// India Fuel Outlets dataset, CC BY 4.0. See FUEL-DATA.md.\nimport type { FuelRow } from "../fuelRows";\nexport const rows: FuelRow[] = [\n'+data+'\n];\n',encoding='utf-8')
print(json.dumps({'declaredTamilNadu':total,'included':len(rows),'excluded':dict(excluded),'sourceCounts':dict(counts),'dates':dict(date),'unknownFuel':sum(r[4]==0 for r in rows),'chunks':math.ceil(len(rows)/size)},indent=2))
