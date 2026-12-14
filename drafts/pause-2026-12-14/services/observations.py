from pathlib import Path
import numpy as np, shapely as sh, json,sys,math
import rasterio as rio,pyproj
from scipy.ndimage import map_coordinates
from PIL import Image, ImageDraw
import itertools
repo=Path('/workspace/SCU-Jiangan-3D')
L=json.load(open(repo/'public/data/layout.json'))
l=json.load(open(repo/'data/geo/campus.geojson'))['local']
GIS=Path('../../gis')
img={}
for d in (Path('..'),GIS,GIS/'archive'):
 for t in sorted(d.glob('S2*L2A.tif')):
  k=t.stem
  with rio.open(t) as src:img[k]=src.read().astype(float);mt=~src.transform
xform=pyproj.Transformer.from_crs(4326,32648,always_xy=True)
suns={}
for m in [GIS/'stac2023.json',GIS/'stac2024.json',GIS/'stac2025.json',GIS/'scene1.json',Path('../s26.json')]:
 for f in json.load(open(m))['features']:
  if f['id'] not in img:continue
  p=f['properties'];sun,alt,look,inc=[np.deg2rad(p.get('view:'+i,np.nan)) for i in ('sun_azimuth','sun_elevation','azimuth','incidence_angle')]
  suns[f['id']]=np.array([-np.sin(sun),np.cos(sun)])/np.tan(alt),np.array([-np.sin(look),np.cos(look)])*np.tan(inc)
def uv(x,z):
 xx,yy=xform.transform(l['lon0']+x/l['xk'],l['lat0']-z/l['zk'])
 ix,iy=mt*(xx,yy)
 return np.array([iy-.5,ix-.5])
def sample(a,x,z,order=1):return np.array([map_coordinates(b,uv(x,z),order=order) for b in a])
def mat(deg):
 a=np.deg2rad(deg);return np.array([[np.cos(a),np.sin(a)],[-np.sin(a),np.cos(a)]])
focus={'parcel':(-359,573,150,92,15),'west':(-1047,428,145,95,10),'aux':(-950,-58,130,86,11),'east':(105,-459,150,100,37),'welcome':(-631,-265,120,84,11)}
ids={'w950230939','w950228545','e-west-a','e-west-b','e-west-services','e-east-services','w599652893'}
B=dict((b['id'],b) for b in L['buildings'])
def sheets():
 for key,(x0,z0,w,h,angle) in focus.items():
  step=.4;co=np.array([x0,z0]);R=mat(angle)
  zz,xx=np.mgrid[-h/2:h/2:step,-w/2:w/2:step]
  P=np.stack([xx,zz],axis=-1)@R.T+co
  def pixel(ring):return [tuple(a) for a in (((np.array(ring)-co)@R)+[w/2,h/2])/step]
  H,W=zz.shape
  keys=sorted(img,key=lambda k:k[10:18])
  out=Image.new('RGB',(3*W,4*H))
  for j,k in enumerate(keys):
   a=sample(img[k],P[...,0],P[...,1],1)
   f=Image.fromarray(np.moveaxis(a.clip(0,255).astype(np.uint8),0,-1));pen=ImageDraw.Draw(f)
   for b in L['buildings']:
    if sh.Point(b['center']).distance(sh.Point(x0,z0))>180:continue
    for r in b['plan']:pen.line(pixel(r+[r[0]]),'#ffff43' if b['id'] in ids else '#ddddbb',1)
   pen.text((7,3),k[2]+k[10:18],'white',stroke_width=2,stroke_fill='#111111')
   out.paste(f,((j%3)*W,j//3*H))
  out.save('review-'+key+'.png')
if __name__=='__main__':
 for k,(d,o) in suns.items():print(k,d.round(3),o.round(3))
 sheets()
