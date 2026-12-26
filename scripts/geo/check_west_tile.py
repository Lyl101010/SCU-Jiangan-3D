"""Measure West 7 tile pitch from an optional local reference copy.

Usage: check_west_tile.py W52426098.jpg [before.png after.png ...]
Original image by Freeman Joe (CC BY-SA 3.0), 3072 x 2304. See
docs/RESIDENCE.md. No imagery is included or downloaded by this script.
"""
from pathlib import Path
import sys

import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter1d
from scipy.signal import find_peaks
from fit_west_lane import elevation, fit

patches = {
    'light green': [840, 378, 900, 453],
    'dark green': [844, 467, 900, 538],
    'white': [837, 341, 942, 356],
}
tones = {
    '6 front': [329, 124, 350, 336], '6 side': [474, 157, 489, 359],
    '7 front': [889, 125, 914, 315], '6 parapet': [302, 69, 396, 81],
    '6 low': [55, 451, 130, 465], '7 low': [839, 376, 855, 439],
    '7 base': [838, 474, 855, 520],
}


def patch(image, box):
    x, y, u, v = np.rint(np.array(box)*image.shape[1]/1080).astype(int)
    return image[y:v, x:u]


def pitch(lines, mm_per_pixel):
    # Subtract broad lighting gradients, and average the power of
    # individual lines so a tilted joint is not averaged away.
    residual = lines-gaussian_filter1d(lines, 4, axis=1)
    response = np.fft.rfft(residual*np.hanning(lines.shape[1]), 1024, axis=1)
    spectrum = (np.abs(response)**2).mean(axis=0)
    peaks = find_peaks(spectrum)[0]
    peak = max((i for i in peaks if i >= 48), key=spectrum.__getitem__)
    return 1024/peak*mm_per_pixel, spectrum[peak]/np.median(spectrum)


def measure(original):
    c = fit()
    assert original.shape == (2304, 3072, 3), 'Use the original unscaled photograph'
    for key, bounds in patches.items():
        x, y = np.reshape(bounds, (2, 2)).mean(axis=0)
        jacobian = elevation(c, [[x+1, y], [x, y+1]], 2, 1)-elevation(c, [x, y], 2, 1)
        mx, my = abs(jacobian.diagonal())*1000*1080/original.shape[1]
        luminance = patch(original, bounds)@[.21, .72, .07]
        print(key, 'horizontal %.1f mm (%.1fx), vertical %.1f mm (%.1fx)' %
              (*pitch(luminance, mx), *pitch(luminance.T, my)))


def report(path, first):
    image = np.asarray(Image.open(path).convert('RGB'))
    assert image.shape[0]*4 == image.shape[1]*3
    if first:
        measure(image)
    print(Path(path).name, 'RGB medians, 10th to 90th percentile green span')
    for key, bounds in tones.items():
        pixels = patch(image, bounds).reshape(-1, 3)
        print(key, *np.rint(np.median(pixels, axis=0)).astype(int),
              round(np.ptp(np.percentile(pixels[:, 1], [10, 90]))))


if __name__ == '__main__':
    if len(sys.argv) < 2:
        raise SystemExit(__doc__)
    for i, filename in enumerate(sys.argv[1:]):
        report(filename, i == 0)
