"""Check aligned oblique thumbnails of the dense wood beside the canal.

Use the aspect and lens of plazaAerial. Coordinates are projected from
the local canal axes; the source panorama is not needed or distributed.
"""
import argparse
from pathlib import Path

import numpy as np
from PIL import Image
import shapely as sh

from canal_garden import point
from fit_plaza_aerial import image, recover, size


def panels():
    q = recover()

    def sample(u0, u1, v0, v1, h):
        corners = [point(u, v) for u, v in
                   ((u0, v0), (u1, v0), (u1, v1), (u0, v1))]
        return sh.Polygon(image(q, corners, h))

    return {'ring': sample(-105, -86, -24, -13, 0),
            'verge': sample(-125, -106, 58, 91, 0),
            'fringe': sample(-61, -43, 58, 120, 12),
            'west': sample(-41, 3, 58, 120, 12),
            'middle': sample(8, 61, 58, 120, 12)}


def report(filename, zones):
    # Use the same sample spacing for captures at both resolutions.
    with Image.open(filename) as frame:
        if frame.width*size[1] != frame.height*size[0]:
            raise ValueError('Use the 760:438 plazaAerial crop')
        pixels = np.asarray(frame.convert('RGB').resize(tuple(size.astype(int)),
                            Image.Resampling.BOX), dtype=float)
    y, x = np.mgrid[:pixels.shape[0], :pixels.shape[1]]+.5
    print(filename.name)
    ref = None
    for name, region in zones.items():
        rgb = pixels[sh.contains_xy(region, x, y)]
        r, g, b = np.median(rgb, axis=0)
        luma = rgb @ np.array([.2126, .7152, .0722])
        if ref is None:
            ref = np.median(luma)
        low, median, high = np.percentile(luma, [10, 50, 90])
        print(name, len(rgb), 'RGB', np.round([r, g, b], 1),
              'median/ring %.3f P10..90/ring %.3f blue/green %.3f' %
              (median/ref, (high-low)/ref, b/max(1, g)))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('captures', type=Path, nargs='+')
    args = parser.parse_args()
    zones = panels()
    for filename in args.captures:
        report(filename, zones)
