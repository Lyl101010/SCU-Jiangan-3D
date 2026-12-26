"""Late, local paving cut for the short West 6–7 lane. See docs/WEST_LANE.md."""
import json
import math
from pathlib import Path

import shapely as sh
from shapely.geometry import LineString, MultiPoint, Polygon

spec = json.loads((Path(__file__).resolve().parents[2]/'data/west-lane.json').read_text())
A, B = spec['origin'], spec['end']
length = math.dist(A, B)
C, S = (A[1]-B[1])/length, (A[0]-B[0])/length


def point(x, d):
    return (A[0]+C*x-S*d, A[1]-S*x-C*d)


def local(x, z):
    return (C*(x-A[0])-S*(z-A[1]), -S*(x-A[0])-C*(z-A[1]))


def grid(pts):
    return sh.set_precision(Polygon([point(*p) for p in pts]), .01)


def strip(l, r, a, b):
    return grid([(l, a), (l, b), (r, b), (r, a)])


def surfaces():
    # The brickwork narrows only along the part seen between the two
    # junctions. The two transverse courtyard paths keep their widths.
    w = spec['width']/2
    plaza = grid([(-16.1, 4.66), *spec['left'], (-w, 18.22),
                  *spec['right'], (19.78, 4.66), (4.4, 4.66), (-4.4, 4.66)])
    lane = grid([(-w, 18.22), (-w, 77.9), (-3.35, 79.56), (-3.76, 80.83),
                 (-4.4, 82.12), (4.4, 82.12), (3.76, 80.83), (3.35, 79.56),
                 (w, 77.9), (w, 18.69)])
    links = strip(-4.41, -w+.05, 35.08, 40.55).union(strip(w-.05, 4.41, 39.52, 44.97))
    return plaza, lane.union(links)


def pave(areas, ways, paint, emit, campus, water, shells):
    way = next(w for w in ways if w['id'] == 'w484351210')
    assert way['path'][:2] == [A, B] and way['width'] == 8.8
    forecourt, centre = surfaces()
    cut = strip(-4.6, 4.6, 4.66, 82.12)
    paths = centre.union(forecourt)
    assert campus.covers(paths) and paths.disjoint(water) and paths.disjoint(shells)
    # Remove the old roadside sidewalk strips. Leave a short walk to
    # the blue door, and leave the existing south and north roads intact.
    trim = strip(-6.51, 6.51, 6.68, 81.90)
    on_axis = strip(-.24, .24, 4.68, 82.10)
    lots = areas[:]
    areas.clear()
    joins = []
    replaced = 0
    old = 0
    for item in lots:
        if item['layer'] not in ('plaza', 'path', 'road', 'curb', 'sport'):
            areas.append(item)
            continue
        p = Polygon(item['plan'][0], item['plan'][1:])
        if item['layer'] == 'road' and p.intersects(cut):
            assert p.covers(on_axis)
            old += p.intersection(cut).area
            p = sh.set_precision(p, .01).difference(cut)
            emit(item['id'], 'road', p)
            replaced += 1
        elif item['layer'] == 'curb' and (p.intersects(paths) or p.intersects(trim)):
            p = p.difference(trim).difference(paths.buffer(.02, quad_segs=1))
            emit(item['id'], 'curb', p)
            continue
        else:
            areas.append(item)
        if p.distance(paths) < .06:
            joins.append(p)
    assert replaced == 1 and 680 < old < 685
    # Use the eight existing centimetre-grid corners. Independent cuts
    # would leave thin gaps, or overlapping slivers beside the crossings.
    corners = MultiPoint(sh.get_coordinates(joins))
    centre = sh.snap(centre, corners, .06)
    forecourt = sh.snap(forecourt, corners, .06)
    seams = [p.intersection(centre.union(forecourt)) for p in joins]
    print('Common edges', [(round(g.length, 3), round(g.area, 6)) for g in seams])
    assert len(seams) == 3 and sum(g.area for g in seams) < .0001
    assert sum(g.length for g in seams) > 28.45
    assert centre.is_valid and forecourt.is_valid and centre.intersection(forecourt).area < .001
    assert centre.union(forecourt).buffer(.011).covers(on_axis)
    emit('west-yard', 'path', forecourt)
    emit('west-lane', 'path', centre)
    # Both generated crossings and the two thin stripes are wholly
    # inside the replaced band. Do not shorten unrelated paint strokes.
    removed = []
    for mark in paint:
        x, z, u, v, kind = mark
        if cut.contains(LineString([(x, z), (u, v)])):
            removed.append(mark)
    assert len(removed) == 16 and sum(m[4] == 2 for m in removed) == 14
    paint[:] = [p for p in paint if p not in removed]
    print('West lane, asphalt to court and bricks, paint removed:',
          round(old, 2), round(forecourt.area, 2), round(centre.area, 2), len(removed))
