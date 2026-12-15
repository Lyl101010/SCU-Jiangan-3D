"""Estimate the library's southwest elevation using two views.

The station drawing is in the same local metres as src/model/library.ts.
No image or camera metadata is required. See docs/LIBRARY.md. The fit
is constrained by OSM, the existing roof and the open path by the lake.
"""
import json
from math import sin, cos, tan, radians, atan2
from pathlib import Path

import numpy as np
from scipy.optimize import least_squares

study=json.loads((Path(__file__).resolve().parents[2]/'data/library-west-study.json').read_text())
marks=study['marks']
# Approximate prior and scale in metres. A much larger projection toward
# the lake would consume the curb. Camera positions and FOV remain free.
start=np.array([-38.34,-56.5,-38.2,22.3,19.75,1.7,-36.96,-33.55,-23.6,25.62,4.83,
                -38.32,-66.5,-63.2,27.26,-35.52,-19.96,24.5,23.6])
spread=np.array([.23,1.3,1.,1.,1.,.43,.6,.8,.63,.6,.56,.23,1.,1.2,.9,.22,.45,.95,.9])


def stations(s):
    x,far,near,hi,lo,base,glass,begin,end,head,rise,spine,wall,lip,h,slot,z,y,cut=s
    return dict(
        rod=(-5.04,39.685,-29.43), post=(-5.04,37,-29.22),
        front=(-35.8,26.85,-19.38), vent=(slot,y,z),
        face=(-28.63,24.62,-19.47), glass=(-28.63,24.62,-16.591),
        curve0=(glass,head,begin), curve1=(glass,head,end),
        pivot0=(glass,rise,begin), pivot1=(glass,rise,end),
        cut=(-35.84,cut,begin-2.17),
        near=(x,lo,near), low=(x,base,near), lip=(-35.8,lo,near+.93),
        far=(x,hi,far), base=(x,base,far),
        tower=(spine,h,lip), tower_left=(spine,h,wall), jamb=(spine,.8,lip),
        slit=(spine,h-1.19,(wall+lip)*.5), join=(-30.61,h,lip+4.24))


def project(cam,i):
    u,y,v,fov,a,b=cam
    right=np.array([-sin(a),0,cos(a)])
    aim=np.array([cos(b)*cos(a),sin(b),cos(b)*sin(a)])
    down=np.cross(aim,right)
    center=np.array(study['sources'][i]['size'])*.5
    f=center[1]/tan(radians(fov*.5))

    def point(t):
        r=np.array(t)-[u,y,v]
        return center+f*np.array([r@right,r@down])/(r@aim)

    return point


def errors(cam,i,s):
    proj=project(cam,i)
    pts=stations(s)
    return np.array([proj(pts[k])-m[i] for k,m in marks.items() if m[i] is not None])


def both(x):
    a,b,s=x[:6],x[6:12],x[12:]
    # Second image was read at double scale. Preserve those weights here.
    return np.r_[errors(a,0,s).ravel(),errors(b,1,s).ravel()*2,
                 (s-start)*4/spread,(a[1]-2.2)*4,(b[1]-1.3)*4]


def world(u,y,v):
    yaw=atan2(60.63,62.72)
    return np.round([-107.5+u*cos(yaw)+v*sin(yaw),y,88.225+v*cos(yaw)-u*sin(yaw)],3)


if __name__=='__main__':
    # Keep the low second eye in front of the planted island.
    x0=np.r_[[-120,2,12,42,-.5,-.055],[-170,1,-44,40,0,0],start]
    lo=np.r_[[-220,-1,-95,22,-1.,-.32],[-170,-.32,-120,18,-1.,-.18],start-spread*2]
    hi=np.r_[[-71,5,109,75,.5,.17],[-97,5,72,69,.7,.14],start+spread*2]
    fit=least_squares(both,x0,loss='soft_l1',f_scale=7.,bounds=(lo,hi)).x
    print('west elevation',np.round(fit[12:],3))
    for i,cam in enumerate([fit[:6],fit[6:12]]):
        u,y,v,f,a,b=cam
        print(study['sources'][i]['view'],world(u,y,v),
              world(u+100*cos(a),y+100*tan(b),v+100*sin(a)),round(f,3))
        gap=np.linalg.norm(errors(cam,i,fit[12:]),axis=1)
        print(len(gap),gap.mean().round(2),gap.max().round(2))
