import json,math,re
from collections import defaultdict
from pathlib import Path
import shapely as sh
from shapely.ops import polylabel,nearest_points
from PIL import Image,ImageDraw,ImageFont
data=Path('../../../SCU-Jiangan-3D/public/data')
site=json.load(open(data/'layout.json')); land=json.load(open('existing.json')); trees=json.load(open(data/'canopy.json'))
def pt(p):return list(p.coords)[0]
def clean(p):return [round(u,2) for u in p]
def number(b):return int(b['name'][2:-1])
def Polygon(b):return sh.Polygon(b['plan'][0],b['plan'][1:])
def calc(p):
 if isinstance(p,(sh.Point,sh.LineString)):p=pt(p)
 x=p[0]+810;z=p[1]-575
 return c*x-sn*z,c*z+sn*x
def globe(q):
 x,z=q
 return x*c+z*sn-810,z*c-x*sn+575
y=math.radians(14);c=math.cos(y);sn=math.sin(y)
west=sorted((b for b in site['buildings'] if b['kind']=='west'),key=number)
other={b['id']:Polygon(b) for b in site['buildings'] if b['kind']!='west'}
groups=defaultdict(list); polys={};pieces={};hulls={};patios={};gaps={};centers={};edges={}
def orient(q):
 x,z=q;theta=math.degrees(math.atan2(z,x))%360
 return "ESWN"[int((theta+45)//90)%4]
def geo(b):
 r=b['plan'][0]
 a=Polygon(b);ident=b['id'];ll=land[ident];gp=number(b)
 groups[gp].append(ident);polys[ident]=a;pieces[ident]=b
 assert not a.exterior.is_ccw
 cols=[]
 for i,n in enumerate(r):
  m=r[(i+1)%len(r)]
  w=math.dist(n,m);dx=(m[0]-n[0])/w;dz=(m[1]-n[1])/w
  def xy(u,v):return [n[0]+dx*u-dz*v,n[1]+dz*u+dx*v]
  mid=xy(w*.5,0); view=xy(w*.5,3)
  normal=orient((-dz*c-dx*sn,dx*c-dz*sn))
  cols.append(dict(i=i,w=round(w,2),normal=normal,yaw=round(math.degrees(math.atan2(-dz,dx)),1),mid=clean(mid),start=n,end=m))
 edges[ident]=cols
for b in west:geo(b)
palette=['#9fbcd1','#a4c2a2','#f4c6a4','#e1dbce','#f3c8ad','#e7dacf']
def color(i):
 if i<6:return palette[0]
 if i<10:return palette[1]
 if i<15:return palette[2]
 if i in [18,19]:return palette[4]
 if i==22:return palette[5]
 return palette[3]
for n,ids in groups.items():
 fp=sh.union_all([polys[k] for k in ids]);hull=fp.convex_hull;hulls[n]=hull
 gap=hull.difference(fp)
 pref=max(sh.get_parts(gap),key=lambda t:t.area)
 p=pref.centroid if pref.centroid.distance(pref.boundary)>9 else polylabel(pref,.1)
 patios[n]=pref;centers[n]=p
 # Empty spans in the outer boundary that connect footprints
 cracks=[]
 for seg in sh.get_parts(hull.boundary.difference(fp.buffer(.003))):
  if seg.length<=2:continue
  a,b=sh.Point(seg.coords[0]),sh.Point(seg.coords[-1]);k=min(ids,key=lambda i:polys[i].distance(a));j=min(ids,key=lambda i:polys[i].distance(b))
  if k==j: continue
  line=sh.LineString([p,seg.interpolate(.5,normalized=True)]).intersection(fp)
  meet=calc(seg.centroid); focus=calc(p);dir0=orient([meet[0]-focus[0],meet[1]-focus[1]])
  u0=(focus[0]+meet[0])*.5
  if n!=22:
   cut=sh.Polygon(list(map(globe,[(u0,-790),(u0,180),(500 if dir0=='E' else -400,180),(500 if dir0=='E' else -400,-790)])))
   near=nearest_points(polys[k].intersection(cut),polys[j].intersection(cut))
  else:
   near=nearest_points(polys[k],polys[j])
  short=sh.LineString(near)
  v1=calc(short.centroid);v2=calc(p)
  side=orient([v1[0]-v2[0],v1[1]-v2[1]])
  cracks.append(dict(outer=clean(pt(seg.centroid)),width=round(short.length,2),side=side,gate=clean(pt(short.centroid)),a=clean(pt(near[0])),b=clean(pt(near[1]))))
 gaps[n]=cracks
def layer(plan):
 return sh.Polygon(plan[0],plan[1:])
footpaths=[a for a in site['areas'] if a['layer'] in ('paving','plaza','road','curb','path','sport')]
roads=[a for a in footpaths if a['layer'] in ('path','road','plaza')]
def draw(fn,bounds,k,details=False,proposed=False):
 l,t,r,b=bounds;w=math.ceil((r-l)*k);h=math.ceil((b-t)*k)
 def pixel(a):
  u,v=calc(a);return round((u-l)*k),round((v-t)*k)
 def ring(a):return [pixel(q) for q in a]
 im=Image.new('RGB',(w,h),'#e7efdc'); dr=ImageDraw.Draw(im)
 fonts={}
 def label(x,y,txt,n,ink='#392c21',bg=None):
  if n not in fonts:fonts[n]=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',n)
  if bg:
   m=dr.textbbox((x,y),txt,font=fonts[n],anchor='mm');dr.rectangle(tuple(round(a+d) for a,d in zip(m,(-2,-1,2,2))),fill=bg)
  dr.text((x,y),txt,anchor='mm',fill=ink,font=fonts[n])
 for a in site['areas']:
  fill=dict(road='#acaeac',curb='#d3d5d2',path='#e4c895',plaza='#ddc9ae',paving='#e8d7c4',sport='#ecc6ba',grass='#cfdfc2',water='#abcbe0').get(a['layer'])
  if not fill:continue
  dr.polygon(ring(a['plan'][0]),fill)
  for hole in a['plan'][1:]:dr.polygon(ring(hole),'#e7efdc')
 for way in site['ways']: dr.line(ring(way['path']),'#8f846c',1)
 for a in site['buildings']:
  p=ring(a['plan'][0]);ids=a['id']
  if ids not in polys:dr.polygon(p,'#ccc9c4',outline='#a6a4a1');continue
  n=number(a);dr.polygon(p,color(n),outline='#564f4e',width=max(1,round(k*.45)))
  westLabel=ids[-4:] if ids.startswith('w') else '22-'+ids[-1] if '.' in ids else '22-0'
  fontSize=round(k*2.1)
  if details:
   for e in edges[ids]:
    x,y=pixel(e['mid']);label(x,y,str(e['i']),max(9,fontSize-2),'#552122','#fffcdf')
   top=max(edges[ids],key=lambda e:e['w']);mx,my=top['mid'];yaw=math.radians(top['yaw'])
   x,y=pixel([mx-5.2*math.sin(yaw),my-5.2*math.cos(yaw)]);label(x,y,westLabel,fontSize,'#332233')
   old=land[ids]
   if old['current']=='facade':
    dr.line([pixel(old['start']),pixel(old['look'])],'#1476da',max(1,round(.3*k)))
    x,y=pixel(old['start']);dr.ellipse((x-3,y-3,x+3,y+3),'#1476da')
 for x,z,ht,ty in trees:
  m,n=pixel([x,z]);r0=max(1,round(k*.4));dr.ellipse((m-r0,n-r0,m+r0,n+r0),'#578f43')
 for n,p in centers.items():
  x,y=pixel(p);label(x,y,str(n),max(13,round(3.7*k)),'#584344','#fffdf8')
  for gap in gaps[n]:
   m1,m2=ring([gap['a'],gap['b']]);dr.line([m1,m2],'#a23162',max(2,round(k*.45)))
   if details:
    x,y=pixel(gap['gate']);label(x,y+11,str(gap['width']),max(9,round(k*1.9)),'#a23162','#fff')
 if proposed:
  for route in json.load(open('routes.json')):
   if 'gate' in route['name']:
    ps=ring(route['path']);dr.line(ps,'#b7351b',max(2,round(.54*k)))
    x,y=ps[0];r0=max(3,round(k*.85));dr.ellipse((x-r0,y-r0,x+r0,y+r0),'#c02f08')
 im.save(fn+'.png')
def export():
 allout=[];rows=[]
 for n,ids in groups.items():
  hull=hulls[n];p=centers[n];x,z=calc(p)
  dims=[max(a[i] for a in map(calc,hull.exterior.coords))-min(a[i] for a in map(calc,hull.exterior.coords)) for i in [0,1]]
  print(n,'court',clean(pt(p)),'width',round(2*patios[n].boundary.distance(p),1),'gap',[(g['side'],g['width'],clean(calc(g['gate']))) for g in gaps[n]])
  row=dict(group=n,extent=clean(dims),court=clean(pt(p)),courtDiam=round(patios[n].boundary.distance(p)*2,1),gaps=gaps[n],blocks=[])
  for k0 in ids:
   a=pieces[k0];ll=land[k0];c0=ll['near']
   fw=edges[k0][ll['face']]
   front=sh.Point(ll['look']); dist=polys[k0].distance(front)
   crops=dict(id=k0,center=a['center'],walk=clean(ll['start']),look=clean(ll['look']),now=ll['current'],currentFace=ll['face'],nearOK=not c0['blocked'],nearPath=c0.get('hard',None),edges=edges[k0])
   row['blocks'].append(crops)
   rows.append([n,k0,ll['current'],*a['center'],*row['court'],*clean(ll['start']),*clean(ll['look']),ll['face'],fw['normal'],round(dist,1),c0.get('hard','x'),','.join(f"{e['i']}{e['normal']}{e['w']}" for e in edges[k0] if e['w']>=14)])
  allout.append(row)
 Path('groups.json').write_text(json.dumps(allout,ensure_ascii=False,indent=2))
 Path('blocks.tsv').write_text('n\tid\tfamily\tx\tz\tcourtX\tcourtZ\twalkX\twalkZ\tlookX\tlookZ\tprior broadFace\tfacing\tlook-distance\thardFraction\tedgesOver14\n'+'\n'.join('\t'.join(map(str,r)) for r in rows)+'\n')
if __name__=='__main__':
 export()
 draw('overview',(-183,-675,273,120),2)
 for f,b in [('south',(-160,-125,235,122)),('mid',(-170,-390,255,-142)),('north',(-175,-680,75,-393))]:
  draw(f,b,4.8,True)
