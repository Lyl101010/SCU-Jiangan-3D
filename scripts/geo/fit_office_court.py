"""Check the courtyard across two scales of SCU's schematic map.

Optional --cache or --upstream uses 10 m Sentinel-2 cells to check the
broad direction of the vegetation signal, never the species or count.
"""
import argparse
import json
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[2]
court = json.loads((ROOT / 'data/mingyuan-court.json').read_text())
axis = np.array(court['axis'])
u = axis / np.linalg.norm(axis)
basis = np.column_stack([u, [-u[1], u[0]]])


def local(points):
    return (np.array(points) - court['origin']) @ basis


def fit():
    data = json.loads((ROOT / 'public/data/layout.json').read_text())
    plans = {b['id']: b['plan'][0] for b in data['buildings']}
    a, b = local([plans[key][idx] for key, idx in court['frontCorners']])
    print('anchor corners (u,v)', a.round(2), b.round(2))
    assert abs(b[0] - a[0]) < 1.3
    for mark in court['marks']:
        left, right = np.asarray(mark['edge'])[:, 0]
        fraction = (np.asarray(mark['trunks']) - left) / (right - left)
        rows = a[1] + fraction * (b[1] - a[1])
        print('row centres (v)', rows.round(2), 'spacing', -np.diff(rows).round(2))
        # Check whether both hand readings support the chosen placement.
        assert np.max(np.abs(rows - court['rows'])) < 1.5
    y = court['marks'][0]['lineY']
    print('visible crown clusters', len(y), 'vertical gaps (px)', np.diff(y))


def signal(cache):
    from plaza_signal import centres
    from vegetation import META, ndvi

    x, z = centres()
    u, v = local(np.column_stack([x.ravel(), z.ravel()])).T
    values = np.stack([ndvi(date, cache).ravel() for date in META['scenes']])
    print('NDVI, centres per region, median by date, pooled median, shifted min, max')
    # Compare a 16 m band with the two sides of the rear yard. Each
    # region is narrow. Report sensitivity to a half-cell shift as well.
    for left, right in [(-72, -64), (-64, -48), (-48, -31)]:
        moved = []
        for du in (-5, 0, 5):
            for dv in (-5, 0, 5):
                region = ((u+du >= -12) & (u+du < 31) &
                          (v+dv >= left) & (v+dv < right))
                sample = values[:, region]
                if not du and not dv:
                    count = region.sum()
                    by_date = np.nanmedian(sample, axis=1)
                    pooled = np.nanmedian(sample)
                if np.isfinite(sample).any():
                    moved.append(np.nanmedian(sample))
        print(left, right, count, by_date.round(3),
              *np.round([pooled, min(moved), max(moved)], 3))


if __name__ == '__main__':
    p = argparse.ArgumentParser(description=__doc__)
    source = p.add_mutually_exclusive_group()
    source.add_argument('--cache', type=Path)
    source.add_argument('--upstream', action='store_true')
    args = p.parse_args()
    fit()
    if args.cache or args.upstream:
        signal(args.cache)
