"""SCU East 3, BWC article 1971, photographs 6 and 7. No images are loaded.

Fit two dorm corners and the direction of the road and roof line.
Carry two common window widths into photo 7. Hold out the upper windows.
"""
import json
from math import atan2, cos, degrees, radians, sin

import numpy as np
from scipy.optimize import least_squares

from fit_east_towers import ROOT, layout, pose, records
from pinhole import orientation

study = json.loads((ROOT / 'data/east-third-wing.json').read_text())
size = np.array(study['size'])
origin, end = np.asarray(records[study['building']]['plan'][0])[[0, 7]]
u = (end - origin) / np.linalg.norm(end - origin)
v = np.array([u[1], -u[0]])
basis = np.column_stack([u, v])
road = next(w for w in layout['ways'] if w['id'] == study['road'])
# Allow for cropping and the approximate width of the camera's APS-C sensor.
focal = size[0] * 40 / 22.3
normal_yaw = atan2(-v[0], v[1])


def xyz(q, height):
    return np.array([q[0], height, q[1]])


def camera(params):
    a, b, h, yaw, pitch, roll, f = params[:7]
    eye = origin + basis @ [a, b]
    cam = np.r_[xyz(eye, h), f, normal_yaw + radians(yaw), radians(pitch)]
    c, s = cos(radians(roll)), sin(radians(roll))
    axes = orientation(cam) @ np.array([[c, s, 0.], [-s, c, 0.], [0., 0., 1.]])
    return cam, axes


def pixel(view, point):
    cam, axes = view
    local = (point - cam[:3]) @ axes
    return size / 2 + cam[3] * local[:2] / local[2]


def on_wall(view, mark, depth=0, side=None):
    cam, axes = view
    ray = axes @ np.r_[np.asarray(mark) - size / 2, cam[3]]
    start = (cam[[0, 2]] - origin) @ basis
    du, dv = ray[[0, 2]] @ basis
    if side is not None:
        t = (side - start[0]) / du
        return np.array([-start[1] - dv*t, cam[1] + ray[1]*t])
    t = (depth - start[1]) / dv
    return np.array([start[0] + du*t, cam[1] + ray[1]*t])


def distance(line, mark):
    direction = line[1] - line[0]
    return (mark - line[0]) @ [direction[1], -direction[0]] / np.linalg.norm(direction)


def residual(params, eye, height_scale, width_scale):
    # Pixel and metre scales are approximate weights, not survey uncertainties.
    view = camera(params)
    errors = []
    for key, index, x, y in study['corners']:
        point = records[key]['plan'][0][index]
        line = [pixel(view, xyz(point, h)) for h in (5, 18)]
        errors.append(distance(line, [x, y]) / 17)
    for side, marks in zip((1, -1), study['curbs']):
        # Two points on the extension of a curb. Pick both in front of the lens.
        start, end = np.asarray(road['path'])
        line = [pixel(view, xyz(start + k*(end-start) + u*side*params[-1]/2, 0))
                for k in (-.3, .3)]
        errors.extend(distance(line, mark)/3 for mark in marks)
    first, last = study['eave']
    _, height = on_wall(view, first)
    b, _ = on_wall(view, last)
    eave = pixel(view, xyz(origin + b*u, height))
    errors.append((eave[1] - last[1]) / 1.5)
    errors.extend([(params[6] - focal)/65, (params[2] - eye)/height_scale,
                   (params[7] - road['width'])/width_scale, params[5]/.8])
    return errors


def fit(eye=1.57, height_scale=.21, width_scale=2.5):
    start = [1, 104, 1.6, -7, -3.5, -.15, focal, 7.5]
    return least_squares(residual, start, args=(eye, height_scale, width_scale), x_scale='jac').x


oblique = study['oblique']
focal7 = size[0] * 37 / 22.3


def residual7(params, use_corners=True):
    # The approximate location is in the open space facing the dining hall.
    # Read the roof slope and shared opening positions, then back-project
    # all visible upper windows without constraining the height of this bar.
    a, b, h, _, _, roll, f = params
    view = camera(params)
    errors = [(f - focal7)/72, (h - 1.6)/.22, roll, (a - 1)/12, (b - 116)/14]
    if use_corners:
        for (key, i, x, y), scale in zip(oblique['corners'], [42, 21]):
            point = records[key]['plan'][0][i]
            line = [pixel(view, xyz(point, height)) for height in (5, 18)]
            errors.append(distance(line, [x, y])/scale)
    for pos, x, y in oblique['common']:
        delta = pixel(view, xyz(origin + pos*u + .049*v, 8.88)) - [x, y]
        errors.extend(delta / [2.5, 1.5])
    first, last = oblique['eave']
    _, height = on_wall(view, first)
    b, _ = on_wall(view, last)
    errors.append((pixel(view, xyz(origin + b*u, height))[1] - last[1])/2)
    errors.append((height - 10.17)/.28)
    return errors


def fit7(use_corners=True):
    start = [11, 122, 1.64, -31, -6, 0, focal7]
    bounds = ([-15, 87, .9, -80, -26, -4, focal7-185],
              [20, 149, 2.8, 8, 10, 4, focal7+180])
    return least_squares(residual7, start, args=(use_corners,), bounds=bounds, x_scale='jac').x


if __name__ == '__main__':
    for name, args in [('base', ()), ('road', (1.57, .21, .15)),
                       ('low eye', (1.30, .05)), ('high eye', (1.95, .05))]:
        params = fit(*args)
        view = camera(params)
        cam = view[0]
        print(name, 'eye, aim, fov, roll', pose(cam, size), round(params[5], 4))
        print('bearing, pitch, f, visible road width',
              np.round([degrees(cam[4]) % 360, degrees(cam[5]), cam[3], params[-1]], 3))
        print('dorm perpendicular residuals (px)',
              np.round(17*np.array(residual(params, 1.57, .21, 2.5)[:2]), 2))
        for label, mark in [('roof', [784, 135]), *study['marks'].items()]:
            if label == 'returnTop':
                # Hold out the side corner. Its depth is from the footprint.
                print(label, 'predicted vs read', pixel(view, xyz(origin + 30.47*u - 7.11*v, 14.24)).round(2), mark)
                continue
            if name != 'base' and label not in ('roof', 'highLeft', 'highRight', 'awningLeft', 'awningRight'):
                continue
            print(label, 'u and height at wall (m)', on_wall(view, mark).round(2))
        if name == 'base':
            for label, mark in study['return'].items():
                # The visor projects farther from the end wall than the dark slot.
                offset = .24 if label.startswith('hood') else .109 if label == 'downpipe' else .03
                print(label, 'depth and height', on_wall(view, mark, side=30.47-offset).round(2))
        points = records['e-east-services']['plan'][0]
        print('independent footprint minimum x at 6 m',
              round(min(pixel(view, xyz(point, 6))[0] for point in points), 1))

    for use_corners in [True, False]:
        params = fit7(use_corners)
        view = camera(params)
        print('photo 7, fit corners', use_corners, 'eye, aim, fov, roll', pose(view[0], size),
              round(params[5], 4))
        print('stair and hall residuals (px)', np.round(np.array(residual7(params)[5:7])*[42, 21], 2))
        for pos, x, y in oblique['common']:
            delta = pixel(view, xyz(origin + pos*u + .049*v, 8.88)) - [x, y]
            print('common edge', pos, 'residual (px)', delta.round(2))
        for label, mark in oblique['marks'].items():
            print(label, 'u and height at wall (m)', on_wall(view, mark).round(2))
