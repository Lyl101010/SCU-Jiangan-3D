"""Local ground-plane check for the two pairs beside the circular lawn.

Use the same oblique frame and mapped control points as fit_qiming_square.
No imagery is distributed. With --crop the original 760 x 438 local crop
can verify the saved edge measurements. All pixel coordinates start at
the upper left. X is east, Z south and the angle grows from X towards Z.
"""
import argparse
import json
from pathlib import Path

import numpy as np
from scipy import ndimage
from scipy.optimize import least_squares

from check_plaza_ring import ROOT, lawn
from fit_qiming_square import fit, marks, project

study = json.loads((ROOT / 'data/island-drive.json').read_text())
basis = np.array([[4., -1.], [1., 4.]])/np.sqrt(17.)
origin = np.array([-121.7, 184.3])
centre, radius = lawn()
pole = (centre-origin) @ basis.T
ground = np.asarray(marks)
readings = np.array(study['centres'])
# A dark window, a white roof and the shadowed side occupy only a few
# pixels. The visual centre is above the ground by an unknown amount.
drop = np.array([0., 1.7])


def extract(path):
    from PIL import Image
    with Image.open(path) as photo:
        if photo.size != (760, 438):
            raise ValueError('Use the 760 x 438 crop')
        red, green, blue = np.moveaxis(np.array(photo.convert('RGB'), int), 2, 0)
    mask = ((green-red >= 6) & (green-blue >= 16) & (green >= 44) &
            (green >= blue*1.33))
    regions, _ = ndimage.label(mask, np.ones((3, 3)))
    patch = regions == regions[107, 405]
    rows = []
    for i in range(357, 479, 5):
        y = np.flatnonzero(patch[:, i])
        rows.append([i+.5, y.min(), y.max()+1])
    np.testing.assert_array_equal(rows, study['grassEdge'])


def rim_distance(h, samples):
    """First-order distance to the projected circle, in image pixels."""
    inv = np.linalg.inv(h)

    def excess(p):
        return np.linalg.norm(project(inv, p)-pole, axis=1)-radius

    d = excess(samples)
    dx = excess(samples+[.01, 0.])-d
    dy = excess(samples+[0., .01])-d
    return .01*d/np.hypot(dx, dy)


def error(h):
    return project(h, ground[:, :2])-ground[:, 2:]


def calibrate(initial, edge, omit=()):
    # The rim gives good local tangency. The original (more widely
    # scattered) plaza marks are still needed to fix the orientation.
    use = [i for i in range(len(ground)) if i not in omit]

    def matrix(p):
        return np.r_[p, 1.].reshape((3, 3))

    def residual(p):
        h = matrix(p)
        return np.r_[error(h)[use].ravel()/2., rim_distance(h, edge)]

    sol = least_squares(residual, initial.ravel()[:-1], loss='soft_l1', f_scale=2., x_scale='jac')
    if not sol.success:
        raise RuntimeError(sol.message)
    return matrix(sol.x)


def estimate(h, shift=drop):
    positions = project(np.linalg.inv(h), readings+shift) @ basis + origin
    delta = positions-centre
    angle = np.rad2deg(np.arctan2(delta[:, 1], delta[:, 0]))
    return np.column_stack((np.linalg.norm(delta, axis=1), angle))


def layout(h):
    cars = study['cars']
    angle = np.deg2rad([c['angle'] for c in cars])
    radial = radius+np.array([c['setback'] for c in cars])
    delta = radial[:, None] * np.column_stack((np.cos(angle), np.sin(angle)))
    predicted = project(h, (centre+delta-origin) @ basis.T)-drop
    misses = np.linalg.norm(predicted-readings, axis=1)
    print('chosen positions in metres', np.round(centre+delta, 2))
    print('image distances in px', np.round(misses, 2))
    if np.max(misses) > 3.4:
        raise AssertionError('check the marked locations and kerb clearance')


def rms(x):
    return np.sqrt(np.mean(x*x))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--crop', type=Path, help='optional original crop to remeasure')
    args = parser.parse_args()
    if args.crop:
        extract(args.crop)
    edge = np.array([[x, y] for x, *ends in study['grassEdge'] for y in ends])
    base = fit(list(range(len(ground))), report=False)
    local = calibrate(base, edge)
    for h in [base, local]:
        print('edge RMS %.3f px, original controls RMS per coordinate %.3f px' %
              (rms(rim_distance(h, edge)), rms(error(h))))
    if rms(rim_distance(local, edge)) > .65:
        raise AssertionError('rim fit drifted')
    for dy in [0., drop[1], 2.6]:
        print('shift %.1f px, radius and degrees' % dy, np.round(estimate(local, [0., dy]), 2))
    for side in [0, 1]:
        # Hold out entire columns. Adjacent pixels in a pair are correlated.
        train = np.arange(len(edge))//2 % 2 == side
        cross = calibrate(base, edge[train])
        miss = rms(rim_distance(cross, edge[~train]))
        print('held-out rim RMS %.3f px, max shift (m, deg)' % miss,
              np.round(np.abs(estimate(cross)-estimate(local)).max(axis=0), 3))
        if miss > 1.15:
            raise AssertionError('review held-out rim')
    without = calibrate(base, edge, (12, 13))
    print('without teaching block corners, max shift (m, deg)',
          np.round(np.abs(estimate(without)-estimate(local)).max(axis=0), 3))
    layout(local)


if __name__ == '__main__':
    main()
