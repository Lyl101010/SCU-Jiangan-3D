"""Fit a perspective view of the stair in the SCU Arts College courtyard.

Run from the checkout with NumPy and SciPy. Manual image coordinates
are in data/hanya-stairs.json. The stair is scaled with an assumed pair of
2.04 m rises. No survey or independent absolute height is implied.
The optional frequency measurement needs Pillow and the original photo.
"""
import argparse
import json
from pathlib import Path

import numpy as np
from scipy.optimize import least_squares

from fit_hanya_tower import College, ROOT

DATA = json.loads((ROOT/'data/hanya-stairs.json').read_text())
PLAN = DATA['model']
POINTS = np.array(DATA['points'])
ORIGIN = np.array([PLAN[k] for k in ('west', 'base', 'foot')])
DIMS = ('width', 'run', 'landing', 'rail', 'high', 'lip', 'thickness')


class Camera(College):
    centre = np.array([261., 260.])

    def preset(self):
        return dict(eye=ORIGIN+self.eye, aim=ORIGIN+self.eye+22*self.front,
                    fov=np.degrees(2*np.arctan(260/self.focal)),
                    roll=np.degrees(self.roll))

    def on_plane(self, pixel, axis, value):
        ray = self.direction(pixel)
        eye = self.eye+ORIGIN
        return eye + ray*((value-eye[axis])/ray[axis])


def corners(p):
    w, run, landing, rail, wall, lip, thick = p[7:]
    rise = PLAN['rise']
    levels = [(0, 0), (rise, -run), (rise, -run-landing), (2*rise, -2*run-landing)]
    return np.array([
        *[[x, y, z] for y, z in levels for x in (0, w)],
        *[[w-.10, y+rail, z] for y, z in levels],
        [0, 0, lip], [-thick, 0, lip], [0, wall, lip], [-thick, wall, lip],
        [0, wall, -2*run-landing]
    ])


def residuals(p):
    cam = Camera(p)
    return cam.project(corners(p)-cam.eye)-POINTS[:, :2]


def rms(p):
    return np.sqrt(np.mean(np.sum(residuals(p)**2, axis=1)))


def fit(keep=slice(None)):
    def cost(p):
        # Relatively loose priors on eye height, roll, lens, horizontal
        # dimensions and the thickness of the front stone return.
        return np.r_[(residuals(p)/POINTS[:, 2:])[keep].ravel(), (p[1]-1.68)/.45,
                     p[5]/.025, (p[6]-502)/175, (p[8]-4.)/.55, (p[9]-1.49)/.44,
                     (p[10]-1.1)/.1, (p[13]-.57)/.15]

    init = [9., 1.6, 8.4, -2.15, .18, 0., 534., 4.85, 4., 1.46, 1.12, 5.4, 1.21, .71]
    low = [2, 1., 3, -2.8, -.6, -.2, 204., 3.15, 3.5, .83, .92, 4.45, .05, .35]
    high = [30., 2.7, 40., -1.61, .55, .2, 1190, 5.74, 5.02, 2.2, 1.32, 7.3, 2.65, .97]
    result = least_squares(cost, init, x_scale='jac', loss='soft_l1', bounds=(low, high))
    if not result.success:
        raise ValueError(result.message)
    return result.x


def frequencies(p, photo):
    from PIL import Image
    from scipy.ndimage import map_coordinates, gaussian_filter1d

    with Image.open(photo) as image:
        if image.size != (522, 520):
            raise ValueError('Use the original 522 x 520 frame')
        gray = np.asarray(image.convert('L'), float)
    w, run, landing = p[7:10]
    camera = Camera(p)
    t, v = np.meshgrid(np.linspace(-.08, 1.15, 430), np.linspace(.12, .82, 120))
    result = []
    for i in range(2):
        # Invert the perspective on the inclined plane, suppress standing
        # objects by the transverse median, then remove the lighting slope.
        xyz = np.stack([v*w, (i+t)*PLAN['rise'], -i*(run+landing)-t*run], -1)
        uv = camera.project(xyz-camera.eye)-.5
        raw = map_coordinates(gray, [uv[:, :, 1], uv[:, :, 0]], order=1)
        line = np.median(raw, axis=0)
        high = line-gaussian_filter1d(line, 10)
        window = (t[0] > .02) & (t[0] < .96)
        scores = np.arange(8, 17.01, .1)
        tapered = (high*np.hanning(len(line))*window)[None, :]
        spectrum = abs((tapered*np.exp(2j*np.pi*t[0]*scores[:, None])).sum(axis=1))
        result.append(scores[spectrum.argmax()])
    return np.array(result)


def verify(p, args):
    cam = Camera(p)
    print('17-point fit, RMS px', round(rms(p), 3))
    for key, value in cam.preset().items():
        print(key, np.round(value, 5))
        if args.check:
            np.testing.assert_allclose(value, DATA['lens'][key], atol=.001, rtol=0)
    model = np.array([PLAN[k] for k in DIMS])
    print(*DIMS)
    print('estimate', p[7:].round(3))
    rounded = rms(np.r_[p[:7], model])
    print('model', model, 'RMS px', round(rounded, 3))
    if args.check:
        np.testing.assert_allclose(p[7:], model, atol=.008, rtol=0)
        if max(rms(p), rounded) > 4.6:
            raise ValueError('Stair landmarks drifted')
    # Independent readings on surfaces beyond the stair. The assumed
    # studio plane is specified by the existing east edge of the wing.
    bank = PLAN['west']-PLAN['thickness']
    for name, points, x in (
        ('parapet', [(0, 19), (309, 213)], bank),
        ('slots', [(201, 219), (257, 244), (278, 254)], bank),
        ('frame', [(309, 43)], bank),
        ('right bay', [(475, 343), (506, 358), (506, 452)], PLAN['west']+PLAN['width'])
    ):
        print(name, [cam.on_plane(pt, 0, x).round(2).tolist() for pt in points])
    for y, row in ((8.06, 261), (12., 174), (15.95, 91)):
        print('gallery', y, cam.on_plane((324, row), 1, y).round(2))
    if args.omit:
        variants = np.stack([fit(np.arange(len(POINTS)) != i) for i in range(len(POINTS))])
        print('leave-one-out min', variants[:, 7:].min(axis=0).round(3))
        print('leave-one-out max', variants[:, 7:].max(axis=0).round(3))
    if args.photo:
        peaks = frequencies(p, args.photo)
        print('approx. cycles per flight', peaks.round(1))
        if args.check and np.any(abs(peaks-PLAN['count']) > 1):
            raise ValueError('Recheck the tread pitch')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check', action='store_true')
    parser.add_argument('--omit', action='store_true', help='leave each image point out in turn')
    parser.add_argument('--photo', type=Path, help='optional local copy of the College photograph')
    verify(fit(), parser.parse_args())
