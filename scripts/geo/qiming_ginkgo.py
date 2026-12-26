"""Replace the former line of conifers at Qiming only after the stable
campus planting pass. Geometry uses the registered A frame. See the
independent check in fit_qiming_walk.py and the limits in docs/WINGS.md.
"""
import json
from math import dist, hypot
from pathlib import Path
from shapely.geometry import Point, Polygon

data = Path(__file__).resolve().parents[2]/'data'
spec = json.loads((data/'qiming-avenue.json').read_text())
origin = (-62.49, 197.81-json.loads((data/'qiming-position.json').read_text())['north'])
length = hypot(-110.65, 79.89)
a, b = -110.65/length, 79.89/length


def site(u, d):
    v = spec['centre'][0]+spec['centre'][1]*u+d
    return origin[0]+a*u-b*v, origin[1]+b*u+a*v


def lamps():
    for u in spec['lamps']:
        for d in spec['sides']:
            yield site(u, d)


def avenue(canopy, furniture, paths, campus, water, shells):
    beds = [Polygon([site(u, d) for d, order in zip(spec['width'], [span, span[::-1]])
                     for u in order]) for span in spec['spans']]
    for bed in beds:
        assert campus.covers(bed) and bed.distance(water) > 2
        assert bed.distance(shells) > 4 and bed.disjoint(paths)
        assert all(bed.distance(Point(row[:2])) > .75 for row in furniture)
    old = {tuple(p) for p in spec['old']}
    change = [i for i, p in enumerate(canopy) if tuple(p[:2]) in old]
    assert len(change) == len(old) == 13 and all(canopy[i][3] == 2 for i in change)
    roots = [row[:2] for i, row in enumerate(canopy) if i not in change]
    widths = {}
    for j, (u, d, h, width) in enumerate(spec['trees']):
        root = tuple(round(t, 1) for t in site(u, d))
        assert any(bed.contains(Point(root)) for bed in beds)
        assert min(dist(root, p) for p in roots) > 6.
        assert min(dist(root, p) for p in lamps()) > 1.8
        tree = [*root, h, 4]
        if j < len(change):
            canopy[change[j]] = tree
        else:
            canopy.append(tree)
        roots.append(root)
        widths[root] = width
    assert all(any(bed.contains(Point(p)) for bed in beds) for p in lamps())
    print('Qiming ginkgos, replaced sites, bollard lights', len(widths), len(change), len(list(lamps())))
    return widths
