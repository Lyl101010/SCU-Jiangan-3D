"""Read Qiming A's returns from the autumn photograph. The two bridge
corners in fit_qiming_walk set the camera. Nothing here refits that
camera. All lengths depend on the assumed eye level and facade plane.
"""
import json
import numpy as np
from scipy.optimize import least_squares
from fit_qiming_walk import root, study, fit, size, pixels, on_wall, hit

marks = json.loads((root/'data/qiming-return-study.json').read_text())


def back(u):
    return -23.13-(u-9.08)*.01925


def bays(c):
    turns = study['wall']['red']+[marks['edge']]
    u = on_wall(c, turns[::-1])[:, 0]
    k = np.arange(len(u))
    # A wider pale strip beside the open sash. Test with and without
    # this interruption. Do not infer an expansion joint from colour.
    a = np.stack([np.ones(len(u)), k, k>4, np.maximum(k-4, 0)], axis=1)
    for n in (2, 3, 4):
        q = np.linalg.lstsq(a[:, :n], u, rcond=None)[0]
        residual = np.abs(u-a[:, :n]@q)
        print('Grid', n, q.round(3), 'mean / peak', residual.mean().round(3), residual.max().round(3))
    for label in ['ground', 'second']:
        p = marks[label]
        ux = on_wall(c, [(i, p['y']) for i in p['x']])[:, 0]
        print(label, [round(float(np.median(r)), 3) for r in [np.diff(ux)[j::4] for j in range(4)]])


def grille(c, m, level):
    x1, x2, x3, y1, y2 = m
    # Depth and span correlate strongly in this view. The priors are
    # loose, especially for the partly occluded third and fourth units.
    def cost(p):
        u, w, d, g = p
        v = u+w
        pts = [[v, level, back(v)-d], [u, level, back(u)-d], [u, level, back(u)-g]]
        screen = pixels(c, pts, size)
        return np.r_[screen[:, 0]-[x1, x2, x3], (screen[:2, 1]-[y1, y2])/.86,
                     (p[1:]-[3.33, .944, .087])/[.35, .195, .12]]

    seed = hit(c, [[x2, y2]], size, 1, level)[0, 0]
    result = least_squares(cost, [seed, 3.3, .96, .107], bounds=(0, np.inf))
    return result.x, np.abs(result.fun[:5]).max()


def portals(c):
    for k, b in marks['arrivals'].items():
        start, z = b['end']
        for along in (.37, 1.82):
            x = start+along
            def depth(line):
                pts = hit(c, [[i, 580] for i in b[line]], size, 0, x)
                return z-along*b['slope']-pts[:, 2]

            step = hit(c, b['treads'], size, 0, x)[:, 1]
            print(k, along, 'steps', depth('stepX').round(2), 'height', step.round(2))
            print('outer / inner / glazing', [depth(s).round(2).tolist() for s in ['outer', 'inner', 'glass']])


def report():
    c, _ = fit()
    bays(c)
    print('Grille tops (approx)', on_wall(c, marks['grillesTop'])[:, 1].round(2))
    for level in [.07, .11]:
        for m in marks['grilles']:
            p, maximum = grille(c, m, level)
            print('Grille', level, p.round(3), 'max px', round(maximum, 2))
    portals(c)


if __name__ == '__main__':
    report()
