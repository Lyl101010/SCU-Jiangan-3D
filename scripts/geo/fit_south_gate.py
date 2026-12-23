"""SCU location platform, south gate and south plaza panoramas.

The old pair of rectangular openings is the scale reference. Recover
two approximate camera poses, then inspect the flanking structures in
both views. The fit cannot resolve physical scale or construction dates.
"""
from math import atan, cos, degrees, sin
from pathlib import Path
import json
import numpy as np
from scipy.optimize import least_squares

root = Path(__file__).resolve().parents[2]
study = json.loads((root/'data/south-gate-study.json').read_text())
data = json.loads((root/'public/data/layout.json').read_text())
centre = np.array(study['viewport'])/2
origin = np.array(study['origin'])
axis = np.array(study['edge'])/np.linalg.norm(study['edge'])
axes = np.array([axis, [-axis[1], axis[0]]])


def world(vec):
    x,z = origin+vec[[0,2]]@axes
    return np.round([x,vec[1],z],3)


def camera(p):
    _,_,_,turn,rise,f,tilt = p
    aim = np.array([sin(turn)*cos(rise),sin(rise),cos(turn)*cos(rise)])
    right = np.array([-cos(turn),0,sin(turn)])
    down = np.cross(aim,right)
    return p[:3],aim,right*cos(tilt)-down*sin(tilt),down*cos(tilt)+right*sin(tilt),f


def project(p,x):
    eye,d,r,b,f = camera(p)
    q = np.array(x)-eye
    return centre+f*np.stack([q@r,q@b],axis=-1)/(q@d)[...,None]


def ground(p,pix,y):
    eye,d,r,b,f = camera(p)
    u,v = ((np.array(pix)-centre)/f).T
    ray = d+np.outer(u,r)+np.outer(v,b)
    return (eye+ray*((y-eye[1])/ray[:,1,None]))[:,[0,2]]


def lateral(p,pixels,y,v):
    # Invert the horizontal coordinate on the face v at a nominal y.
    eye,d,r,_,f = camera(p)
    nx = (np.array(pixels)-centre[0])/f
    n = r-np.outer(nx,d)
    return eye[0]-(n[:,1]*(y-eye[1])+n[:,2]*(v-eye[2]))/n[:,0]


def show(p,reference,marks):
    eye,d,_,_,f = camera(p)
    print('local pose',p.round(5),'eye',world(eye),'aim',world(eye+25*d),
          'vfov',round(2*degrees(atan(study['visible'][1]*.5/f)),3))
    gap = np.linalg.norm(project(p,reference)-marks,axis=1)
    print('points, mean, max',len(gap),round(gap.mean(),2),round(gap.max(),2))


# Portals from the earlier single-view reconstruction. Four corners on
# the front, an inner rear corner, and two under the recessed lintel.
portals = []
for sign in [1,-1]:
    for u in [10.568,7.472]:
        for height in [6.284,.07]:
            portals.append([u*sign,height,-2.155])
    portals.extend([[7.472*sign,6.284,2.155],[9.824*sign,3.70,-2.155],[8.216*sign,3.70,-2.155]])
near = np.array(study['nearPortals'])
prior = np.array([1.5,1.87,-19,-.07,0,477,-.02])
a = least_squares(lambda p:np.r_[(near-project(p,portals)).ravel(),
                  (p-prior)/[3,.19,3,.09,.05,35,.07]],prior).x
show(a,portals,near)
print('side frame at estimated 5.70 m',ground(a,study['nearRoof'],5.70).round(2))
print('slab joints',ground(a,study['nearPaving'],.07).round(2))
# Approximate distances only. At the foot of a small fixture even
# 2-3 px of picking error can change its recovered depth by a metre.
for item in ('nearEastCabinetFoot','nearWestCabinetFoot','nearScooter'):
    print(item,ground(a,study[item],.07).round(2))
