"""Measure repeated ground joints in three fixed views of Knowledge Square.

Use --series artifacts/name to check local terrain renders from plazaRing.mjs
or --sources with the three original photographs in the order listed below.
Only the 1702 library, 34851 Qiming and 35705 high bridge views are measured.
The photographed distance is conditional on the camera and plane estimate.
"""
import argparse
import json
from pathlib import Path

import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter1d, map_coordinates
from scipy.signal import correlate

from check_plaza_inlays import ROOT, Y, inlays
from plaza_lens import PlazaLens

# Three nearby transects per image. The width, half length and normal
# (degrees from +X towards +Z) are fixed for the comparison. The samples
# overlap, so their median suppresses obstructions but is not an error bar.
PROBES = {
    'library': ([(147, 648), (493, 647), (791, 647)], 1.30, 2.5, 102),
    'qiming': ([(228, 650), (430, 650), (650, 647)], .97, 2., 17),
    'sun': ([(601, 619), (659, 636), (690, 651)], 1.25, 2.2, 16)
}
STEP = .005


def signal(lens, gray, center, width, half, normal):
    """Align the transect to the ground and correlate with shifted copies."""
    x = np.arange(-half, half, STEP)
    y = np.arange(-width/2, width/2, .022)
    theta = np.deg2rad(normal)
    along = np.array([np.cos(theta), 0., np.sin(theta)])
    across = np.array([-along[2], 0., along[0]])
    origin = lens.point(np.array(center)+.5, .056)
    points = origin + x[:, None, None]*along + y[None, :, None]*across
    uv = lens.project(points-lens.eye)-.5
    top = 495 if gray.shape[1] == 1000 else 600
    inside = ((uv[..., 0] > 0) & (uv[..., 0] < gray.shape[1]-1) &
              (uv[..., 1] > top) & (uv[..., 1] < gray.shape[0]-1))
    raw = map_coordinates(gray, [uv[..., 1], uv[..., 0]], order=1, mode='nearest')
    detail = gaussian_filter1d(raw, .05/STEP, axis=0)-raw
    weight = np.maximum(1, inside.sum(axis=1))
    line = np.sum(np.clip(detail, -12, 12)*inside, axis=1)/weight
    line[weight < .50*len(y)] = 0
    line -= np.mean(line)
    values = correlate(line, line, mode='full')[len(line)-1:len(line)+160]
    return values/max(.0001, values[0])


def centre_gap(lens, light, source):
    """Dark part of the near joint and the paired stone shoulders in 34851."""
    rows = np.arange(610, 680)

    def probe(x):
        return map_coordinates(light, [rows, x], order=1)

    if source:
        data = json.loads((ROOT / 'data/qiming-plaza.json').read_text())
        x, y = np.array(data['centres'][0])[::-1].T
        mid = np.interp(rows, y, x)
        dark = np.min([probe(mid+d) for d in range(-4, 5)], axis=0)
        sides = np.mean([probe(mid+d) for d in (-18, -12, 12, 18)], axis=0)
    else:
        ends = inlays()[6]
        axis = ends[1]-ends[0]
        normal = axis[::-1]*[-1, 1]/np.linalg.norm(axis)

        def column(distance, level):
            x, z = (ends+distance*normal).T
            xyz = np.stack([x, np.full_like(x, level), z], axis=1)
            a, b = lens.project(xyz-lens.eye)-.5
            return a[0]+(rows-a[1])*(b[0]-a[0])/(b[1]-a[1])

        dark = np.min([probe(column(d, .076)) for d in (-.019, 0., .019)], axis=0)
        sides = np.mean([probe(column(d, .092)) for d in (-.36, -.23, .23, .36)], axis=0)
    ratio = np.median(dark/np.maximum(1., sides))
    print(f'  gap {np.median(dark):.1f}, stone {np.median(sides):.1f}, median ratio {ratio:.3f}')
    return ratio


