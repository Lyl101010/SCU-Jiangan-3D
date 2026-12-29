"""After npm test, fit the lower curtain independently of the tilted window.

Run with no arguments for the fit. With an angle and one or more images,
print mean RGB values for the recorded small rectangles. The first image is
the baseline, which may be a local reference photo or a different render.
Only comparisons using the corresponding native camera size are meaningful.
"""
from argparse import ArgumentParser
import json
from pathlib import Path

import numpy as np
from PIL import Image
from scipy.optimize import least_squares


ROOT = Path(__file__).resolve().parents[2]
OBS = json.loads((ROOT/'data/qiming-hall-study.json').read_text(encoding='utf-8'))['lobby']
MODEL = json.loads((ROOT/'artifacts/qiming-lobby.json').read_text(encoding='utf-8'))
VIEWS = MODEL['matrices']
O = np.array(MODEL['origin'])
U, V = MODEL['u']-O, MODEL['v']-O
BASIS = np.eye(4)
BASIS[:3] = np.stack([U, [0., 1., 0.], V, O], axis=1)


def residual(angle, values):
    """Project to the observed column, or compare a horizontal at fixed x."""
    first, pitch, depth, top, low = values
    view = VIEWS[angle]
    mat = np.reshape(view['world'], (4, 4), order='F') @ BASIS
    indices, xs = np.array(OBS[angle]['frames']).T
    positions = np.outer(mat[:, 0], first+indices*pitch)
    positions += (mat @ [0, 3.56, depth, 1])[:, None]
    dx = (1+positions[0]/positions[3])*view['w']/2-xs
    x, high, base = np.array(OBS[angle]['bars']).T
    clip = 2*x/view['w']-1

    def gap(y, target):
        # The small horizontal caps project less than the vertical fins.
        q = mat @ [0, y, depth-.016, 1]
        u = (clip*q[3]-q[0])/(mat[0, 0]-clip*mat[3, 0])
        return (1-(q[1]+u*mat[1, 0])/(q[3]+u*mat[3, 0]))*view['h']/2-target

    return np.r_[dx, gap(top, high), gap(low, base)]


def summary(values):
    print('origin, pitch, frame depth, two rails', np.round(values, 4))
    errors = []
    for name in VIEWS:
        err = np.abs(residual(name, values))
        print(name, len(err), 'mean/max px %.2f %.2f' % (err.mean(), err.max()))
        errors.extend(err)
    print('all', len(errors), 'mean %.2f' % np.mean(errors))


def fit():
    # Prior simulated rails were on the glass, the column centres slightly
    # forward. Use the same comparison plane to avoid precision claims.
    base = [135.10, 36.32/19, -1.39, 2.86, 1.68]
    summary(base)
    result = least_squares(lambda p: np.concatenate([residual(k, p) for k in VIEWS]),
                           base, loss='soft_l1', f_scale=2.)
    summary(result.x)
    obj = MODEL['lobby']
    summary([obj['start'], obj['pitch'], obj['face']+obj['trim']/2, *obj['bars'][1::-1]])


def colours(angle, paths):
    view = VIEWS[angle]
    ref = None
    for path in paths:
        with Image.open(path) as image:
            if image.size != (view['w'], view['h']):
                raise ValueError(f'Wrong size for {angle} at {path}')
            pixels = np.asarray(image.convert('RGB'))
        rgb = np.array([pixels[y:b, x:r].mean(axis=(0, 1))
                        for x, y, r, b in OBS[angle]['areas']])
        if ref is None:
            ref = rgb
        print(path, 'MAE %.2f' % np.abs(rgb-ref).mean())
        print(' '.join('/'.join(map(str, row)) for row in np.rint(rgb).astype(int)))


if __name__ == '__main__':
    parser = ArgumentParser(description=__doc__)
    parser.add_argument('--angle', choices=list(VIEWS))
    parser.add_argument('images', type=Path, nargs='*')
    args = parser.parse_args()
    if bool(args.angle) != bool(args.images):
        parser.error('supply both --angle and image paths, or neither')
    if args.angle:
        colours(args.angle, args.images)
    else:
        fit()
