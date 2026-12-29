"""Measure the open sky in the artPassage perspective, 1280 × 856.

Local inputs only. The comparison is of tone distributions, not whether
individual clouds line up. The SCU reference is not included.
"""
from pathlib import Path
import argparse

import numpy as np
from PIL import Image


def measure(path):
    # Bounds inside the gap between the canopy, the wall and the right tree.
    with Image.open(path) as im:
        if im.size != (1280, 856):
            raise ValueError(f'Expected 1280 x 856: {path}')
        rgb = np.array(im.convert('RGB').crop((497, 20, 969, 317)), dtype=np.float32)
    y, x = np.mgrid[20:317, 497:969]
    # Exclude a small dark blemish in the comparison image.
    valid = (x - 759) ** 2 + (y - 143) ** 2 >= 18 ** 2
    brightness = rgb @ np.array([.2126, .7152, .0722])
    # Projection of the model sun for artPassage, not a measured azimuth.
    radius = np.hypot(x - 648.5, y - 197)
    centre = brightness[radius <= 8].mean()
    rim = brightness[(radius > 21) & (radius <= 31)].mean()
    # Average unsigned local change at a small and a larger separation.
    def variation(k):
        return .5 * (np.abs(brightness[k:] - brightness[:-k])[valid[k:] & valid[:-k]].mean()
                     + np.abs(brightness[:, k:] - brightness[:, :-k])[valid[:, k:] & valid[:, :-k]].mean())
    sample = brightness[valid]
    return np.r_[rgb[valid].mean(axis=0), sample.mean(), sample.std(),
                 np.percentile(sample, [5, 95]), centre-rim, variation(6), variation(32)]


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('frames', type=Path, nargs='+')
    print('RGB, Rec.709 luma mean, SD, p05/95, sun minus annulus, difference at 6/32 px')
    for path in parser.parse_args().frames:
        print(path.stem, *(f'{n:.2f}' for n in measure(path)))
