"""Approximate the White Stone Bridge panorama with straight, level rails.
Pixel marks are local to the panorama. Assume the deck centreline and
the two sides stay parallel. Several combinations of pitch, spacing
and height fit, so the output does not establish real dimensions.
"""
from math import atan, cos, sin, degrees
from pathlib import Path
import json
import numpy as np
from scipy.optimize import least_squares

root = Path(__file__).resolve().parents[2]
data = json.loads((root/'data/white-bridge-study.json').read_text())
ways = json.loads((root/'public/data/layout.json').read_text())['ways']
b, a = np.array(next(w['path'] for w in ways if w['id'] == data['road']))
length = np.linalg.norm(b-a)
along = (b-a)/length
east = np.array([-along[1],along[0]])
end = length-.185
west_z, east_z = -10.05,13.622
centre = np.array(data['viewport'])/2
rail = np.array(data['eastCaps'])
feet = np.array(data['eastFeet'])
lines = data['longitudinal']


def basis(p):
    """Horizontal, down and forward axes. Points ordered [across, up, along]."""
    angle,pitch,f,roll = p[3:7]
    aim = np.array([sin(angle)*cos(pitch),sin(pitch),cos(angle)*cos(pitch)])
    right = np.array([cos(angle),0,-sin(angle)])
    down = np.cross(right,aim)
    return np.stack([right*cos(roll)-down*sin(roll),down*cos(roll)+right*sin(roll),aim], axis=1)


def project(p, points):
    view = np.array([p[1],p[2],end-p[0]])
    q = (np.asarray(points)-view) @ basis(p)
    return centre+p[5]*q[...,:2]/q[...,2:]


def line_error(p,z,height,marks):
    a,b = project(p,[[z,height,end],[z,height,end-p[0]+3]])
    w = b-a
    return (np.asarray(marks)-a) @ np.array([-w[1],w[0]])/np.linalg.norm(w)


def error(p,n,k,priors=True):
    d,v,y,angle,pitch,f,tilt,h,mid,white,edge,red,width,tape = p
    caps = [[east_z,h,end+(i-k)*(length-.37)/n] for i in range(len(rail))]
    lower = [[east_z-.14,.355,u] for _,_,u in caps[1:1+len(feet)]]
    out = [(project(p,caps)-rail).ravel(),
           (project(p,[west_z,h,end])-data['westEnd'])/2]
    z = dict(yellow=mid,white=white,asphalt=edge,outerLeft=red-width/2,
             lineLeft=red-tape/2,lineRight=red+tape/2,outerRight=red+width/2)
    for key,pts in lines.items():
        level = .13 if key in ('yellow','white','asphalt') else .225
        out.append(line_error(p,z[key],level,pts)/2.8)
    out.append(((project(p,lower)-feet)/4).ravel())
    if priors:
        # Weak scale estimates. The original centreline is better
        # constrained than the generic road width inferred from its class.
        out.append([(y-1.925)/.13,(f-405)/70,tilt/.013,(h-1.62)/.18,mid/.09,
                    (white-6.6)/1.25,(edge-8.55)/1.2,(east_z-.32-red-width/2)/.04,
                    (width-2.2)/.54,(tape-1.64)/.4])
    return np.concatenate(out)


def solve(n,k):
    start = [(k+1.78)*(length-.37)/n,11.25,1.94,.246,-.02,408,.008,
             1.48,0,5.6,8.4,12,2.5,1.77]
    return least_squares(error,start,args=(n,k),loss='soft_l1',max_nfev=50,x_scale='jac')


def world(q):
    x,z = a+q[2]*along+q[0]*east
    return np.round([x,q[1],z],3)


if __name__=='__main__':
    # The middle model places an intermediate post between each old pair.
    for n,k in [(50,22),(56,25),(58,26),(60,27),(64,27)]:
        r = solve(n,k)
        print(n,k,'loss',round(r.cost,2),'cap, centre, white, kerb, track, width, separation',r.x[7:].round(3))
    p = solve(56,25).x
    eye = np.array([p[1],p[2],end-p[0]])
    print('pose',p[:7].round(6),'eye',world(eye),'aim',world(eye+25*basis(p)[:,2]),
          'vfov',round(2*degrees(atan(centre[1]/p[5])),3))
    a0 = error(p,56,25,False)
    for name,gaps in [
        ('caps',np.linalg.norm(a0[:32].reshape(-1,2),axis=1)),
        ('lines',np.abs(a0[34:-10])*2.8),
        ('feet',np.linalg.norm(a0[-10:].reshape(-1,2),axis=1)*4)]:
        print(name,len(gaps),'mean/max px',round(gaps.mean(),2),round(gaps.max(),2))
    # The lamps may stand beyond the bridge. Check them independently.
    for key in ['lampBases','lampHeads']:
        print(key,data[key])
