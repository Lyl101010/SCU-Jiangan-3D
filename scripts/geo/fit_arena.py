"""Estimate the arena's column positions and levels from the SCU panorama.

Preserve the ellipse fitted from OSM and solve for the position along the
ellipse of each visible pier. Exclude occluded intersections and evaluate
the independent canopy and stair observations separately.
"""
import json
from math import atan, cos, degrees, sin
from pathlib import Path

import numpy as np
from scipy.optimize import least_squares
from pinhole import orientation

ref = json.loads((Path(__file__).resolve().parents[2]/'data/arena.json').read_text())
observed = np.array(list(ref['posts'].values()))
visible = np.ones(observed.shape[:2],dtype=bool)
for i,key in enumerate(ref['posts']):
    visible[i,ref['exclude'].get(key,[])] = False

# Respect the map outline even where apparent locations in the panorama
# disagree. The 12 OSM vertices are map observations, not a field survey.
radii = np.array([37.864,48.956])
levels = np.array([3.4,5.32,8.5,11.7,15.2,18.42,20.])
angles = np.array([-.62,-.32,-.02,.28,.58])
projection = np.array([.32,.32,.32,.32,.32,.32,.28,.33])


def world(pt):
    x,y,z = pt
    t = -2.43728
    return np.array([424.1457+x*cos(t)+z*sin(t),y,-93.3143+z*cos(t)-x*sin(t)])


def project(cam,xyz):
    v = (np.asarray(xyz)-cam[:3]) @ orientation(cam)
    return v[...,:2]*cam[3]/v[...,2:]+np.array(ref['viewport'])/2


def errors(cam,rows,poles):
    pts = np.array([np.stack([(radii[0]+d)*np.sin(poles),0*poles+y,
                              (radii[1]+d)*np.cos(poles)],axis=1)
                    for y,d in zip([.094,*rows],projection)])
    return (project(cam,pts)-observed)[visible]


def loss(x):
    cam,rows,poles = x[:6],x[6:13],x[13:]
    delta = errors(cam,rows,poles)
    # Approximate eye level, nominal 90 degree vertical field of view and
    # an almost evenly spaced set of piers. All remain free to move.
    return np.r_[delta.ravel(),(cam[1]-1.7)*12,(cam[3]-348)*2,poles[2]*75,
                 (np.diff(poles)-.3)*170,(rows-levels)*3]


def fit():
    result = least_squares(loss,np.r_[-.5,1.7,69,348,-.2,.25,levels,angles],
                           loss='soft_l1',f_scale=6)
    if not result.success:
        raise RuntimeError(result.message)
    return result.x[:6],result.x[6:13],result.x[13:]


if __name__=='__main__':
    cam,rows,poles = fit()
    delta = np.linalg.norm(errors(cam,rows,poles),axis=1)
    print('Post angles',poles.round(5),'levels',rows.round(3))
    print('Eye',world(cam[:3]).round(4),'aim',world(cam[:3]+32*orientation(cam)[:,2]).round(4),
          'field',round(degrees(2*atan(348/cam[3])),4))
    print('Visible intersections, mean and max px',len(delta),round(delta.mean(),2),round(delta.max(),2))
    wing = ref['aux']
    controls = [wing['canopy'],wing['pierBase'],wing['pierTop'],*wing['stairs']]
    points = [[-55.465,rows[-1],51.14],[-46.5,.094,41.825],[-46.5,rows[-2],41.825],
              [-43,2.86,22.28],[-43,8.14,22.28],[-43,13.42,22.28]]
    print('Original wing positions, horizontal and vertical difference in px')
    print(np.round(project(cam,points)-controls,2))
