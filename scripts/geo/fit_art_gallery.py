"""Fit the two views of the Hanya art gallery to a common facade.

Only outline and mullion observations in data/art-gallery.json enter the
camera fit. The signs, passage and elevated view are independent of the
fit. No photographs are needed or redistributed. See docs/HANYA.md.
"""
import argparse
import json

import numpy as np
from scipy.optimize import least_squares

from fit_hanya_tower import College, ROOT, fit_roof, DATA as TOWER

DATA = json.loads((ROOT/'data/art-gallery.json').read_text())
SITE = DATA['gallery']
ORIGIN = np.array(SITE['corner'])
HEIGHT, BASE, WIDTH = (SITE[k] for k in ('height', 'base', 'width'))
PHOTOS = ('wide', 'close')
LENSES = ('galleryPath', 'galleryPane')


class Gallery(College):
    def __init__(self, p, i):
        super().__init__(p[7*i:7*i+7])
        self.size = np.array(DATA[PHOTOS[i]]['size'], float)
        self.crop = p[24+2*i:26+2*i]
        self.centre = self.size*.5 + self.crop

    def pixel(self, xyz):
        return self.project(np.asarray(xyz)-self.eye)

    def intersect(self, pixel, axis=2, coordinate=0.):
        ray = self.direction(pixel)
        return self.eye + ray*(coordinate-self.eye[axis])/ray[axis]

    def lens(self):
        return dict(eye=self.eye+ORIGIN, aim=self.eye+ORIGIN+23*self.front,
                    fov=np.degrees(2*np.arctan(self.size[1]*.5/self.focal)),
                    shift=self.crop/self.size, roll=np.degrees(self.roll))


def widths(shape):
    a, first, post, door, second = shape[:5]
    b = a+first
    c = b+2*post+door
    return [a, b, b+post, c-post, c, c+second]


def residuals(p, i, standard=True):
    photo = DATA[PHOTOS[i]]
    cam = Gallery(p, i)
    points = widths(p[14:])
    a, b, _, _, c, e = points
    h = p[19]
    r = []

    def add(value, spread=1.):
        r.extend(np.asarray(value).reshape(-1)/(spread if standard else 1.))

    # Use point-to-line offsets if only one coordinate can be read,
    # such as a corner whose foot is hidden by the hedge.
    def line(A, B, samples, spread, vertical=False):
        u, v = cam.pixel([A, B])
        if vertical:
            u, v = u[::-1], v[::-1]
        for pixel in samples:
            x, y = pixel[::-1] if vertical else pixel
            add(y-u[1]-(x-u[0])*(v[1]-u[1])/(v[0]-u[0]), spread)

    def col(x, point, spread):
        line([x, h, 0], [x, BASE, 0], [point], spread, True)

    if i == 0:
        add(cam.pixel([0, HEIGHT, 0])-photo['corner'], .96)
        line([0, HEIGHT, 0], [0, HEIGHT, -5], [photo['west']], 1.7)
        col(0, photo['front'], 1.5)
        line([0, HEIGHT, 0], [WIDTH, HEIGHT, 0], [photo['end']], 1.9)
        add(cam.pixel([[x, h, 0] for x in points])-photo['high'], 1.43)
        for x, foot in zip([a, b, c, e], photo['bottom']):
            col(x, foot, 1.85)
        for x, foot, spread in zip(points[2:4], photo['doorFeet'], [3., 3.5]):
            add(cam.pixel([x, BASE, 0])-foot, spread)
    else:
        add(cam.pixel([[x, h, 0] for x in points[:3]])-photo['high'], 1.35)
        line([0, BASE, 0], [0, HEIGHT, 0], photo['wall'], 1., True)
        line([0, HEIGHT, 0], [WIDTH, HEIGHT, 0], photo['roof'], 1.7)
        dividers = np.linspace(a, b, 11)[1:-1]
        add(cam.pixel([[x, h, 0] for x in dividers])-photo['divisions'], 1.34)
        for x, pt in zip(dividers, photo['dividers']):
            col(x, pt, 2.3)

    for y, pts in zip(p[20:24], photo['bars']):
        add(cam.pixel([[a, y, 0], [b, y, 0]])-pts, 1.7 if i else 3.6)
    return np.array(r)


