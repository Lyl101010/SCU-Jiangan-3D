"""Jiang'an library seen from the northeast, SCU photograph 37484.

A pinhole camera with an estimated centre, no lens correction and no
roll. Use already fixed roof and podium marks and the facing building
to estimate a pose. Back-project other measurements to plausible
u offsets. These estimates do not determine depth from a single view.
"""
import json
from math import cos, sin, radians, tan
from pathlib import Path

import numpy as np
from scipy.optimize import least_squares

from fit_library import world

study=json.loads((Path(__file__).resolve().parents[2]/'data/library-east-study.json').read_text())
anchors=study['anchors']
center=np.array(study['size'])*.5

def basis(cam):
    u,y,v,fov,a,b=cam
    right=np.array([-sin(a),0,cos(a)])
    aim=np.array([cos(b)*cos(a),sin(b),cos(b)*sin(a)])
    down=np.cross(aim,right)
    f=center[1]/tan(radians(fov/2))
    return aim,right,down,f

def project(cam,p):
    aim,right,down,f=basis(cam)
    d=np.array(p)-cam[:3]
    return center+f*np.array([d@right,d@down])/(d@aim)

def unproject(cam,px,u=26.15):
    aim,right,down,f=basis(cam)
    dx,dy=(np.array(px)-center)/f
    ray=aim+right*dx+down*dy
    return cam[:3]+ray*(u-cam[0])/ray[0]

def on_ground(cam,px,height=.074):
    aim,right,down,f=basis(cam)
    dx,dy=(np.array(px)-center)/f
    ray=aim+right*dx+down*dy
    return cam[:3]+ray*(height-cam[1])/ray[1]


def controls(c):
    # Anchor to the already fitted rod, pointed rim, outer stone corner
    # and plaza atrium. Use weaker constraints on the slot height and
    # the estimated camera site outside Shuiming's northwest edge.
    marks=dict(rod=(-5.04,39.685,-29.43),fin=(-5.04,37,-29.22),
               frontWall=(26.15,25.7,-19.30),monitor1=(3.26,29.69,-18.97))
    wall=project(c,(26.15,25.70,-48.5))[1]
    slot=project(c,(26.2,1.65,-20.46))[1]
    return np.r_[np.array([project(c,v)-anchors[k] for k,v in marks.items()]).ravel(),
                 wall-anchors['edge'][1],(slot-anchors['slotBase'][1])*.6,(c[0]-123.25)*5,(c[1]-20.7)*2.8,(c[2]+44.8)*2.2,c[5]*26]


def pose():
    initial=np.array([210.,14.6,-57.,18.,3.06,0.])
    bounds=([104,5,-115,7,2.8,-.08],[500,26,20,44,3.45,.08])
    return least_squares(controls,initial,bounds=bounds,loss='soft_l1',f_scale=5.).x


if __name__=='__main__':
    cam=pose()
    u,y,v,f,a,b=cam
    print(study['view'],world(u,y,v),world(u+100*cos(a),y+100*tan(b),v+100*sin(a)),round(f,4))
    for p in study['garden']['drain']:
        print('paving',p,on_ground(cam,p).round(2))
    for name,x in study['approximateU'].items():
        print(name,unproject(cam,anchors[name],x).round(3))
    for x in [26.27,27.72,28.28]:
        print('rows at',x,np.array([unproject(cam,[625,z],x)[1] for z in study['rows']]).round(2))
    for key,x in [('lowBars',27.72),('highBars',28.28)]:
        print(key,np.array([unproject(cam,[px,sum(study[key[:-1]+'Rows'])*.5],x)[2] for px in study[key]]).round(2))
