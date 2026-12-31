"""Near-ground checks for tests/plazaRing.mjs --view=roadClose --detail.

Use the clean ground view. It has real street geometry and roughness but
no wet scene mirror pass or foreground people. Compare full-resolution
cameras with identical poses, then reproject the same points after sliding.
"""
import argparse
import json
from pathlib import Path

import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, map_coordinates

from check_plaza_ring import ROOT, lawn
from plaza_lens import PlazaLens, VIEWS


def read(prefix, suffix):
    path = Path(f'{prefix}-{suffix}.png')
    with Image.open(path) as frame:
        if frame.size != (1056, 676):
            raise ValueError('use the roadClose camera at its original size')
        return np.array(frame.convert('RGB')) @ [.2126, .7152, .0722]


def similarity(a, b):
    return np.corrcoef(a.ravel(), b.ravel())[0, 1]


def roughness(a):
    return a-gaussian_filter(a, 1.4)


def compare(a, b, name, check):
    delta = np.abs(a-b)
    first, second = roughness(a), roughness(b)
    corr = similarity(first, second)
    print('%s: median texture %.2f / %.2f, MAE %.2f, p95 %.2f, high-pass correlation %.4f' %
          (name, np.median(np.abs(first)), np.median(np.abs(second)),
           np.mean(delta), np.percentile(delta, 95), corr))
    if check and (not np.isfinite(corr) or corr < .92 or np.mean(delta) > 2.5):
        raise AssertionError('moving surface changes texture or tone')


def translate(prefix, check):
    views = json.loads((ROOT / 'tests/drive-cameras.json').read_text())
    view = views['roadClose']
    VIEWS['roadClose'] = (view['eye'], view['aim'], view['fov'])
    lens = PlazaLens('roadClose', 1056, 676)
    y, x = np.mgrid[410:600, 120:415]
    # Only points inside the flat inner road, beyond the sloping shoulder.
    p = lens.point(np.stack([x+.5, y+.5], axis=-1), .045)
    centre, r = lawn()
    d = np.linalg.norm(p[..., [0, 2]]-centre, axis=2)-r
    if not (5.3 < d.min() and d.max() < 9.21):
        raise ValueError('review sample bounds for the new layout')
    xy = lens.project(p.reshape(-1, 3)-lens.eye-[.18, 0., 0.])-.5
    for mode in ['still', 'moving']:
        slide = read(prefix, 'sunny-'+mode+'-slide')
        if not ((xy >= 0).all() and (xy < [1055, 675]).all()):
            raise ValueError('points outside the shifted camera')
        after = map_coordinates(slide, xy[:, [1, 0]].T, order=1)
        before = read(prefix, 'sunny-'+mode)[y, x].ravel()
        corr = similarity(before, after)
        err = np.mean(np.abs(before-after))
        print('%s after 18 cm: MAE %.2f correlation %.4f' % (mode, err, corr))
        if check and (not np.isfinite(corr) or corr < .92 or err > 5.):
            raise AssertionError('texture shifted relative to the road')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('prefix')
    parser.add_argument('--weather', default='sunny')
    parser.add_argument('--check', action='store_true')
    args = parser.parse_args()
    for sky in args.weather.split(','):
        a, b = [read(args.prefix, sky+'-'+mode) for mode in ('still', 'moving')]
        rows = [(465, 633)]
        if sky == 'sunny':
            rows = [(215, 278), (319, 418), *rows]
            translate(args.prefix, args.check)
        for top, bottom in rows:
            compare(a[top:bottom, 80:392], b[top:bottom, 80:392],
                    f'{sky} {top}-{bottom-1}', args.check)


if __name__ == '__main__':
    main()
