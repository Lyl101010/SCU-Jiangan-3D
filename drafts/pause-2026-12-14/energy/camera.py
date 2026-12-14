from frontfit import *
def face(p,h,q):
 return np.array(world([float(p),float(h),float(q)]),float)
def propose(name,eye,look,vfov,note,ratio=16/9):
 return {'label':name,'eye':list(eye),'look':list(look),'vfov':vfov,'aspect':round(ratio,4),'note':note}
az=[propose('energy-official',[-787.92,2.02,-347.11],[-760.53,12.83,-388.86],39.27,'院方旧照片拟合。当前树遮挡，仅用于和照片对照。',566/373)]
def clearance(eye,look):
 def distance(t):
  x,z,h,kind=t
  dx,dz=look[0]-eye[0],look[2]-eye[2]
  d=math.hypot(dx,dz)
  f=((x-eye[0])*dx+(z-eye[2])*dz)/(d*d)
  if not 0<f<1:return 100
  y=eye[1]+(look[1]-eye[1])*f
  if y>h+.2:return 100
  return math.hypot(x-eye[0]-dx*f,z-eye[2]-dz*f)-(.32*h if y>.26*h else .28)
 local=[t for t in canopy if abs(t[0]-look[0])<85 and abs(t[1]-look[2])<80]
 return min([distance(t) for t in local]+[100])
def sample(eye,look,width=1600,height=900):
 project=camera(eye,look,45,width,height)
 targets=np.array([[x,y,z] for x,z in [P,Q,R,S] for y in [0,21.5]]+[face(14,23.2,.3),face(46,23.2,.3),face(2,24.3,-14)])
 probes=np.array([project(t) for t in targets])
 f=np.maximum(*np.max(abs(probes/[width,height]-.5),0))/.45
 fov=math.degrees(2*math.atan(f*math.tan(math.radians(45/2))))
 return round(fov,2),round(clearance(eye,look),2),round(clearance(eye,face(12.56,3,3)),2),round(clearance(eye,face(31,22.5,.2)),2)
if __name__=='__main__':
 for x,y,z,u,t in [(-9,1.85,24,12,11),(-10,2.05,22,12,11),(-14,4.3,24,12,11),(-9,4,23,14,11),(8,1.75,21,12.56,3.45),(12.56,1.72,22,12.56,7.6),(13,2.3,24,22,10.9),(-27,36,63,25,10),(-30,32,54,29,10),(-21.21,2.02,35.69,13.71,12.83)]:
  e=face(x,y,z);o=face(u,t,0); print([x,y,z,u,t],e,o,sample(e,o))
