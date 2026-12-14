from routes import *
adjust={1:(-1,-3),3:(3,7),4:(0,-2),5:(-1.5,-4),9:(2,2),16:(-.5,-7),17:(-2.5,-2),20:(-.5,-8),22:(0,-2)}
def entry(n,side,id,g,t):
 d,e=adjust.get(n,(0,0));u,v=g
 q=clean(globe([u,v+d]));road=major[id]
 x=nearestAtV(road,[u,v+e]);p=clean(globe([t[0],t[1]+d*(1 if n==17 else .48)]));w=clean(pt(centers[n])) if n!=10 else clean(globe([-64,-186]))
 path=[x,q,p,w]
 clear=clearance(path)
 assert min(clear)>2.05,(n,clear)
 initial=Line([x,q]);pitch=math.degrees(math.atan2(q[0]-x[0],x[1]-q[1]))
 walk=clean(pt(initial.interpolate(max(0,initial.length-18.5))))
 assert math.dist(walk,q)>=8
 return dict(name='gate'+str(n),n=n,side=side,road=id,path=path,width=2.8,walk=walk,look=q,entryBearing=round(pitch,1),clearance=clear)
def old():
 arr=[]
 for b in west:
  k=b['id'];ls=land[k]
  if ls['current']!='facade':continue
  eye=clean(ls['start']);look=clean(ls['look']);ray=Line([eye,look]);distance=min(4,ray.length)
  A=clean(pt(ray.interpolate(distance)));arr.append(dict(name=k,path=[eye,A],walk=eye,look=look))
 return arr
def views():
 allv={}
 for k,eye,aim,fov in [
  ('westEightGate',[55.1,1.72,-29.78],[60.7,1.91,-29.88],59),
  ('westTenGate',[-25.0,1.73,-198.53],[-96.4,4.6,-203.0],47),
  ('westTenInside',[-64,2.32,-188.9],[-96.6,9.3,-194.8],46),
  ('westBlue',[177,64,160],[114,12.5,72],49),
  ('westCourts',[152,73,-222],[25,9,-322],50),
  ('westRed',[9,111,-330],[-49,11,-477],55),
  ('westTwentyTwo',[79,69,-480],[1.5,8,-539],51)]:
  def point(p):
   x,z=globe([p[0],p[2]]);return [round(x,2),p[1],round(z,2)]
  a,b=point(eye),point(aim);line=Line([[a[0],a[2]],[b[0],b[2]]])
  # Report first interposed building(s) lower than its estimated height at the central ray
  seen=[]
  for block in site['buildings']:
   fp=Polygon(block);cross=line.intersection(fp)
   if cross.is_empty:continue
   n=nearest_points(P(line.coords[0]),cross)[1]
   s=line.project(n,normalized=True);h=a[1]+s*(b[1]-a[1])
   if h<block['height']+2.0:seen.append([block['name'],round(h,1)])
  treesHit=[]
  for x,z,h,sty in treePoints:
   p=P(x,z); d0=line.distance(p)
   if d0>h*.56: continue
   s=line.project(p,normalized=True);y0=a[1]+(b[1]-a[1])*s
   if y0<h and (d0<.5 or y0>h*.22):treesHit.append([[x,z],round(h,1),round(d0,1)])
  print(k,a,b,fov,seen,treesHit)
  allv[k]=dict(eye=a,aim=b,fov=fov,belowRoof=seen,nearCanopy=treesHit)
 return allv
if __name__=='__main__':
 out=[entry(n,*j) for n,j in plans.items()]
 for v in out: print(v['n'],v['walk'],v['look'],v['clearance'])
 vp=views()
 Path('views.json').write_text(json.dumps(vp,indent=2,ensure_ascii=False))
 Path('routes.json').write_text(json.dumps(out+old(),ensure_ascii=False,indent=2))
 Path('paving.py').write_text('# Estimated approach lines for visualization only. © OpenStreetMap contributors, ODbL.\nwest_courts={\n'+'\n'.join(' '+str(v['n'])+':'+str(v['path'])+',' for v in out)+'\n}\n')
 draw('entrances',(-183,-675,273,120),2.5,False,True)
