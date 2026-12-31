"""Compare the stone in 'mingyuanPlaza' with the SCU panorama.
Use a bare 1288 x 864 view. Only derived numbers leave the script.
The ground height and camera are approximate. The hard-coded .65 m
interval tests existing alignments and does not estimate a slab size.
"""
from argparse import ArgumentParser
from pathlib import Path
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter
from fit_skyway import study, focal, eye, camera


def plane():
    width, height = study['viewport']
    y, x = np.indices((height, width), float)
    rays = np.stack([(x+.5-width/2)/focal, (y+.5-height/2)/focal, np.ones_like(x)], axis=2)
    directions = rays @ camera(study['views'][1]).T
    distance = (.056-eye[1]) / np.minimum(directions[:, :, 1], -.001)
    u = eye[0] + distance * directions[:, :, 0]
    v = eye[2] + distance * directions[:, :, 2]
    # Keep the view clear of the left railing, the panorama control strip,
    # the radial base mark, the mini map and the three modelled covers.
    good = (u>1) & (u<7.2) & (v>10) & (v<18.5) & (y<.747*height)
    good &= (x>.03*width) & (x<.96*width) & (directions[:, :, 1]<0)
    for a, b in [(.45, 16.67), (5.57, 17.13), (2.24, 12.4)]:
        good &= (u-a)**2 + (v-b)**2 >= .41**2
    return u, v, good


def joints(q, residual):
    # Stack consecutive .65 m strips. The darkest joint has the largest
    # positive difference from a Gaussian-blurred version of the image.
    indices = np.floor((q/.65 % 1)*65).astype(int)
    counts = np.bincount(indices, minlength=65)
    avg = np.bincount(indices, weights=residual, minlength=65) / np.maximum(counts, 1)
    i = np.argmax(avg)
    return f'{(i+.5)*.01:.3f} m, {avg[i]:.2f}'


def measure(path, reference, grid):
    pic = np.asarray(Image.open(path).convert('RGB'))
    w, h = study['viewport']
    if reference:
        if pic.shape[:2] != (1080, 1610):
            raise ValueError('Expected the original 1610 x 1080 SCU window')
        x, y = study['offset']
        pic = pic[y:y+h, x:x+w]
    if pic.shape[:2] != (h, w):
        raise ValueError('Use a bare 1288 x 864 mingyuanPlaza capture')
    u, v, good = grid
    value = pic @ np.array([.2126, .7152, .0722])
    residual = gaussian_filter(value, 3) - value
    print(path.name)
    for a,b in [(10,12), (12,14), (14,16), (16,18.5)]:
        band = good & (v>a) & (v<b)
        median = np.median(pic[band], axis=0)
        grain = np.median(np.abs(residual[band]))
        levels = np.percentile(value[band], [5, 50, 95]).round(1)
        print(a, b, 'pixels', band.sum(), 'RGB', median, 'Y', levels, 'detail', round(grain, 2))
    for a,b in [(12.6,16), (16,18.5)]:
        band = good & (v>a) & (v<b)
        print(a,b,'U',joints(u[band],residual[band]),'V',joints(v[band],residual[band]))

    # Separate fine speckling from broader cloudy marks. In this crop the
    # lowest sample in a narrow search strip traces a near-vertical joint.
    near = good & (v>16)
    print('near detail sigma 1', round(np.median(np.abs((gaussian_filter(value, 1)-value)[near])), 2))
    ox, oy = study['offset']
    window = value[593-oy:726-oy, 900-ox:1045-ox]
    lines = []
    for i, row in enumerate(window):
        left = int(75-i*.14)-18
        k = left + np.argmin(row[left:left+36])
        lines.append(row[k-6:k+7])
    print('joint profile', np.median(lines, axis=0).round().astype(int))


if __name__ == '__main__':
    parser = ArgumentParser(description=__doc__)
    parser.add_argument('screens', type=Path, nargs='*')
    parser.add_argument('--study', type=Path, help='original SCU view facing the steps')
    args = parser.parse_args()
    if not args.study and not args.screens:
        parser.error('pass a model capture or a reference')
    grid = plane()
    if args.study:
        measure(args.study, True, grid)
    for screen in args.screens:
        measure(screen, False, grid)
