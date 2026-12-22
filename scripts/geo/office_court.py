"""Use the existing curb vertices for the paving behind Mingyuan.
The trees are estimates from the university's oblique plan. See MINGYUAN.md.
"""
import json
from pathlib import Path

from shapely.geometry import Point, Polygon

from .east_court import Wall

court = json.loads((Path(__file__).resolve().parents[2] / 'data/mingyuan-court.json').read_text())
wall = Wall(*court['origin'], *court['axis'])


def positions():
    for i, v in enumerate(court['rows']):
        for j in range(court['count']):
            yield i, j, court['first'] - j * court['step'], v


def edge(areas, key, first, last, count):
    # Pick the existing segment by its ends and number of points. Do not
    # depend on Shapely's choice of the starting corner or orientation.
    start, stop = list(wall(*first)), list(wall(*last))
    matches = []
    for area in areas:
        if area['id'] != key:
            continue
        ring = area['plan'][0]
        a = [i for i, p in enumerate(ring) if Point(p).distance(Point(start)) < .011]
        for i in a:
            for step in (-1, 1):
                chain = [ring[(i + step*k) % len(ring)] for k in range(count)]
                if Point(chain[-1]).distance(Point(stop)) < .011:
                    matches.append(chain)
    result, = matches
    return result


def pave(areas, emit, clear, campus):
    wing = edge(areas, 'curb', (-19.57, -.48), (31.87, -69.49), 9)
    tower = edge(areas, 'curb', (32.12, -31.17), (-1.10, -.485), 7)
    front = edge(areas, 'mingyuan-apron', (-1.077, -.467), (-19.595, -.46), 2)
    apron = Polygon(wing + tower + front)
    assert apron.is_valid and campus.contains(apron) and clear.disjoint(apron)
    assert 2373 < apron.area < 2374
    shared = 0
    for area in areas:
        if area['layer'] == 'campus':
            continue
        poly = Polygon(area['plan'][0], area['plan'][1:])
        if apron.intersects(poly):
            joint = apron.intersection(poly)
            assert not joint.area and area['id'] in ('curb', 'mingyuan-apron')
            shared += joint.length
    assert 210 < shared < 211
    radius = court['wells'] / 2
    holes = [wall.rect(u-radius, u+radius, v-radius, v+radius).exterior
             for _, _, u, v in positions()]
    pad = Polygon(apron.exterior, holes)
    assert pad.is_valid and len(pad.interiors) == 21
    emit('mingyuan-court', 'plaza', pad)
    print('Mingyuan court', round(apron.area, 2), 'm², stone', round(pad.area, 2),
          'm², shared edges', round(shared, 2), 'm, wells', len(holes))


def planting(canopy, furniture, campus, shells, water, paths):
    # Grow the middle row a little taller. Keep the two deciduous rows
    # outside it. Height, profile and seasonal palette are illustrative.
    spread = {}
    for i, j, u, v in positions():
        point = [round(t, 1) for t in wall(u, v)]
        x, z = point
        root = Point(x, z)
        assert campus.contains(root) and shells.distance(root) > 6
        assert water.distance(root) > 2 and paths.distance(root) > 2
        assert all((x-a)**2 + (z-b)**2 > 5.1**2 for a, b, *_ in canopy)
        assert all((x-a)**2 + (z-b)**2 > 2.5**2 for a, b, *_ in furniture)
        height = court['heights'][i][j]
        spread[x, z] = abs(court['signedWidths'][i][j])
        canopy.append([x, z, height, 1 if i == 1 else 4])
    return spread