def fit(weight=1.):
    def loss(p):
        priors = []
        for i in range(2):
            cam = Gallery(p, i)
            priors.extend(cam.crop/[66, 48])
            priors.extend([(cam.eye[1]-[1.38, 1.42][i])/.44, cam.roll/.035,
                           (cam.focal-[440, 605][i])/180])
        a, b, _, _, c, e = widths(p[14:])
        return np.r_[residuals(p, 0), residuals(p, 1), weight*np.array(priors),
                     ((b-a)-(e-c))/1.18, (e-(WIDTH-.7))/3.05,
                     (p[19]-6.62)/.41, (p[16]-.4)/.19]

    # Two sets of x, y, z, yaw, pitch, roll and focal length in pixels.
    # Then five horizontal distances, five heights and two crop offsets
    # for each frame. A fixed image centre strongly tilts the west wall.
    init = [-6.6, 1.14, 8.5, -.397, .227, 0., 401., -8., 1.48, 12., -.848, .204, 0., 645.,
            .75, 12., .46, 2.75, 11.7, 6.56, 5.8, 3.9, 2.49, 1.88, -51, 17, 0, 0]
    low = [-26, .4, 3, -1.1, -.02, -.25, 220, -25, .35, 4, -1.6, -.05, -.23, 195,
           .32, 6, .15, 1.4, 6, 5.55, 4.55, 3., 1.86, .93, -166, -146, -132, -145]
    high = [-1.4, 2.8, 23, .12, .5, .25, 980, -1., 2.8, 30, -.25, .65, .24, 1250,
            1.46, 16, 1.2, 4.5, 16, 7.65, 6.8, 5.3, 4.4, 3.7, 162, 146, 151, 137]
    sol = least_squares(loss, init, bounds=(low, high), x_scale='jac', loss='soft_l1')
    if not sol.success:
        raise ValueError(sol.message)
    return sol.x


def report(args):
    p = fit()
    dims = DATA['geometry']
    model = [dims[k] for k in ('jamb', 'first', 'post', 'opening', 'second', 'lintel')]+dims['rails']
    print('Horizontal and vertical dimensions, m', p[14:24].round(3))
    if args.check:
        np.testing.assert_allclose(model, p[14:24], atol=.023, rtol=0)

    # Report raw pixel-coordinate errors before and after fitting.
    letters = []
    old = SITE['old']
    oldX = np.array([old['jamb'], old['jamb']+old['first'], old['jamb']+old['first']+old['post'],
                     old['right']-.17, old['right'], old['right']+old['second']])
    oldP = np.column_stack([oldX, np.full(6, old['lintel']), np.zeros(6)])
    newP = np.array([[x, dims['lintel'], 0] for x in widths(model)])
    for i in range(2):
        cam = Gallery(p, i)
        residual = residuals(p, i, False)
        points = np.array(DATA[PHOTOS[i]]['high'])
        def rms(pts):
            delta = cam.pixel(pts[:len(points)])-points
            return np.sqrt(np.mean(np.sum(delta**2, axis=1)))
        print(LENSES[i], len(residual), 'coordinates, RMS/peak px',
              round(np.sqrt(np.mean(residual**2)), 2), round(abs(residual).max(), 2),
              'lintel corner RMS old/new px', round(rms(oldP), 2), round(rms(newP), 2))
        letters.append(np.array([cam.intersect(xy)[:2] for xy in DATA['controls']['letters'][i]]))
        if args.check:
            for k, v in cam.lens().items():
                np.testing.assert_allclose(v, DATA['lenses'][LENSES[i]][k], atol=.006, rtol=0)
            assert rms(newP) < 2.5 and abs(residual).max() < 6.
    print('Sign checks XY metres from the corner', np.mean(letters, axis=0).round(2))
    print('Largest disagreement, m', np.max(np.linalg.norm(letters[0]-letters[1], axis=1)).round(3))

    # Hold out the elevated west photograph. Its larger scale uncertainty
    # makes it useful for checking the two spans, not the thickness of trim.
    upper = fit_roof(np.array(TOWER['west']))
    expected, rim = DATA['controls']['westRoof']
    projected = upper.project(newP[[0, 1, 4, 5]]+ORIGIN-upper.eye)[:, 0]
    print('Elevated image, glass edges X px', projected.round(1))
    portal = SITE['portal']
    def right(z):
        return upper.project([SITE['entryX'], portal['clearance'], z]-upper.eye)[0]
    print('Opening south edge X px, previous/current/observed',
          round(right(old['south']), 2), round(right(portal['south']), 2), rim)
    if args.check:
        np.testing.assert_allclose(projected, expected, atol=1.6, rtol=0)
        assert abs(right(portal['south'])-rim) < 2.5
    cam = Gallery(p, 0)
    visible = [cam.intersect(px, 0, SITE['entryX']-ORIGIN[0])+ORIGIN for px in DATA['wide']['cross']]
    print('Visible portion of the passage at west wall, Z m', np.array(visible)[:, 2].round(2))
    if args.sensitivity:
        for w in [.6, 1.6]:
            q = fit(w)
            print('Prior weight', w, 'dimensions, m', q[14:24].round(3))


if __name__ == '__main__':
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument('--check', action='store_true')
    ap.add_argument('--sensitivity', action='store_true')
    report(ap.parse_args())
