"""Estimate the south lawn and display from the SCU Arts College banner.

The roof and toe heights, the distance between the two sides, and the
earlier estimate of the stair tower fix the scale. The individual letters
are held out of this fit. See docs/HANYA.md for the remaining ambiguity.
"""
import argparse
import json
from pathlib import Path

import numpy as np
from scipy.optimize import least_squares

from fit_hanya_tower import College, DATA as TOWER, ROOT, silhouette

DATA = json.loads((ROOT/'data/art-slope.json').read_text())
SITE = DATA['site']
WEST, EAST, TOE, CREST, BASE = (SITE[k] for k in ('west', 'east', 'toe', 'green', 'foot'))
LAMPS = np.array(DATA['posts'])
WALL = np.array(DATA['caps'])


class Slope(College):
    centre = np.array([960., 300.])

    def __init__(self, p):
        super().__init__(p)
        self.run = TOE-p[12]
        self.pitch = (CREST-BASE)/self.run

    def level(self, z):
        return BASE+self.pitch*(TOE-z)

    def intersect(self, pixel, rise=0.):
        # y = c - pitch*z + rise. The offsets are vertical.
        ray = self.direction(pixel)
        t = (self.level(self.eye[2])+rise-self.eye[1])/(ray[1]+self.pitch*ray[2])
        return self.eye+ray*t

    def at_depth(self, pixel, z):
        ray = self.direction(pixel)
        return self.eye+ray*((z-self.eye[2])/ray[2])

    def preset(self):
        return dict(eye=self.eye, aim=self.eye+55*self.front,
                    fov=np.degrees(2*np.arctan(self.centre[1]/self.focal)),
                    roll=np.degrees(self.roll))


def observations(p):
    cam = Slope(p)
    head, tail, end, rail, lamp, top = p[7:]
    corners = np.array([[WEST+SITE['setback'], CREST+head, top],
                        [EAST-.055, CREST+head, top],
                        [WEST, cam.level(end)+tail, end]])
    wall = cam.project(corners-cam.eye)-WALL
    lip = np.array([[WEST+.1, CREST, top], [EAST-.19, CREST, top]])
    grass = cam.project(lip-cam.eye)[:, 1]-DATA['brow']
    bases = np.array([cam.intersect(q[:2]) for q in LAMPS])
    caps = cam.project(bases+[0, lamp, 0]-cam.eye)[:, 1]-LAMPS[:, 2]
    tower = silhouette(cam, TOWER['model'])-DATA['tower']
    return wall, grass, bases, caps, tower


def fit(tower_weight=1.):
    def residual(p):
        wall, grass, bases, caps, tower = observations(p)
        head, tail, end, rail, lamp, top = p[7:]
        return np.r_[wall.ravel()/[6, 8, 8, 8, 9, 10], grass/12,
                     (bases[:, 0]-rail)/.17, caps/6, (p[0]+529)/4, (p[1]-1.7)/.18,
                     (p[2]-270.)/23, (p[3]+np.pi*.5)/.13, p[5]/.02, (p[6]-3500)/1710,
                     (head-.95)/.2, (tail-.46)/.18, (end-244.)/3, (rail+521.46)/.32,
                     (lamp-.55)/.15, (top-209.)/7, tower_weight*tower/[5., 6.5, 6.]]

    init = [-532.5, 1.7, 266., -1.47, .11, -.005, 3000., .91, .52, 244., -521.47, .5, 215.]
    low = [-572, 1.5, 251, -1.96, -.23, -.09, 1700, .53, .12, 231, -523, .23, 190]
    high = [-503, 4, 416, -1.23, .37, .09, 10600, 1.39, 1.26, TOE, -520, .9, 226]
    result = least_squares(residual, init, x_scale='jac', bounds=(low, high))
    if not result.success:
        raise ValueError(result.message)
    return result.x


def display(cam, bounds):
    """Read a physical width and height at the estimated depth of the face."""
    _, a, b, t, y = bounds
    m = .5*(a+b)
    ground = cam.intersect([m, y], DATA['lift'])
    z = ground[2]
    x0, x1 = (cam.at_depth([u, (t+y)*.5], z)[0] for u in (a, b))
    high = cam.at_depth([m, t], z)[1]
    return np.array([x0, x1, z, high-ground[1]])


def frequencies(cam, photo):
    from PIL import Image
    from scipy.ndimage import map_coordinates, gaussian_filter1d
    with Image.open(photo) as image:
        if image.size != (1920, 600):
            raise ValueError('Use the 1920 x 600 frame')
        gray = np.asarray(image.convert('L'), float)
    spectra = []
    # A run of 8 m total rise with ordinary 12 to 20 cm risers.
    trials = np.arange(40., 67.01, .25)
    for a, b in [(-520.87, -519.78), (-521.22, -520.67), (-521., -519.9)]:
        z, x = np.meshgrid(np.linspace(217.3, 235.9, 500), np.linspace(a, b, 40))
        world = np.stack([x, cam.level(z)+.11, z], -1)
        u, v = np.moveaxis(cam.project(world-cam.eye)-.5, -1, 0)
        pixels = map_coordinates(gray, [v, u], order=1, cval=np.nan)
        keep = np.isfinite(pixels).any(axis=0)
        samples = np.nanmedian(pixels[:, keep], axis=0)
        profile = np.hanning(len(samples))*(samples-gaussian_filter1d(samples, 10))
        phase = 2j*np.pi*trials[:, None]*z[0, keep]/cam.run
        strength = abs((np.exp(phase)*profile).sum(axis=1))
        spectra.append(trials[strength.argmax()])
    return np.array(spectra)


def report(args):
    p = fit()
    cam = Slope(p)
    wall, grass, bases, caps, tower = observations(p)
    print('cap residuals px', wall.round(2).tolist(), 'brow', grass.round(2))
    print('tower centre, top, span residuals px', tower.round(2))
    print('post height residuals px', caps.round(2))
    print('post bases', bases[:, [0, 2]].round(3).tolist())
    print('head tail end rail lamp top', p[7:].round(5))
    for key, value in cam.preset().items():
        print(key, np.round(value, 5))
        if args.check:
            np.testing.assert_allclose(value, DATA['lens'][key], atol=.002, rtol=0)
    print('west return at z 228.28', [cam.at_depth(pt, 228.28).round(2).tolist()
                                        for pt in DATA['return']])
    for box in DATA['labels']:
        print(box[0], display(cam, box).round(3))
    if args.check:
        model = DATA['model']
        np.testing.assert_allclose(p[7:], [model[k] for k in
                                   ('head', 'tail', 'end', 'rail', 'lamp', 'top')], atol=.008, rtol=0)
        np.testing.assert_allclose(bases[:, 2], model['stations'], atol=.01, rtol=0)
        if max(abs(wall).max(), abs(grass).max(), abs(caps).max()) > 10 or abs(tower).max() > 12:
            raise ValueError('Inspect the slope, wall or tower registration')
    if args.photo:
        peaks = frequencies(cam, args.photo)
        print('cycles extrapolated from visible portion', peaks)
        if args.check and max(abs(peaks-DATA['model']['count'])) > 2:
            raise ValueError('Inspect the tread spacing')
    if args.sensitivity:
        for weight in (0., .5, 1., 1.5):
            q = fit(weight)
            print('tower weight', weight, 'z of brow', round(q[12], 2),
                  'tower residual px', observations(q)[-1].round(1))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check', action='store_true')
    parser.add_argument('--sensitivity', action='store_true')
    parser.add_argument('--photo', type=Path)
    report(parser.parse_args())