def measure(name, path, check, source=False):
    centers, width, half, normal = PROBES[name]
    with Image.open(path) as image:
        if image.size != ((1000, 667) if name == 'sun' else (1024, 682)):
            raise ValueError(f'{path} needs the calibrated viewport for {name}')
        gray = np.asarray(image.convert('L'), float)
        lens = PlazaLens('front' if name == 'library' else name, *image.size)
        if name == 'qiming':
            ratio = centre_gap(lens, np.asarray(image.convert('RGB'), float) @ Y, source)
            if check and not .12 < ratio < .38:
                raise ValueError(f'Recheck the paired inlay at {path.name}')
    rows = [signal(lens, gray, c, width, half, normal) for c in centers]
    curve = np.median(rows, axis=0)
    # Use a common search interval. A narrow band could mistake the fourth
    # harmonic of the stone slabs for the first peak of the small bricks.
    low, high = round(.12/STEP), round(.79/STEP)
    index = low+np.argmax(curve[low:high])
    pitch, score = index*STEP, curve[index]
    print(f'{path.name}  {pitch:.3f} m  normal {normal} degrees  correlation {score:.2f}')
    interval = (.155, .225) if name == 'qiming' else (.53, .76)
    if check and not (interval[0] <= pitch <= interval[1] and score > .38):
        raise ValueError(f'Recheck {name} joint spacing or viewing angle')


def side_step(prefix, name, check):
    """Compare the same world points after moving the camera 18 cm east."""
    x1, y1, x2, y2 = ((360, 626, 927, 677) if name == 'library' else (252, 635, 763, 677))
    lens = PlazaLens('front' if name == 'library' else name, 1024, 682)
    y, x = np.mgrid[y1:y2, x1:x2]
    world = lens.point(np.stack([x, y], axis=-1)+.5, .056)
    uv = lens.project(world-lens.eye-[.18, 0., 0.])-.5
    if not np.all((uv > 0) & (uv < [1023, 681])):
        raise ValueError('Comparison extends beyond frame')
    for mode in ('still', 'moving'):
        base = f'{prefix}-{name}-sunny-{mode}'
        with Image.open(base+'.png') as a, Image.open(base+'-slide.png') as b:
            if a.size != b.size or a.size != (1024, 682):
                raise ValueError('Step comparison needs two 1024 x 682 frames')
            original = np.asarray(a.convert('L'), float)[y, x]
            second = np.asarray(b.convert('L'), float)
        shifted = map_coordinates(second, [uv[..., 1], uv[..., 0]], order=1)
        raw = np.mean(np.abs(original-second[y, x]))
        difference = np.mean(np.abs(original-shifted))
        corr = np.corrcoef(original.ravel(), shifted.ravel())[0, 1]
        print(f'{name} {mode}  {x.size} samples  fixed pixel {raw:.2f}  '
              f'same ground {difference:.2f}  correlation {corr:.3f}')
        if check and not (difference < min(3., .45*raw) and corr > .9):
            raise ValueError(f'{name} {mode} paving shifts relative to the ground')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--sources', nargs=3, type=Path, metavar=('LIBRARY', 'QIMING', 'SUN'))
    parser.add_argument('--series', type=Path)
    parser.add_argument('--side-step', type=Path, help='Prefix for plazaRing.mjs --side-step')
    parser.add_argument('--check', action='store_true')
    args = parser.parse_args()
    if not (args.series or args.sources or args.side_step):
        parser.error('Supply --series, --sources or --side-step')
    if args.side_step:
        for view in ('library', 'qiming'):
            side_step(args.side_step, view, args.check)
    if args.sources:
        for view, source in zip(PROBES, args.sources):
            measure(view, source, args.check, source=True)
    if args.series:
        for view in PROBES:
            sky = 'golden' if view == 'sun' else 'sunny'
            for mode in ('still', 'moving'):
                measure(view, Path(f'{args.series}-{view}-{sky}-{mode}.png'), args.check)
