"""Entrance to Jiang'an Library. Optional references remain outside the repo.

Measure repetition across the height of the visible stair and in the faces
of the stones, not absolute elevations. The camera and grade for converting
horizontal pixels to approximate metres come from the project. See
docs/LIBRARY_STAIRS.md for the sources and uncertainty.
"""

import argparse
from pathlib import Path

import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter1d, map_coordinates


# x span, upper edge at either end, lower edge at either end. Use the full
# height including weak and partially occluded risers. Coordinates in px.
BANDS = {
    'near': [(8, 185, 1692, 1694.4, 1840, 1844.6),
             (185, 532, 1694.4, 1700.8, 1844.6, 1857.8)],
    'architect': [(987, 1095, 1395.5, 1395.8, 1435.6, 1436.3),
                  (1174, 1324, 1396.7, 1397.2, 1436.1, 1437.5),
                  (1681, 1839, 1399.2, 1399.7, 1438.1, 1438)],
    'square': [(369, 400, 498, 498, 531, 531),
               (584, 616, 498.7, 498.7, 530.8, 530.2),
               (761, 839, 498.8, 498.7, 527.7, 527.4),
               (936, 967, 498.6, 498.6, 527, 527)]
}
SIZES = {'near': (2429, 1864), 'architect': (2498, 1480),
         'square': (1024, 682), 'render': (1024, 682)}


def pixels(name, path):
    with Image.open(path) as image:
        if image.size != SIZES[name] and not (name == 'render' and image.size == (1072, 710)):
            raise ValueError(f"{name} needs original size {SIZES[name]}")
        return np.asarray(image.convert('L'), dtype=float)


def cycles(image, band):
    """Dampen the end rows. Take a median over columns, not a vote on steps."""
    left, right, top0, top1, low0, low1 = band
    x = np.arange(left, right)
    t = (x-left)/(right-left)
    top, low = top0 + (top1-top0)*t, low0 + (low1-low0)*t
    f = np.arange(256)/256
    y = top + f[:, None]*(low-top)
    block = map_coordinates(image, [y, np.broadcast_to(x, y.shape)], order=1)
    block = np.clip(block - np.median(block, axis=0), -35, 35)
    block -= gaussian_filter1d(block, 256*.077, axis=0)
    freq = np.linspace(4, 12, 321)
    spectrum = np.exp(-2j*np.pi*np.outer(freq, f)) @ (block*np.hanning(256)[:, None])
    strength = np.median(abs(spectrum), axis=1)
    eight, nine = np.interp([8., 9.], freq, strength)
    print(f"  x {left}:{right} peak {freq[strength.argmax()]:.2f} "
          f"amplitudes 8 / 9 {eight:.1f} / {nine:.1f}")


def pitch(block, lo, hi, unsigned):
    """Horizontal variation. A sharp joint can also give a half-pitch peak."""
    period = np.linspace(lo, hi, 501)
    x = np.arange(block.shape[1])
    signal = block - gaussian_filter1d(block, lo*.23, axis=1)
    phase = np.exp(-2j*np.pi*np.outer(1/period, x))
    mag = abs((abs(signal) if unsigned else signal) @ (phase*np.hanning(len(x))).T)
    power = np.mean(mag**2, axis=0)
    return period[power.argmax()], power.max()/max(np.median(power), 1e-9)


def scale(column):
    """Local pixels per metre halfway up the previous entrance model."""
    eye = np.array([-81.73, 2.15, 153.01])
    aim = np.array([-125.63, 14.81, 81.34])
    sight = aim-eye
    sight /= np.linalg.norm(sight)
    across = np.cross(sight, [0., 1., 0.])
    across /= np.linalg.norm(across)
    focal = 341/np.tan(np.deg2rad(38.55/2))
    axis = np.array([62.72, 0., -60.63])
    axis /= np.linalg.norm(axis)
    u = np.linspace(-43., 43., 1721)
    v = 6 - 2.05*(u/43.575)**2 - 1.8
    delta = (np.array([-107.50, .75, 88.225]) - eye +
             np.outer(u, axis) + np.outer(v, np.cross(axis, [0., 1., 0.])))
    x = 512 + focal*(delta @ across)/(delta @ sight)
    return np.interp(column, x, np.gradient(x, u))


def contrast(image, left, right, top, low):
    """Exclude the upper landing and the foot, compare separate faces."""
    block = image[top:low, left:right]
    quant = np.percentile(block, [10, 50, 90])
    variation = np.median(np.std(block, axis=1))
    print(f"  x {left}:{right} Y10/50/90 {quant.round(1)} "
          f"median row std {variation:.2f}")


def compare(name, path):
    print(name, path.name)
    image = pixels(name, path)
    for band in BANDS.get(name, []):
        cycles(image, band)
    if name == 'near':
        for x, end, y in [(5, 510, 1692), (660, 1210, 1700),
                          (1210, 1722, 1704), (1871, 2428, 1701)]:
            length, strength = pitch(image[y:1847 if x == 5 else 1858, x:end], 18, 75, True)
            print(f"  x {x}:{end} joint pitch {length:.2f}px, peak/median {strength:.1f}")
    if name == 'square':
        for x, end, y in [(550, 623, 500), (764, 842, 501), (926, 968, 499)]:
            length, strength = pitch(image[y:526, x:end], 4, 16, False)
            ppm = scale((x+end)/2)
            print(f"  x {x}:{end} pitch {length:.2f}px, peak/median {strength:.1f}, "
                  f"scale {ppm:.2f}px/m, estimate {length/ppm:.3f}m")
        contrast(image, 592, 622, 510, 527)
        contrast(image, 764, 842, 501, 525)
        contrast(image, 936, 967, 501, 525)
    if name == 'render':
        # Centre the same rays at either supported landscape size.
        h, w = image.shape
        for band in [(592, 622, 508, 521), (764, 842, 500, 519), (936, 967, 500, 518)]:
            box = (np.array(band)-[512, 512, 341, 341])*h/682+[w/2, w/2, h/2, h/2]
            contrast(image, *np.rint(box).astype(int))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    for name in SIZES:
        parser.add_argument('--'+name, type=Path, nargs='+')
    args = vars(parser.parse_args())
    if not any(args.values()):
        parser.error("Pass at least one reference or full-size library render")
    for name, paths in args.items():
        for path in paths or []:
            compare(name, path)


if __name__ == '__main__':
    main()
