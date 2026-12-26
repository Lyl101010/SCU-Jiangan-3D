"""SCU 2837 images 1–2. Test relative placement of the red and grey paving.

This is a sensitivity check, not a surveyed campus boundary. The near white
corners and almost parallel long lines are assumed to form a rectangle.
Only image coordinates are used. See docs/EAST_OUTSIDE.md.
"""
import json
from pathlib import Path

import numpy as np
import shapely as sh
from scipy.optimize import least_squares

from pinhole import orientation

root = Path(__file__).resolve().parents[2]
data = json.loads((root/'public/data/layout.json').read_text())
rings = {b['id']: np.array(b['plan'][0]) for b in data['buildings']}
four = rings['w923118807'][[5, 6, 7, 0]]
six = rings['w956998276']
u = six[8]-six[7]
u /= np.linalg.norm(u)
axes = np.array([u, [-u[1], u[0]]])
campus = next(a['plan'] for a in data['areas'] if a['layer'] == 'campus')
boundary = sh.Polygon(campus[0], campus[1:])
centres = np.array([[211, 140.5], [208, 138.5]])
corners = np.array([[124, 282, 323], [57, 239, 280]])
# Paired frame or grille centres. The first item indexes the three faces of four.
ties = [(0, 105, 33, 31, 10), (1, 137, 38, 69, 18), (1, 157, 34, 93, 15),
        (1, 228, 41, 175, 27), (1, 248, 37, 198, 24), (1, 273, 36, 226, 23),
        (2, 315, 36, 271, 26)]
near = np.array([[[104.77, 227.66], [193.43, 242.39]], [[101.81, 232.2], [209.62, 246.91]]])
far = np.array([[[245, 189.9], [335, 186.2]], [[215, 197.05], [326, 188.44]]])
# Interior foreground samples enclosing paving. No claim about its full extent.
foreground = [[[3, 213], [120, 195], [234, 185], [405, 193], [418, 277], [3, 277]],
              [[4, 209], [88, 199], [177, 191], [331, 193], [410, 200], [410, 272], [4, 272]]]


class Camera:
    def __init__(self, p, i):
        x, h, z, f, yaw, horizon, roll = p
        self.mid, self.f, self.eye = centres[i], f, np.array([x, h, z])
        c, s = np.cos(np.radians(roll)), np.sin(np.radians(roll))
        pitch = np.arctan((horizon-self.mid[1])/f)
        self.axes = orientation([x, h, z, f, np.radians(yaw), pitch]) @ np.array(
            [[c, s, 0], [-s, c, 0], [0, 0, 1]])

    def ray(self, pair):
        return self.axes @ np.array([pair[0]-self.mid[0], pair[1]-self.mid[1], self.f])

    def ground(self, pair):
        ray = self.ray(pair)
        return (self.eye-ray*self.eye[1]/ray[1])[[0, 2]]

    def screen(self, q, h=None):
        if h is not None:
            q = [q[0], h, q[1]]
        p = (q-self.eye) @ self.axes
        return self.mid+self.f*p[:2]/p[2]

    def wall(self, x, y, i):
        dx, dz = four[i+1]-four[i]
        normal = np.array([-dz, 0, dx])
        d = normal @ [four[i, 0], 0, four[i, 1]]
        ray = self.ray((x, y))
        return self.eye+ray*(d-normal @ self.eye)/(normal @ ray)


def cameras(p):
    a, b = Camera(p[:7], 0), Camera(p[7:14], 1)
    return a, b, np.array([a.ground(xy) for xy in near[0]])


def residuals(p, focal):
    a, b, foot = cameras(p)
    step = p[-1]
    errors = []
    for i, camera in enumerate([a, b]):
        edges = np.array([camera.screen(q, 17)[0] for q in four[1:]])
        errors.extend((edges-corners[i])/[6, 4, 4])
        errors.extend([(camera.eye[1]-1.60)/.15, (p[7*i+5]-125)/17, p[7*i+6]/.65])
    for i, x, y, x2, y2 in ties:
        errors.extend((b.screen(a.wall(x, y, i))-[x2, y2])/[1.75, 2.4])
    for i, x, y, spacing in [(0, 105, 14, 19), (1, 273, 15, 21), (1, 136, 21, 17.5), (0, 21, 8, 20)]:
        errors.append((a.screen(a.wall(x, y, i)-[0, step, 0])[1]-y-spacing)/1.5)
    errors.extend([(step-3.03)/.15, (a.f-420)/105, (b.f-1.06*a.f)/65])
    dx, dz = foot[1]-foot[0]
    direction = np.array([dz, -dx])/np.hypot(dx, dz)
    for i, camera in enumerate([a, b]):
        for q, start, end in zip(foot, near[i], far[i]):
            origin = camera.screen(q, 0)
            line = camera.screen(q+direction, 0)-origin
            if i:
                errors.extend((origin-start)/[2, 1.5])
            errors.append((end-origin) @ [line[1], -line[0]]/np.linalg.norm(line))
    if focal:
        errors.append((a.f-focal)/.15)
    return errors


def area(a, b):
    masks = [sh.Polygon([camera.ground(xy) for xy in points])
             for camera, points in zip([a, b], foreground)]
    return masks[0].intersection(masks[1])


def report():
    seed = [124, 1.6, -525, 440, 102.34, 122, 0, 125, 1.6, -526.5, 470, 108.5, 119, 0, 3.03]
    fit = least_squares(residuals, seed, args=(None,))
    a, b, q = cameras(fit.x)
    mask = area(a, b)
    print('cameras [x, height, z, focal, bearing, horizon, roll], floor pitch', fit.x.round(3))
    print('white corners (u,v)', ((q-six[7]) @ axes.T).round(3))
    print('cover centre, held out (92,219)', b.screen(a.ground([105, 215]), 0).round(2))
    print('common area, campus intersection', round(mask.area, 2), round(mask.intersection(boundary).area, 2))
    plots = []
    for focal in [425, 435, 445, 454, 415, 460]:
        trial = least_squares(residuals, fit.x, args=(focal,))
        a, b, q = cameras(trial.x)
        panel = area(a, b)
        plots.append(panel)
        print('focal, residual norm, common area, off campus, intersection to date',
              focal, round(np.linalg.norm(trial.fun), 2), round(panel.area, 2),
              round(panel.difference(boundary).area, 2), round(sh.intersection_all(plots).area, 2))


if __name__ == '__main__':
    report()
