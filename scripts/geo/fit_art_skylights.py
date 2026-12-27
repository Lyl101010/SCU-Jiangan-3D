"""Compare possible opening counts against two SCU views.

All observations are hand-read pixels. The arc term is a first-order
distance in pixels to the conic projected by the lens. The roof photo
includes only part of the eastern row. Its most distant fragment and the
entry photograph are held out of the roof fit. See docs/HANYA.md.
"""
import argparse
import json
import numpy as np
from scipy.optimize import least_squares

from fit_art_passage import ROOT, Passage, at, fit

OBS = json.loads((ROOT / 'data/art-skylights.json').read_text())
PLAN = OBS['model']


class Terrace(Passage):
    centre = np.array([290., 404.5])


def distance(cam, picks, x, z, radius, y):
    """First order distance to the edge. A world metre has a very
    different image scale near and far from the observer."""
    dots = np.asarray(picks, float)

    def implicit(pixels):
        delta = (pixels - cam.centre) / cam.focal
        rays = cam.front + delta[:, :1]*cam.right - delta[:, 1:]*cam.up
        p = cam.eye + rays*(y-cam.eye[1])/rays[:, 1:2]
        return np.hypot(p[:, 0]-x, p[:, 2]-z)-radius

    val = implicit(dots)
    gradient = np.hypot(implicit(dots+[1, 0])-val, implicit(dots+[0, 1])-val)
    return val / np.maximum(gradient, 1.e-7)


def arc_error(cam, plan, roof):
    rows = ((0,1), (1,1), (2,1), (3,1), (0,0)) if roof else ((-1,0), (-1,1), (-2,1))
    dots = OBS['roof'] if roof else OBS['entry']
    y = plan['sill' if roof else 'soffit']
    return np.hstack([distance(cam, picks,
                        plan['east' if east else 'west'][i], plan['z'][i],
                        plan['re' if east else 'rw'][i], y)
                      for picks, (i, east) in zip(dots, rows)])


def terrace(rows):
    # Fit the camera and a family of regularly spaced openings. The last
    # opening stays inside the edge of the slab for either row count.
    def residual(p):
        x, z, r, spacing, step, start, first, elbow, pier, lip, off = p[7:]
        cam = Terrace(p[:7])
        a, b, bend, tip, c, d = cam.pixel([
            [elbow,8.655,start], [elbow,6.42,start], [-518.75,8.655,137.46],
            [-518.75,8.655,216], [pier,.21,first], [pier,.21,first+spacing]])
        vx, vy, vz = cam.project(np.eye(3))
        origin = z-(rows-1)*spacing
        rings = dict(east=[x+off, x+off, x, x], west=[x-step],
                     z=origin+spacing*np.arange(4), re=[r]*4, rw=[r], sill=lip)
        # Small, distant river-side features are weak observations. The
        # wall below the elbow has sharper corners, as do both post seats.
        return np.r_[arc_error(cam, rings, True)/1.8,
            (a-[427,447])/4, (b-[428,487])/5,
            (at(a,vz,10)-785)/5, (at(a,vz,212)-623)/6,
            (at(a,vx,579)-471)/5, (at(b,vx,579)-512)/6,
            (at(bend,vz,315)-310)/20,
            (at([553,305],vy[::-1],685)-312)/4,
            (at([516,401],vy[::-1],626)-405)/3.5,
            (at([498,492],vy[::-1],597)-498)/5,
            (bend-[153,393])/40, (tip-[546,241])/46,
            (c-[507,601])/9, (d-[543,533])/10,
            (elbow+545.7)/.9, (start-144)/3, (start-origin+3.5)/.62,
            (first-origin+3.3)/1.15, (x+545.06)/.25, (z-175)/.42,
            (r-2.69)/.14, (spacing-7.42)/.32, (step-7.25)/.4,
            (pier+548.36)/.67, (lip-9.02)/.25, off/.86,
            (p[1]-25)/11, p[5]/.042, (p[6]-670.)/265.]

    start = 175 - 7.42*(rows-.5)
    result = least_squares(residual, [-559,24,108,.99,-.31,-.05,728,
                          -545.34,175,2.62,7.15,6.8,start,start,
                          -545.7,-548.36,9.,0], x_scale='jac')
    if not result.success:
        raise ValueError(result.message)
    return Terrace(result.x[:7]), result.x, result.cost


def rms(values):
    return round(float(np.mean(values**2)**.5), 3)


def main(check):
    for n in [4, 5]:
        cam, p, cost = terrace(n)
        print('Roof rows', n, 'eye', cam.eye.round(2), 'weighted cost', round(cost,2),
              'first', round(p[8]-(n-1)*p[10],2), 'pitch', round(p[10],2))
    print('First two straight edges at X', [round(float(cam.point(q,1,p[16])[0]),3)
                                           for q in OBS['flats']])
    top = rms(arc_error(cam, PLAN, True))
    print('Final model roof arc RMS px', top)
    old = dict(soffit=6.79, west=[-551.7], east=[-544.99]*2, rw=[2.59],
               re=[2.59]*2, z=[163.46,170.95])
    for weight in [0.,1.5,1.]:
        c = fit(weight)
        before = rms(arc_error(c, old, False))
        after = rms(arc_error(c, PLAN, False))
        print('Entry corner weight', weight, 'old and new RMS px', before, after)
    if check:
        assert top < 6 and after < 5 and after < before / 5
        assert PLAN['z'][-1]+PLAN['re'][-1] < 178.03
        assert np.all(np.diff(PLAN['z']) > 6.75)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check', action='store_true')
    main(parser.parse_args().check)
