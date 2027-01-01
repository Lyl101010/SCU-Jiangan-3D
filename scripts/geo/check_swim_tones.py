"""Sample surfaces in matching 1300 by 881 swim-hall corner views.

Pass one or more images at this calibration. See docs/ARENA.md. This
reads an existing local image and only prints summary statistics.
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

from fit_aquatic import project, references

# Rectangles in the hall's frame, y relative to the 0.094 m apron.
samples = {
    'near lane': (-45.5, -41.6, 32, 38, -.038),
    'mid lane': (-46, -41.6, 13, 28, -.038),
    'far lane': (-46, -41.65, -16, 12, -.038),
    'pavers': (-40.44, -38.71, -9, 29, 0),
    'return': (-40.76, -38.92, 32.6, 37.8, -.038),
    'plaza': (-37.89, -28.11, 36.19, 39, -.038),
    'colonnade': (-38.57, -36.61, -6, 24, 0),
    'under': (-35.74, -33, 21.63, 23, 0)
}


def report(path):
    ref = references['summer']
    dims = tuple(ref['viewport'])
    with Image.open(path) as im:
        if abs(im.width/im.height - dims[0]/dims[1]) > .003:
            raise ValueError('Expected a summerStreet frame or its reference')
        rgb = np.asarray(im.resize(dims).convert('RGB'), float)
    print(Path(path).name, 'samples / mean RGB / mean-channel percentiles 10, 50, 90')
    for name, (a, b, c, d, y) in samples.items():
        quad = project(np.array(ref['camera']), ref,
                       [[a, y, c], [b, y, c], [b, y, d], [a, y, d]])
        mask = Image.new('L', dims)
        ImageDraw.Draw(mask).polygon([tuple(np.round(pt, 2)) for pt in quad], fill=1)
        pixels = rgb[np.asarray(mask, bool)]
        print(name, len(pixels), pixels.mean(0).round(1),
              np.percentile(pixels.mean(1), [10, 50, 90]).round(1))


if __name__ == '__main__':
    if len(sys.argv) < 2:
        sys.exit('check_swim_tones.py summerStreet-render.png [...]')
    for arg in sys.argv[1:]:
        report(arg)