# The cloth is close to the horizon. Estimate its height over a range
# of depths rather than recovering ground positions for the hem.
eye,forward,right,down,focal = camera(a)
x,y = ((np.array(study['nearFabricHem'])-centre)/focal).T
rays = forward+np.outer(x,right)+np.outer(y,down)
for v in [-2.4,-1.2,0]:
    print('fabric, v, height',v,(eye[1]+rays[:,1]*(v-eye[2])/rays[:,2]).round(2))

# Four top corners in the distance. The two nearest corners of the
# fountain on the base map are taken as proxies for the foot of the curb.
ring = np.array(next(a['plan'][0] for a in data['areas'] if a['id']=='w604463312'))
pool = (ring-origin)@axes.T
rear = pool[np.argsort(pool[:,1])[:2]]
assert rear[0,0]>0>rear[1,0]
reference = [portals[i] for i in (0,2,7,9)]+[[u,.09,v] for u,v in rear]
marks = np.array(study['farPortals']+study['farPoolBase'])
prior = np.array([-.7,1.85,-103,-.05,-.017,476,.02])
b = least_squares(lambda p:np.r_[((marks-project(p,reference))/np.array([1.5]*4+[3]*2)[:,None]).ravel(),
                  (p-prior)/[4,.40,6,.19,.06,44,.04]],prior).x
show(b,reference,marks)
for depth in [-2.4,2.6]:
    print('glass at',depth,lateral(b,study['farGlassX'],4.6,depth).round(2))
    print('outer bays at',depth,lateral(b,study['farEndsX'],5.5,depth).round(2))
# A single metres-per-pixel factor gives different heights at the two
# ends of this wide view. Intersect each ray with the vertical wall.
along = (rear[1]-rear[0])/np.linalg.norm(rear[1]-rear[0])
outward = np.array([-along[1],along[0]])
mid = rear.mean(axis=0)


def front(xy):
    eye,d,r,down,f = camera(b)
    u,t = ((np.asarray(xy)-centre)/f).T
    rays = d+np.outer(u,r)+np.outer(t,down)
    distance = (mid-eye[[0,2]])@outward / (rays[:,[0,2]]@outward)
    hit = eye+distance[:,None]*rays
    return np.stack([(hit[:,[0,2]]-mid)@along,hit[:,1]],axis=1)


for key in ('farPoolBase','farPoolRim','farNotice','farPlinth'):
    print(key,front(study[key]).round(3))
# Measure consecutive vertical joints away from the sign on each side.
left,right = np.split(front(study['farJoints'])[:,0],[4])
# With the nearest integer number of courses across the hidden area,
# estimate both the pitch and the offset of the joints from centre.
shaft = round((right[0]-left[-1])/np.mean(np.r_[np.diff(left),np.diff(right)]))
indices = np.r_[np.arange(-4,0),np.arange(5)+shaft-1]
width,shift = np.polyfit(indices,np.r_[left,right],1)
print('joints pitch, offset, max residual',width.round(3),shift.round(3),
      np.abs(indices*width+shift-np.r_[left,right]).max().round(3))
print('block spacing and count estimate',round(width,3),
      round(np.linalg.norm(rear[1]-rear[0])/width,2))
for key in ('farBand','farDrain'):
    distance = (ground(b,study[key],.07)-mid)@outward
    print(key,distance.round(3),'median',round(np.median(distance),3))

# The longer return of a thick pier is visible through the slot. Read
# the edge on the campus side, where it meets the horizontal soffit.
ends = np.array(study['farEdgesX'])
measured = np.array([lateral(b,row,4.6,-1.919) for row in ends])
print('inner face in metres',measured.round(2))
baseline = np.array([49.30,48,46.4,43.225,42.6,37.6,35.34])
for offset in (0.,.5):
    points = [[s*x+offset,4.6,-1.919] for s in (1,-1) for x in baseline]
    dx = project(b,points)[:,0]-ends.ravel()
    print('offset, mean, max before limiting the end cap',offset,
          np.abs(dx).mean().round(2),np.abs(dx).max().round(2))
