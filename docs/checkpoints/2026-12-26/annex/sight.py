from local import *
q=json.load(open('data/qizhi-study.json'))
eye=np.array(q['eye']); aim=np.array(q['aim']);w,h=q['viewport'];f=h/(2*np.tan(np.deg2rad(q['fov'])/2))
def norm(d):return d/np.linalg.norm(d)
d=norm(aim-eye)
r=norm(np.cross(d,[0,1,0]));u=np.cross(r,d)
def show(x,z,y):
 p=[x,y,z]-eye
 return [w/2,h/2]+f*np.array([p@r,-p@u])/(p@d)
for t in targets:
 P=np.array(B[t]['plan'][0])
 A=[show(*pt,0)for pt in P];C=[show(*pt,B[t]['height'])for pt in P]
 print(t,np.round(A,1).flatten(),np.round(C,1).flatten())
 for pt in [B[t]['center'],*P]:
  ray=sh.LineString([eye[[0,2]],pt])
  print('clear',ray.intersection(R['w604461378']).length)
