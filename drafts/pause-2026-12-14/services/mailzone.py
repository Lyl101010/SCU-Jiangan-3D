from observations import *
from shapely import Polygon,LineString,Point
from shapely.affinity import rotate, translate
from shapely.ops import nearest_points
plants=json.load(open(repo/'public/data/canopy.json'))
ID={'parcel':'w950228545','post':'w950230939','lodge':'w599652893'}
def poly(a):
 return Polygon(a['plan'][0],a['plan'][1:])
campus=poly(next(a for a in L['areas'] if a['layer']=='campus'))
ways={w['id']:LineString(w['path']).buffer(w['width']/2) for w in L['ways']}
def axis(b):
 r=b['plan'][0]
 j={'w950228545':3,'w950230939':5,'w599652893':1}[b['id']]
 a,e=np.array(r[j]),np.array(r[(j+1)%len(r)])
 co=(a+e)/2;t=np.degrees(np.arctan2(a[1]-e[1],e[0]-a[0]))
 return co,t,np.linalg.norm(a-e)
def local(b,p):
 co,t,w=axis(b)
 return (np.array(p)-co)@mat(t)
def world(b,p):
 co,t,w=axis(b)
 return np.array(p)@mat(t).T+co
def chart(b,maxDist):
 co,t,w=axis(b);g=poly(b)
 def lp(p):return np.round(local(b,p),2)
 def gp(x):return tuple(np.round(lp(x.coords[0]),1))
 print(b['id'],'face',co,t,w,'rear coords',lp(b['plan'][0]).tolist())
 print('campus out',g.difference(campus).area,'min dist',g.distance(campus.exterior))
 for w in L['ways']:
  p=ways[w['id']]
  if p.distance(g)>maxDist:continue
  print('way',w['id'],w['width'],round(p.distance(g),2),np.round(lp(w['path']),1).tolist()[:12])
 for a in L['areas']:
  if a['layer']=='campus':continue
  p=poly(a)
  if p.distance(g)>maxDist:continue
  print(a['layer'],a['id'],round(p.distance(g),2),'nearest',gp(nearest_points(p,g)[0]))
 for c in L['buildings']:
  if c==b:continue
  p=poly(c)
  if p.distance(g)>maxDist:continue
  print('building',c['id'],round(p.distance(g),2),'nearest',gp(nearest_points(p,g)[0]))
 print('plants',[np.round([*local(b,p[:2]),*p[2:]],1).tolist() for p in plants if g.distance(Point(p[:2]))<maxDist])
if __name__=='__main__':
 for k,id in ID.items():chart(B[id],22)
