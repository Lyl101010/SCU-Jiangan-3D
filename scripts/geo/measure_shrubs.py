"""Compare the foreground shrub in tests/lake-hedges.mjs.

Pass a frame prefix ending in libraryBank@afternoon, without -core.png.
The leaf measurement counts fragments which change the underlying image,
not the physical fraction of leaves. The movement view has no alpha.
Render its unfiltered coarse mesh as a separate mask, retaining even
black leaves when measuring the night view.
"""
import argparse
from pathlib import Path
import numpy as np
from PIL import Image


def measure(prefix, mask):
    def read(view):
        with Image.open(mask if mask and view == 'far' else f'{prefix}-{view}.png') as image:
            if image.size != (1024, 682):
                raise ValueError('Expected libraryBank at 1024 × 682')
            return np.array(image.convert('RGBA').crop((161, 401, 475, 628)), float)
    core, full, move = (read(mode) for mode in ('core', 'full', 'move'))
    body = core[:, :, 3] > 245
    visible = np.abs(core[:, :, :3]-full[:, :, :3]).max(2) > 1
    far = read('far')[:, :, 3] > 245
    common = body & far
    overlap = common.sum() / (body | far).sum() if body.any() else 0
    if common.sum() < 30000:
        raise ValueError(f'{prefix}: insufficient common pixels')
    edge = common[:, :-1] & common[:, 1:]
    y = [frame[:, :, :3] @ np.array([.2126, .7152, .0722]) for frame in (core, full, move)]
    luminous = [frame[common].mean() for frame in y]
    contrast = [np.abs(np.diff(frame, axis=1))[edge].mean() for frame in y]
    extra = (full[:, :, 3] > 245).sum()/body.sum()-1
    return (100*visible[body].mean(), 100*extra, common.sum(), *luminous,
            luminous[1]-luminous[2], *contrast, 100*overlap)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--mask', type=Path, help='Coarse RGBA frame at the same pose, for several skies')
    parser.add_argument('prefixes', type=Path, nargs='+')
    args = parser.parse_args()
    print('image coverage% extra% pixels Ycore Yfull Ymove gap edgeCore edgeFull edgeMove bodyIoU%')
    for name in args.prefixes:
        print(name.name, *(f'{value:.2f}' for value in measure(name, args.mask)))
