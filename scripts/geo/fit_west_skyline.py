"""Estimate a shared western skyline from two calibrated plaza cameras.

All coordinates in west.json are unscaled pixel indices, (column, row).
The silhouettes can include several slabs on one ray. The result is an
effective group height for rendering, never a per-address measurement.
"""
import argparse
import gzip
import json
from pathlib import Path

import numpy as np
import shapely as sh

from plaza_lens import PlazaLens

ROOT = Path(__file__).resolve().parents[2]
DATA = ROOT / 'data/geo/context'
# Preset, native image size, source number, vertical search interval.
VIEWS = {
    'day': ('bridgePhoto', (1024, 682), 1700, (183, 209)),
    'golden': ('sun', (1000, 667), 35705, (258, 282)),
}


def sites():
    study = json.loads((DATA/'west.json').read_bytes())
    source = json.loads(gzip.decompress((DATA/'source.json.gz').read_bytes()))
    provenance = json.loads(gzip.decompress((DATA/'provenance.json.gz').read_bytes()))
    blocks = json.loads((ROOT/'public/data/context.json').read_bytes())['buildings']
    lot, = [sh.Polygon(row[4]) for row in source['vectors']
            if row[:4] == [study['parcel'], 3, 'land', 'residential']]
    samples = []
    for entry in study['estimates']:
        key, = [k for k, row in enumerate(source['buildings']) if row[0] == entry['id']]
        assert source['buildings'][key][3:5] == [None, None]
        idx, = [i for i, (k, _) in enumerate(provenance['buildings']) if k == key]
        height, ring = blocks[idx]
        basis = provenance['buildings'][idx][1]
        assert (height, basis) in {(entry['old'], 'estimate+WSF'),
                                   (study['height'], 'estimate+WSF+west')}
        poly = sh.Polygon(ring)
        assert poly.intersection(lot).area > .999*poly.area
        samples.append((idx, poly, entry))
    assert len(set(i for i, _, _ in samples)) == len(samples) == 3
    return blocks, samples, study['height']


def detect(folder, view, columns):
    from PIL import Image
    from scipy.ndimage import gaussian_filter

    _, size, number, (start, end) = VIEWS[view]
    with Image.open(folder / f'{number}-0.jpg') as photo:
        assert photo.size == size
        gray = np.asarray(photo.convert('RGB'), float) @ [.2126, .7152, .0722]
    # Strongest downward drop in brightness after smoothing. Three columns
    # reduce sensitivity to JPEG edges without joining the gaps between roofs.
    dy = -gaussian_filter(gray, [1., .7], order=[1, 0])
    return [[x, start + int(np.argmax(np.median(dy[start:end, x-1:x+2], axis=1)))]
            for x in columns]


def solve(poly, lens, marks):
    origin = lens.eye[[0, 2]]
    estimates = []
    for x, y in marks:
        ray = lens.direction(np.array([x+.5, y+.5]))
        horizontal = ray[[0, 2]]
        chord = poly.intersection(sh.LineString([origin, origin+4500*horizontal]))
        if chord.is_empty:
            raise ValueError(f'No footprint in direction {(x, y)}')
        t = chord.distance(sh.Point(origin))/np.linalg.norm(horizontal)
        estimates.append(lens.eye[1]+t*ray[1])
    return estimates


def residuals(poly, h, lens, marks):
    """Signed vertical error of the highest projected roof edge for each column."""
    x, z = poly.exterior.xy
    roof = np.column_stack((x, np.full(len(x), h), z))
    projected = lens.project(roof-lens.eye)
    errors = []
    for col, row in marks:
        x = col+.5
        y = min(a[1]+(x-a[0])*(b[1]-a[1])/(b[0]-a[0])
                for a, b in zip(projected[:-1], projected[1:])
                if min(a[0], b[0]) <= x < max(a[0], b[0]))
        errors.append(y-row-.5)
    return errors


def compare_heights(root, samples):
    import height_check as hc

    bounds = (103.975, 30.551, 103.986, 30.573)
    grid = hc.pixel_centers(root, bounds)
    outlines, heights = hc.footprints(root, bounds)
    index = sh.STRtree(outlines)
    for i, poly, _ in samples:
        count, median, *_ = hc.compare_grid(poly, *grid)
        iou, h = hc.compare_shape(poly, index, outlines, heights)
        print(i, 'CNBH pixels / median:', count, median, 'GloBFP IoU / height:', iou, h)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--photos', type=Path, help='Optional local copies of 1700-0.jpg and 35705-0.jpg')
    parser.add_argument('--heights', type=Path, help='Optional files for height_check.py')
    args = parser.parse_args()
    _, samples, height = sites()
    medians = []
    for name, (preset, size, _, _) in VIEWS.items():
        lens = PlazaLens(preset, *size)
        fitted, before, after = [], [], []
        for i, poly, entry in samples:
            marks = entry[name]
            assert len(marks) == 7 and len({x for x, _ in marks}) == 7
            if args.photos:
                assert detect(args.photos, name, [x for x, _ in marks]) == marks
            fitted.append(np.median(solve(poly, lens, marks[::2])))
            before.append(residuals(poly, entry['old'], lens, marks))
            after.append(residuals(poly, height, lens, marks))
        print(name, 'fit medians (m):', np.round(fitted, 2))
        medians.append(np.median(fitted))
        for label, cols in [('all', slice(None)), ('held out', slice(1, None, 2))]:
            old, new = [np.abs(errors)[:, cols].mean() for errors in (before, after)]
            print(f'{label} mean absolute error (px): {old:.2f} -> {new:.2f}')
            assert new < old
    mean = np.mean(medians)
    print(f'Equal view weights: {mean:.2f} m, rounded to {height} m.')
    assert round(mean) == height
    if args.heights:
        compare_heights(args.heights, samples)


if __name__ == '__main__':
    main()
