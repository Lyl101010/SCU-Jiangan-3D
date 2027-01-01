"""Estimated broadleaf row along the west edge of the swimming hall lane."""
import json
import math
from pathlib import Path

from shapely.geometry import Point, Polygon

root = Path(__file__).resolve().parents[2]/'data'
site = json.loads((root/'aquatic-site.json').read_text())
spec = json.loads((root/'aquatic-row.json').read_text())
origin = site['origin']
c, s = math.cos(site['yaw']), math.sin(site['yaw'])


def world(u, v):
    return [origin[0]+u*c+v*s, origin[1]-u*s+v*c]


def planting(canopy, hedges, furniture, campus, shells, water, paths, areas):
    rings = next(a['plan'] for a in areas if a['id'] == 'swim-apron')
    apron = Polygon(rings[0], rings[1:])
    a, b, lo, hi = site['bed']
    lawn = Polygon([world(a, lo), world(b, lo), world(b, hi), world(a, hi)])
    assert apron.contains(lawn)
    widths, checks = {}, []
    for u, v, h, kind, scale in spec['row']:
        xy = [round(t, 1) for t in world(u, v)]
        p = Point(xy)
        assert lawn.contains(p) and campus.contains(p)
        dist = [p.distance(g) for g in (lawn.boundary, paths, shells, water)]
        dist += [min(math.dist(xy, t[:2]) for t in group) for group in (canopy, hedges, furniture)]
        assert all(a > b for a, b in zip(dist, [.5, 4, 6, 10, 5, 3, 4])), (xy, dist)
        checks.append(dist)
        widths[tuple(xy)] = scale
        canopy.append([*xy, h, kind])
    print('Pool verge', len(widths), 'stems. Minima in m, grass edge, paths, shells, water, other trees, shrubs, furniture',
          [round(min(col), 2) for col in zip(*checks)])
    return widths
