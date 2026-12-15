"""Estimate the recessed stair and arcade from an SCU panorama.

SCU position service, 江安 → 生活之旅 → 美食广场, looking at the third block.
The pairs are screen readings inside the panorama, 1288 x 864. This is
a single-view fit with a scale prior, not a metric survey of the building.
"""
import json
from math import atan, cos, pi, sin, tan
from pathlib import Path
import numpy as np
from scipy.optimize import least_squares

root = Path(__file__).resolve().parents[2]
data = json.loads((root/'public/data/layout.json').read_text())
ring = np.array(next(b for b in data['buildings'] if b['id'] == 'w599589114')['plan'][0])
center = ring[20:22].mean(axis=0)
along = ring[21]-ring[20]
along /= np.linalg.norm(along)
axes = np.array([along, [-along[1], along[0]]]).T
street = np.array([[cos(.605),sin(.605)],[-sin(.605),cos(.605)]])
outer = [[(177,603),(229,399),(233,341),(265,242)],
         [(1114,579),(1064,398),(1048,348),(1012,252)]]
inner = [[(578,590),(584,399),(584,252),(573,118)],
         [(761,588),(744,399),(740,253),(753,121)]]


def project(cam, x, y, z):
    u,d,h,f,yaw,pitch = cam[:6]
    a = (x-u)*cos(yaw)-(d-z)*sin(yaw)
    w = (d-z)*cos(yaw)+(x-u)*sin(yaw)
    return np.array([644+f*a/(w*cos(pitch)+(y-h)*sin(pitch)),
                     432-f*(cos(pitch)*(y-h)-w*sin(pitch))/(w*cos(pitch)+(y-h)*sin(pitch))])


def near_ground(cam,x,y,h=.12):
    u,d,eye,f,yaw,pitch = cam[:6]
    dx,dy = (x-644)/f,(432-y)/f
    w = (h-eye)/(sin(pitch)+cos(pitch)*dy)
    dz = cos(pitch)-sin(pitch)*dy
    return [u,d]+w*np.array([dx*cos(yaw)+dz*sin(yaw),dx*sin(yaw)-dz*cos(yaw)])


def marks(cam):
    half,top,lip,axis,left,right,x0,x1 = cam[6:]
    # Lower corners, parapet and underside of the colonnade. Heights
    # follow the existing second floor along the rest of the four blocks.
    for x,z,screen in [(x0,left,outer[0]),(x1,right,outer[1])]:
        for h,xy in zip([.12,4.13,5.37,7.82],screen):
            yield (x,h,z),xy
    for s,screen in zip([-1,1],inner):
        for (h,dx,z),xy in zip([(.12,0,2.19),(4.13,0,2.19),(7.82,0,2.19),(top,.25,lip)],screen):
            yield (axis+s*(half+dx),h,z),xy


def residual(cam):
    screen = np.concatenate([project(cam,*p)-xy for p,xy in marks(cam)])
    # Weak constraints based on the surrounding arcade and previous pose.
    delta = cam[[2,3,6,7,8,9,10,11,12,13]]-[2.14,454,1.8,10.25,2.77,0,2.9,1.72,-10.42,11.4]
    return np.r_[screen,delta/[.032,16,.057,.113,.076,.08,.075,.075,.129,.13]]


if __name__ == '__main__':
    start = [0,13,2.1,442,0,.18,1.81,10.25,2.77,0,2.9,1.72,-10.42,11.4]
    cam = least_squares(residual,start).x
    u,d,h,f,yaw,pitch = cam[:6]
    pt = center+axes@[u,d]
    aim = pt+axes@[30*sin(yaw),-30*cos(yaw)]
    print('View',np.round([pt[0],h,pt[1],aim[0],h+30*tan(pitch),aim[1],360*atan(432/f)/pi],3))
    print('Arcade',np.round(cam[6:],3))
    err = np.linalg.norm(residual(cam)[:32].reshape(-1,2),axis=1)
    print('Projection (pixels)',len(err),round(err.mean(),2),round(err.max(),2))
    # The light and the parked vehicles are not in the fit. Predict
    # the lamp top from its foot and the previous lamp model.
    for pixel in [(843,645),(911,587),(966,586)]:
        x,z = near_ground(cam,*pixel)
        uv = (center+axes@[x,z]-[-739.53,423.75])@street
        print(pixel,'local',np.round([x,z],3),'street',np.round(uv,3))
        if pixel[0]==843:
            top = project(cam,x,4.63,z)
            print('Lamp',np.round(top,2),'error',round(np.linalg.norm(top-[809,331]),2))
            assert np.linalg.norm(top-[809,331])<9
