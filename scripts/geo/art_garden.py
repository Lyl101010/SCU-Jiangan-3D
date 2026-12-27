"""Photo-informed trees for the Arts College lawn and court.

Only the visible crowns are observed. Each base, species index and
height is illustrative. The same rows drive walking and ground shading.
"""
import json
import math
from pathlib import Path

from shapely.geometry import Point, Polygon

spec = json.loads((Path(__file__).resolve().parents[2]/'data/art-garden.json').read_text())


def planting(canopy, fixtures, campus, shells, water, areas):
    paving = [Polygon(a['plan'][0], a['plan'][1:]) for a in areas
              if a['layer'] in ('road', 'path', 'plaza', 'curb')]
    for item in spec['trees']:
        old = item['from']
        x, z, height, kind = row = item['to']
        assert 5 < height < 18 and kind in range(6)
        assert (-545 < x < -510 and 200 < z < 239) or (-581 < x < -550 and 188 < z < 215)
        p = Point(x, z)
        assert campus.contains(p) and p.distance(shells) > 3.5 and p.distance(water) > 3
        curb = min(p.distance(g) for g in paving)
        assert curb > .95, (x, z, curb)
        assert min(math.hypot(x-a, z-b) for a, b, *_ in fixtures) > 3
        if old is not None:
            assert canopy.count(old) == 1, old
            canopy[canopy.index(old)] = row
        else:
            canopy.append(row)
        assert canopy.count(row) == 1
        gap = min(math.hypot(x-a, z-b) for a, b, *_ in canopy if (x, z) != (a, b))
        assert gap > 5, (x, z, gap)
        print(item['side'], 'nearest paving and stem', round(curb, 2), round(gap, 2))
