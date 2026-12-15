"""Fit three independent cameras to one Qiming A and theatre model.

Optional offline reconstruction from manually identified features of SCU
photographs. No photograph is required to run this or to build the site.
The map corners, water level and the six storeys stay fixed. A short bay is
visible next to the yellow return, followed by 37 full-width windows.
"""
from pathlib import Path
from math import atan, cos, sin, degrees
import argparse
import json

import numpy as np
from scipy.optimize import least_squares

root = Path(__file__).resolve().parents[2]
references = json.loads((root / 'data/qiming.json').read_text())
origin = np.array([-62.49, 197.81])
axis = np.array([-110.65, 79.89])
axis /= np.linalg.norm(axis)
side = np.array([-axis[1], axis[0]])
initial = [5.7, .41, 15.88, -1.12, 15.1, 7.38, 15.56, 4.09, 142.8, 155.2, 12., 15.25]


water_level = -2.1


def features(params, level=water_level):
    start, width, head, recess, top, deck, bend, low, left, right, back, front = params
    end, height = 136.48, 26.08
    wall = .02
    a, b, k, d = 136.94, 161.47, 22.06, 23.08
    notch = np.array([9.08, -23.13]) * (1-width) + np.array([0, recess]) * width

    def u(i):
        return start + (end-start)*i/37.5

    marks = dict(
        corner=[0,height,recess], low=[0,.08,recess], rear=[9.08,height,-23.13],
        rearDrop=[9.08,head,-23.13], inset=[notch[0],head,notch[1]],
        lowInset=[notch[0],.08,notch[1]], crown=[start,height,recess],
        edge=[start,height,wall], foot=[start,4.2,wall],
        ledgeLeft=[u(6.5),20.44,wall], ledgeRight=[u(10.5),20.44,wall],
        holeFoot=[u(6.5),13.52,wall], holeEnd=[u(10.5),13.52,wall],
        split=[u(16),16.87,wall], tiles=[u(17.5),12.84,wall],
        redEnd=[u(36),12.84,wall], tail=[end,height,wall], last=[end,16.87,wall],
        endFoot=[end,.2,wall], hall=[a,top,d], bottom=[a,deck,k],
        upstream=[a,top,-1.65], downstream=[a,low,-1.65],
        far=[b,top,d], farBase=[b,deck,k], farRear=[b,top,-1.65], farFoot=[b,low,-1.65])
    for i, (x, v) in enumerate([(left,front),(left,back),(right,front),(right,back)], 1):
        y = low + min(1, (v+1.65)/(bend+1.65))*(deck-low)
        marks['column'+str(i)] = [x,level,v]
        marks['cap'+str(i)] = [x,y-.33,v]
    return marks


def world(p):
    x, z = origin + axis*p[0] + side*p[2]
    return np.array([x,p[1],z])


def orientation(x):
    yaw, pitch = x[4:6]
    horizontal = np.array([cos(yaw), 0, sin(yaw)])
    vertical = np.array([-sin(yaw)*sin(pitch), cos(pitch), cos(yaw)*sin(pitch)])
    return np.stack([horizontal,-vertical,np.cross(vertical,horizontal)], axis=1)


def residuals(cam, ref, shape):
    actual = ref['marks']
    p = (np.array([shape[k] for k in actual]) - cam[:3]) @ orientation(cam)
    pixels = np.array(ref['viewport'])/2 + cam[3]*p[:,:2]/p[:,2:]
    return pixels - np.array(list(actual.values()))


def openings(c, ref, wall):
    """Back-project selected small window centres and diagonal extents."""
    center = np.array(ref['viewport'])/2

    def hit(xy):
        line = orientation(c) @ np.r_[(xy-center)/c[3], 1.]
        return c[:3] + line*(wall-c[0])/line[0]

    for x, y, w, h in ref['slots']:
        xy = np.array([x,y])
        half = np.array([w,h])*.5
        m = hit(xy)
        size = np.abs(hit(xy+half)-hit(xy-half))
        yield [m[2],m[1],size[2],size[1]]


def loss(p, level=water_level):
    cameras = p[:18].reshape(3,6)
    marks = features(p[18:], level)
    diff = [residuals(c, r, marks).ravel() for c, r in zip(cameras, references.values())]
    # Weak regularisation only. The bridge photo should be on the southern
    # deck, not out on the water, and the plaza camera about head height.
    x, y, z = world(cameras[2,:3])
    across = (x+121.7+4*(z-184.3))/np.sqrt(17)
    priors = [(cameras[0,1]-1.72)*10, (cameras[1,1]-3.6)*3, (y-1.8)*14,
              (across-10.9)*4, (cameras[2,3]-820)/77]
    weights = [3.,67.,4.,2.5,3.,3.,1.6,2.6,.7,.7,.7,.7]
    return np.concatenate(diff + [(np.array(initial)-p[18:])*weights, priors])


def mirror_residuals(fit, level):
    """Reflection marks are intentionally left out of the least-squares fit."""
    image = references['hall']
    points = features(fit.x[18:], level)
    virtual = {k:[x, 2*level-y, z] for k,(x,y,z) in points.items()}
    ref = dict(marks=image['reflections'], viewport=image['viewport'])
    return np.linalg.norm(residuals(fit.x[6:12], ref, virtual), axis=1)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--levels', action='store_true', help='Repeat with alternative lake levels.')
    options = parser.parse_args()
    guess = [-50,1.6,33,840,1.1,.206, 253,4.72,85,1028,-1.14,.077,
             88,1.86,53,1030,1.16,.12, *initial]
    if options.levels:
        print('Level, robust cost, mean reflection error in px')
        for level in [-.6,-1.2,-1.5,-1.8,-2.1,-2.4,-2.7,-3.0]:
            f = least_squares(loss, guess, args=(level,), loss='soft_l1', f_scale=5.)
            assert f.success
            print(level, round(f.cost,2), round(mirror_residuals(f, level).mean(),2))
    fit = least_squares(loss, guess, loss='soft_l1', f_scale=5.)
    assert fit.success
    print('Entrance start, notch fraction, head and corner depth', fit.x[18:22].round(4))
    print('Roof, deck, bend, shallow end', fit.x[22:26].round(4))
    print('Column axes (u, u, v, v)', fit.x[26:].round(4))
    print('Level, reflection mean and max px', water_level,
          round(mirror_residuals(fit, water_level).mean(),2),
          round(mirror_residuals(fit, water_level).max(),2))
    for (key, ref), cam in zip(references.items(), fit.x[:18].reshape(3,6)):
        fov = degrees(2*atan(ref['viewport'][1]/(2*cam[3])))
        error = np.linalg.norm(residuals(cam, ref, features(fit.x[18:])), axis=1)
        print(key, 'eye', world(cam[:3]).round(4),
              'aim', world(cam[:3]+dict(qiming=108,hall=180,hallGlass=90)[key]*orientation(cam)[:,2]).round(4),
              'fov', round(fov,4), 'marks, mean and max px', len(error),
              round(error.mean(),2), round(error.max(),2))
        if 'slots' in ref:
            slots = openings(cam, ref, 136.94 if key=='hallGlass' else 161.47)
            print('Slots, projected depth, height and diagonal spans', np.round(list(slots),2))
