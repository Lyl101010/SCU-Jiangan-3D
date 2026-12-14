import json,sys,math,re
from pathlib import Path
from shapely.geometry import Polygon,Point,LineString
from shapely.ops import unary_union
import numpy as np
proj=Path('/workspace/SCU-Jiangan-3D')
data=json.loads((proj/'public/data/layout.json').read_text())
canopy=json.loads((proj/'public/data/canopy.json').read_text())
blocks={b['id']:b for b in data['buildings']}
names=['w599534386','w599535947','w599537885','w599537886','w599537887']
shapes={k:Polygon(b['plan'][0],b['plan'][1:]) for k,b in blocks.items()}
if __name__=='__main__':
 wanted=[]
 for k,v in blocks.items():
  if k in names:
   print(v)
   wanted.append(v)
  elif min(shapes[name].distance(shapes[k]) for name in names)<68: print(k,v['center'],v['name'],v['floors'],len(v['plan'][0]))
 Path('targets.json').write_text(json.dumps(wanted,indent=2,ensure_ascii=False))
 for k in names:
  print('near',k,[f"{s} {shapes[s].distance(shapes[k]):.1f}m" for s in shapes if 0<shapes[s].distance(shapes[k])<=28])
