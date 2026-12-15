"""Fit a shared eye point for three SCU panorama orientations.

Optional offline analysis. Uses hand-read image locations only. No image
assets or SciPy dependency are required for the site or the geometry tests.
"""
from pathlib import Path
import json
from math import atan, cos, degrees, sin
import numpy as np
from scipy.optimize import least_squares

ROOT = Path(__file__).resolve().parents[2]
study = json.loads((ROOT/'data/mingyuan.json').read_text())
origin = np.array([113.62, 343.66])
axis = np.array([132.20, 368.11])-origin
axis /= np.linalg.norm(axis)
side = np.array([-axis[1], axis[0]])
centre = np.array(study['viewport'])/2


def marks(p):
    l, r, start, end, h, a, b, depth, rim = p
    w = 30.71
    two, six, eight = [h+j*(37.6-.99-h)/10 for j in [2, 6, 8]]
    cut = .24+12*(w-.48)/16
    return dict(topRight=[w,37.6,0], topLeft=[0,37.6,0],
                cutTopOuter=[w,eight,0], cutTopInner=[cut,eight,0],
                cutBaseInner=[cut,six,0], cutBaseOuter=[w,six,0], levelSix=[0,six,0],
                lobbyTopLeft=[0,two,0], lobbyTopRight=[w/2,two,0],
                lobbyLeft=[0,h,0], lobbyRight=[w/2,h,0],
                baseRight=[w,h,0], groundRight=[w,0,0],
                canopyLeft=[a,rim,depth], canopyRight=[b,rim,depth],
                stairFootLeft=[l,.07,end], stairFootRight=[r,.07,end],
                stairHeadLeft=[l,h,start], stairHeadRight=[r,h,start],
                doorOneLeft=[3.1,4.22,.046], doorOneRight=[6.94,4.22,.046],
                doorTwoLeft=[8.82,4.22,.046], doorTwoRight=[12.66,4.22,.046])


def orientation(x, i):
    yaw, pitch = x[4+2*i:6+2*i]
    right = np.array([cos(yaw), 0, sin(yaw)])
    up = np.array([-sin(yaw)*sin(pitch), cos(pitch), cos(yaw)*sin(pitch)])
    facing = np.cross(up, right)
    return np.stack([right, -up, facing], axis=1)


def residuals(x, i):
    ref = study['marks']
    model = marks(x[10:])
    keys = [k for k in ref if ref[k][i]]
    d = (np.array([model[k] for k in keys])-x[:3]) @ orientation(x, i)
    return centre+x[3]*d[:,:2]/d[:,2:]-np.array([ref[k][i] for k in keys])


def loss(x):
    l, r, start, end, h, a, b, depth, rim = x[10:]
    # Weak priors stop a two-dimensional view drifting to unrealistic
    # stairs or camera height. They are intentionally not survey values.
    priors = [(x[1]-2)*8, (h-1.72)*36, (l+1.1)*4, (r-14.05)*4,
              (end-start-4.2)*7, (start-2.7)*3, (depth-5.7)*4,
              (a-1.62)*3, (b-14.35)*3, (rim-6.62)*4]
    return np.concatenate([*(residuals(x,i).ravel() for i in range(3)), priors])


def xyz(v):
    x, z = origin+axis*v[0]+side*v[2]
    return np.round([x,v[1],z],4).tolist()


if __name__ == '__main__':
    guess = [8,1.8,19,286,.05,.22,.07,.92,-.45,-.45,
             -.9,13.1,3.8,8.0,1.87,1.4,14.2,5.8,6.88]
    fit = least_squares(loss, guess, loss='soft_l1', f_scale=5.)
    assert fit.success
    x = fit.x
    print('Eye and vertical FOV', xyz(x[:3]), degrees(2*atan(centre[1]/x[3])))
    print('Stair limits and height, canopy limits, depth and height', x[10:].round(3))
    for i, label in enumerate(study['views']):
        errors = np.linalg.norm(residuals(x,i),axis=1)
        target = xyz(x[:3]+12*orientation(x,i)[:,2])
        print(label, target, 'marks / mean / max px', len(errors),
              round(errors.mean(),2), round(errors.max(),2))
