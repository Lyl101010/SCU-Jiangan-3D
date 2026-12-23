"""Reproject individual rooftop covers in SCU's library frame.

Input is a small set of manual readings, no image downloads. The garden
camera uses wall bases, planes and walk edges independently of the roof.
One view constrains position only after a height has been assumed.
"""
from pathlib import Path
import argparse
import json

import numpy as np
from scipy.optimize import least_squares

from fit_library_garden import axes, center, errors, pose, unproject

root = Path(__file__).resolve().parents[2] / 'data'
study = json.loads((root / 'library-covers-study.json').read_text())
covers = json.loads((root / 'library-covers.json').read_text())
camera = pose()


def project(points):
    forward, right, down = axes(camera)
    delta = np.reshape(points, (-1,3)) - camera[:3]
    return center + camera[3] * (delta @ np.stack([right,down],axis=1)) / (delta @ forward)[:,None]


def corners(key, spec):
    x,z,y,w,d = spec
    a,b = x-w/2,z-d/2
    points = np.array([[a,y,b],[a,y,b+d],[a+w,y,b+d],[a+w,y,b]])
    return points[[0,3,2]] if key == 'blue' else points


def edges(ends):
    # Project a vertical line up from the estimated foot. Report any
    # remaining discrepancy perpendicular to it, not just its height.
    x,y,u,v = ends
    a,b = unproject([[u,v]],camera,study['deck'])[0]
    fit = least_squares(lambda h: (project([a,h[0],b])-[x,y]).ravel(),[28])
    return [round(fit.x[0],2),round(np.linalg.norm(fit.fun),2)]


def residual(key, spec):
    return project(corners(key,spec))-study['tops'][key]


def surface(key, height):
    # A different height gives another admissible centre. Fit an
    # axis-aligned top at that elevation using the visible corners.
    xy = unproject(study['tops'][key],camera,height)
    start = np.r_[xy.mean(axis=0),np.ptp(xy,axis=0)]
    def at(x):
        return [x[0],x[1],height,x[2],x[3]]
    def err(x):
        return residual(key,at(x)).ravel()
    return np.array(at(least_squares(err,start,loss='soft_l1',f_scale=1.1).x))


def sample(path):
    # The opposite pad is a control from the old symmetrical model.
    # Mixing sky reflections with covers prevents inferring a fabric.
    from PIL import Image
    picture = np.asarray(Image.open(path).convert('RGB'))
    assert tuple(reversed(picture.shape[:2])) == tuple(study['size'])
    a,b = np.meshgrid(np.linspace(.15,.85,21),np.linspace(.18,.82,17))
    s,t = a.ravel()[:,None],b.ravel()[:,None]
    for key,values in {**covers,'opposite':study['opposite']}.items():
        q = project(corners('',values))
        grid = ((1-s)*q[0]+s*q[1])*(1-t)+((1-s)*q[3]+s*q[2])*t
        x,y = np.rint(grid).astype(int).T
        print(key,'median RGB',np.median(picture[y,x],axis=0).astype(int))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--reference',type=Path,help='Existing local 1610×1080 viewer frame')
    args = parser.parse_args()
    err = np.linalg.norm(errors(camera),axis=1)
    print('Camera references',len(err),'mean / max px',err.mean().round(2),err.max().round(2))
    for key,rows in study['edges'].items():
        print(key,'top estimate m / residual px',np.array(list(map(edges,rows))).tolist())
    for key,h in study['heightGuide'].items():
        mid = surface(key,h)
        shifts = [np.linalg.norm(mid[:2]-surface(key,h+s)[:2]) for s in [-.5,.5]]
        print(key,'u, v, top, width, depth',mid.round(2),
              'centre shift at ±0.5 m',round(max(shifts),2))
    for name,table in [('original',study['baseline']),('model',covers)]:
        total = []
        for key,values in table.items():
            diff = np.linalg.norm(residual(key,values),axis=1)
            print(name,key,'mean / max px',diff.mean().round(2),diff.max().round(2))
            total.extend(diff)
        print(name,len(total),'mean / max px',np.mean(total).round(3),np.max(total).round(3))
    x,z,h,w,d = covers['pair']
    ends = project([[x+w/2,h,z],[x-w/2,h,z]])
    print('Centre joint px',ends.round(2).tolist(),
          'offsets',np.linalg.norm(ends-study['seam'],axis=1).round(2))
    if args.reference:
        sample(args.reference)
