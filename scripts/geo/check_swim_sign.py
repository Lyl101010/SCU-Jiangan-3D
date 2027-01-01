"""Compare lettering in the two oblique SCU views with matching renders.

Measure luminance inside the estimated sign plane. This returns summary
numbers only. No pixel data or lettering is transferred into the model.
"""
import argparse
from pathlib import Path

import numpy as np
from PIL import Image
from scipy.ndimage import find_objects, label, map_coordinates

from fit_aquatic import references, project


def read(path, view):
    ref = references[view]
    camera = np.array(ref['camera'])
    with Image.open(path) as raw:
        if abs(raw.width / raw.height - ref['viewport'][0] / ref['viewport'][1]) > .004:
            raise ValueError(f'{path} must be the full photograph or calibrated view')
        image = np.asarray(raw.convert('RGB'))
        scale = np.array(raw.size) / ref['viewport']
    v = np.arange(15.22, 24.27, .01)
    y = np.arange(15.46, 12.63, -.01)
    z, h = np.meshgrid(v, y)
    pts = np.stack([np.full_like(z, -34.9), h - .094, z], axis=-1)
    uvs = project(camera, ref, pts) * scale - .5
    rgb = np.stack([map_coordinates(channel, [uvs[:, :, 1], uvs[:, :, 0]],
                                    order=1, output=float) for channel in image.transpose(2, 0, 1)], axis=-1)
    brightness = rgb @ [.2126, .7152, .0722]
    white = brightness > (160 if view == 'summer' else 129)
    wide = white.mean(axis=1) > .15
    runs = find_objects(label(wide)[0])
    print(path.name, 'upper/lower limits, m',
          [(round(float(y[i.start]), 2), round(float(y[i.stop-1]), 2)) for i, in runs if i.stop-i.start > 4])
    for line, low, high in [('Chinese', 13.68, 15.14), ('English', 13.04, 13.46),
                            ('gap', 13.48, 13.65)]:
        mask = (h >= low) & (h <= high) & (z > 15.36) & (z < 24.1)
        paint = rgb[mask & white]
        print(line, 'bright %', round(100 * white[mask].mean(), 1),
              'median RGB', np.median(paint, axis=0).round(1) if len(paint) else '-',
              'L', np.percentile(brightness[mask], [10, 50, 90]).round(1))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('view', choices=('summer', 'opening'))
    parser.add_argument('images', type=Path, nargs='+')
    args = parser.parse_args()
    for path in args.images:
        read(path, args.view)
