import json,numpy as np,shapely as sh
from pathlib import Path
from PIL import Image
D=Path(__file__).resolve().parent
L=json.load(open('public/data/layout.json'))
B={q['id']:q for q in L['buildings']}
targets=['e-east-annex','e-east-grove-w','e-east-grove-e']
R={k:sh.Polygon(v['plan'][0],v['plan'][1:])for k,v in B.items()}
b=next(q['plan']for q in L['areas']if q['layer']=='campus')
camp=sh.Polygon(b[0],b[1:])
if __name__=='__main__':
 print('bounds',[(p,i)for i,p in enumerate(b[0])if p[0]>220 and p[0]<630 and 50<p[1]<450])
 print('first',[(i,x)for i,x in enumerate(B['w604461378']['plan'][0])])
 for key in targets:print(key,B[key]['center'],R[key].area,round(R[key].distance(camp.boundary),1))
 for i,key in enumerate(targets):
  for j in targets[i+1:]:print(key,j,'distance',R[key].distance(R[j]))
 for q in L['ways']:
  if sh.LineString(q['path']).distance(R['e-east-annex'])<130:print('way',q['id'],q.get('name'),[x for x in q['path']if 166<x[0]<628 and 83<x[1]<412][:13])
 for key in ('map','names','alt','gis-qz'):
  p=Path('../research')/(key+('.png'if 'gis-'in key else '.jpg'))
  if p.exists():print(key,Image.open(p).size)
