"""Compare the southern forecourt and its sides at native 10 m resolution.

Contains modified Copernicus Sentinel data 2026. See docs/VEGETATION.md.
These are mixed cells. The contrast distinguishes broad vegetation zones,
not species, individual trees, paving material or surveyed kerb lines.
"""
import argparse
import json
from pathlib import Path

import numpy as np
from plaza_signal import centres
from vegetation import META, ndvi


def samples(cache):
    root = Path(__file__).resolve().parents[2]
    study = json.loads((root / 'data/south-gate-study.json').read_text())
    x, z = centres()
    x, z = x - study['origin'][0], z - study['origin'][1]
    a, b = study['edge']
    norm = np.hypot(a, b)
    u, v = (a*x+b*z)/norm, (a*z-b*x)/norm
    stack = np.stack([ndvi(scene, cache) for scene in META['scenes']])
    print('Dates', *[s['date'] for s in META['scenes']])
    print('Lateral interval, cell centres, valid per date, medians, pooled, shifted range')
    for lo, hi in [(-90, -55), (-50, -27.5), (-27.5, 27.5), (27.5, 50), (55, 90)]:
        shifted = []
        for du in (-5, 0, 5):
            for dv in (-5, 0, 5):
                band = ((u+du >= lo) & (u+du < hi) & (v+dv >= 4) & (v+dv < 27))
                values = stack[:, band]
                if not du and not dv:
                    count = band.sum()
                    alive = np.isfinite(values).sum(axis=1)
                    by_date = np.nanmedian(values, axis=1)
                    pooled = np.nanmedian(values)
                if np.isfinite(values).any():
                    shifted.append(np.nanmedian(values))
        print([lo, hi], count, alive, by_date.round(3), round(pooled, 3),
              np.round([min(shifted), max(shifted)], 3))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    source = parser.add_mutually_exclusive_group(required=True)
    source.add_argument('--cache', type=Path)
    source.add_argument('--upstream', action='store_true')
    samples(parser.parse_args().cache)
