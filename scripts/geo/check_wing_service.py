"""Compare medians and spread in a fixed B elevation and an optional panorama.

Run tests/service-view.mjs first. Use unlabelled canvases for full scenes,
or pass the 1610 by 1080 original as a private local input. These numbers
include perspective, shadows, transmitted light and differing exposures.
"""
from pathlib import Path
import argparse

import numpy as np
from PIL import Image

from fit_wing_service import image, on_wall, pose, model, photo, heights


def samples():
    stops = np.array(model['stops'])
    view = pose(stops, heights)[0]
    result = {}
    for i, (right, width) in enumerate(zip(stops, model['grilles'])):
        start = stops[i-1] if i else .9
        vent = right-width
        for k, high in enumerate(heights):
            low = heights[k-1] if k else .275
            # Keep clear of the mid-rail and most of the lower cabinets.
            fractions = np.r_[np.linspace(.15, .385, 15), np.linspace(.60, .89, 15)]
            y = low+(high-low)*(fractions if k else np.linspace(.67, .878, 20))
            for a, b, key in [(start, vent, 'wide' if i == 9 else 'narrow'), (vent, right, 'metal')]:
                x = np.linspace(a+.14, b-.14, 29)
                uv = image(view, on_wall(x), y).reshape(-1, 2)/photo['size']
                valid = (uv[:, 0] > .04) & (uv[:, 0] < .84) & (uv[:, 1] > .21)
                result.setdefault((key, 'upper' if k else 'ground'), []).extend(uv[valid])
    return result


def compare(path, locations):
    with Image.open(path) as picture:
        if picture.size == (1610, 1080):
            dx, dy = photo['crop']
            picture = picture.crop((dx, dy, 1610-dx, 1080-dy))
        w, h = picture.size
        if abs(w/h-1280/848) > .002:
            raise ValueError('Expected the wingLouvres view at a 1280:848 aspect ratio')
        source = np.array(picture.convert('RGB'))
    print(path.name, w, h)
    for key, uv in locations.items():
        x, y = (np.array(uv)*[w, h]).astype(int).T
        selected = source[y, x]
        median = np.rint(np.median(selected, axis=0)).astype(int)
        spread = np.rint(np.percentile(selected[:, 1], [10, 90])).astype(int)
        print(*key, 'RGB', *median, 'green p10/p90', *spread)


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('files', nargs='+', type=Path)
    locations = samples()
    for f in parser.parse_args().files:
        compare(f, locations)
