"""Telephoto view from the opposite bank of Mingyuan Lake (SCU 40394).

Use only control points already seen from other views. The new roof,
tree row and glass wall are intentionally excluded from the camera fit.
"""
import json
from math import atan2, cos, sin, radians, tan
from pathlib import Path

import numpy as np
import shapely as sh
from scipy.optimize import least_squares

from fit_library import world
from fit_library_garden import axes

root=Path(__file__).resolve().parents[2]
study=json.loads((root/'data/library-north-study.json').read_text())
size=np.array(study['size'])
layout=json.loads((root/'public/data/layout.json').read_text())
rings=next(g['plan'] for g in layout['areas'] if g['id']=='r9454822')
theta=atan2(60.63,62.72)


def local(x,y,z):
    dx,dz=x+107.5,z-88.225
    return np.array([dx*cos(theta)-dz*sin(theta),y,dz*cos(theta)+dx*sin(theta)])


lake=sh.Polygon([local(x,0,z)[[0,2]] for x,z in rings[0]])


def project(cam,p,image=size):
    aim,right,down=axes(cam)
    k=np.asarray(p)-cam[:3]
    delta=np.array([right@k,down@k])
    return (image+image[1]*delta/(k@aim)/tan(radians(cam[3]*.5)))*.5


def shore(c):
    # Intersect a horizontal section through the optical axis with
    # the mapped lake. Distances to both banks help bound zoom.
    eye=c[[0,2]]
    along=axes(c)[0][[0,2]]
    section=sh.LineString([eye-170*along,eye+445*along]).intersection(lake)
    points=max(sh.get_parts(section),key=lambda s:s.length).coords
    if len(points)<2:return 1000,1000
    a,b=np.array(points)
    return (a-eye)@along,project(c,(b[0],-2.1,b[1]))[1]


def controls(c):
    return np.array([project(c,p)-mark for p,mark in study['controls'].values()])


def pose():
    def loss(c):
        d,y=shore(c)
        return np.r_[controls(c).ravel(),(d-study['shore'][0])*4,
                     (y-study['shore'][1])*1.8,(c[1]-2.3)*4]
    # Of several similar fits, keep the position over the dry shelf
    # about 1.62 m above the modelled grass. The water surface is lower.
    start=[-148,2.,-375,11.94,1.16,0.]
    bounds=([-275,.01,-517,6,.61,-.12],[-80,14,-262,18,1.49,.14])
    return least_squares(loss,start,x_scale=[25,1,35,1,.013,.004],bounds=bounds,
                         loss='soft_l1',f_scale=6).x


if __name__=='__main__':
    c=pose()
    errors=np.linalg.norm(controls(c),axis=1)
    print(study['view'],world(*c[:3]),world(*(c[:3]+axes(c)[0]*334)),round(c[3],6))
    print('controls, mean and max',len(errors),round(errors.mean(),2),round(errors.max(),2))
    print('shore distance (m) and water line (px)',np.round(shore(c),2))
