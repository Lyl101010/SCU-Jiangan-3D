from base import *
from scipy.optimize import least_squares
P,Q,R,S=np.array(blocks[names[0]]['plan'][0])
unit=(R-Q)/np.linalg.norm(R-Q)
south=np.array([-unit[1],unit[0]])
W,D=np.linalg.norm(R-Q),np.linalg.norm(P-Q)
def world(p):
 u,y,v=p; x,z=Q+unit*u+south*v
 return [round(x,2),round(y,2),round(z,2)]
def camera(eye,target,vfov,width=566,height=373):
 eye=np.array(eye); f=np.array(target)-eye
 f/=np.linalg.norm(f)
 right=np.cross(f,[0.,1.,0.]);right/=np.linalg.norm(right)
 up=np.cross(right,f)
 mag=height/2/math.tan(math.radians(vfov/2))
 def project(pt):
  rel=np.array(pt)-eye
  scale=mag/np.dot(f,rel)
  return np.array([width/2+scale*np.dot(right,rel),height/2-scale*np.dot(up,rel)])
 return project
def fit(targets):
 def make(p):
  x,y,z,a,b,fov,h=p
  return camera((x,y,z),(a,b,0),fov)
 def error(p):
  x,y,z,a,b,fov,h=p
  proj=make(p)
  return np.r_[[i for X,Y,Z,ix,iy,w in targets for i in (proj([X,h*Y,Z])-[ix,iy])*w],(y-1.66)*3,(h-21.5)*1.2]
 r=least_squares(error,[-18,1.7,32,10,11,35,21.5],bounds=([-195,.45,8,0,0,5,13],[45,8,190,70,45,90,40]))
 x,y,z,a,b,fov,h=r.x
 print('pose',np.round(r.x,2),'eye',world([x,y,z]),'target',world([a,b,0]),'rms',np.mean(error(r.x)**2)**.5)
 proj=make(r.x)
 for uv in [(0,1,0),(0,0,0),(W,1,0),(W,0,0),(0,1,-D),(0,0,-D)]:print('corner',uv,np.round(proj([uv[0],h*uv[1],uv[2]])))
 print('bays', [np.round(proj([(i+.5)*W/7,h*.84,0])).astype(int).tolist() for i in range(7)])
 return r.x
if __name__=='__main__':
 print(Q,unit,south,W,D)
 t=[(0,1,0,164,53,1),(0,0,0,155,328,.7),(W,1,0,483,171,1),(W,0,0,496,312,.4),(0,1,-D,66,135,.22),(0,0,-D,53,324,.24)]
 fit(t)
 t+=[((i+.5)*W/7,.845,0,u,v,.6) for i,(u,v) in enumerate([(205,114),(274,131),(332,146),(380,159),(421,170),(450,177),(470,183)])]
 fit(t)
