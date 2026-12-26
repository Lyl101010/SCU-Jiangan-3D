"""Compare the two West tree beds on the registered 1080 × 810 lens.
Run node tests/grove-view.mjs bed westLane west overcast first.
The optional photographic reference is never distributed.
"""
import argparse
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]/'artifacts'
patches = [(615, 553, 738, 631), (923, 555, 1046, 655)]
regions = [(558, 815), (835, 1080)]


def samples(path, rendered=True):
    with Image.open(path) as photo:
        assert photo.size == (1080, 810)
        pixels = np.array(photo.convert('RGBA'))
    out = []
    for (l, r), (x, y, u, v) in zip(regions, patches):
        patch = pixels[y:v, x:u]
        selected = patch[patch[:, :, 3] > 200, :3]
        mean = selected.mean(axis=0)
        print(path.stem, x, 'RGB', mean.round(2), 'pixels', len(selected))
        if not rendered:
            continue
        coverage = (pixels[:, l:r, 3] >= 128).sum(axis=1)
        top = np.flatnonzero(coverage > 7)[0]
        width = coverage.max()
        assert 456 < top < 510 and 165 < width < 221
        assert len(selected) > .91*(u-x)*(v-y)
        print('First row of at least eight pixels, peak opaque width', top, width)
        out.append([top, width, *mean])
    return np.array(out)


if __name__ == '__main__':
    args = argparse.ArgumentParser()
    args.add_argument('tag')
    args.add_argument('--photo', type=Path)
    cfg = args.parse_args()
    if cfg.photo:
        samples(cfg.photo, False)
    near, fast, far = (samples(ROOT/f'{cfg.tag}-westLane-{name}-summer.png')
                       for name in ('full', 'fast', 'far'))
    assert np.array_equal(near, fast)
    delta = abs(near-far)
    assert (delta < [8, 28, 10, 10, 10]).all(), delta
    print('Maximum near to far difference, top, width, R G B', delta.max(axis=0).round(2))
