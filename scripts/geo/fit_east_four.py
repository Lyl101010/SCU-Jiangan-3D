"""Relative pose for the labelled East 4 entrance. No photo files required."""
import json
from math import atan, cos, degrees, sin, tan

import numpy as np
from scipy.optimize import least_squares

from fit_east_towers import ROOT, a, court, four

study = json.loads((ROOT/'data/east-four-door.json').read_text())
centre = np.array(study['size'])/2
assert study['building'] == four['id'] and study['edge'] == 3
step = (np.linalg.norm(a[4]-a[3])-2.46)/5.5
anchors = [1.411*step, 1.548*step, 1.761*step, 2.208*step+2.46, 2*step+1.23]


def axes(cam):
    axis, y, z, yaw, pitch, roll, _ = cam
    x = np.array([cos(yaw), 0, sin(yaw)])
    h = np.array([-sin(yaw)*sin(pitch), cos(pitch), cos(yaw)*sin(pitch)])
    basis = np.stack([cos(roll)*x+sin(roll)*h, sin(roll)*x-cos(roll)*h, np.cross(h, x)], axis=1)
    return np.array([axis-z*tan(yaw), y, z]), basis


def project_back(cam, pixel, depth=0):
    eye, basis = axes(cam)
    d = basis @ np.r_[np.array(pixel)-centre, cam[6]]
    return eye+(depth-eye[2])*d/d[2]


def residual(cam, count):
    def read(p):
        return project_back(cam, p)
    # At the wall about 100 px correspond to a metre. The weights are
    # rough reading tolerances. The EXIF gives 33 mm on a Canon EOS 7D.
    costs = [(read([x, y])[0]-u)*100/e
             for u, (x, y, e) in zip(anchors[:count], study['centres'][:count])]
    for key, i, scale in [('uprights', 0, 3.5), ('levels', 1, 3)]:
        costs.extend((read(s[:2])[i]-read(s[2:])[i])*100/scale for s in study[key])
    costs.extend((project_back(cam, [x, y], v)[1]-h)/.045 for x, y, h, v in study['floor'])
    return costs + [(cam[6]-1296*33/22.3)/65, (cam[1]-1.65)/.13, cam[5]/.025]


if __name__ == '__main__':
    for count in (5, 4):
        cam = least_squares(residual, [17.25, 1.7, 18, .23, .016, -.012, 1918], args=(count,)).x
        eye, basis = axes(cam)
        aim = eye+50*basis[:, 2]
        def world(p):
            x, z = court(p[0], p[2])
            return [x, p[1], z]
        fov = degrees(2*atan(centre[1]/cam[6]))
        print(count, 'controls, eye, aim, vertical fov, roll', np.round([*world(eye), *world(aim), fov, degrees(cam[5])], 6))
        for d in (.19, .39, .59):
            left, right = [project_back(cam, p, d)[0] for p in study['door'][:2]]
            print('glass depth, axis, width', d, np.round([(left+right)/2, right-left], 3))
        for key, depth in [('plaque', .05), ('arms', 2.05), ('trees', 3.6), ('mullions', -3.015)]:
            print(key, np.round([project_back(cam, p, depth)[:2] for p in study[key]], 3))
        for p, depth in zip(study['stair'], [0, 0, -3.05]):
            print('stair', depth, np.round(project_back(cam, p, depth)[:2], 3))
