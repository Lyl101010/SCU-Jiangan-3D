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
    # Keep the path surface out of the planting pits. Its edge hides
    # under the masonry, at least five centimetres inside the outer face.
    a, b = [v/2-.124 for v in spec['seat'][:2]]
    for u, s in spec['beds']:
        plaza = plaza.difference(strip(u-a, u+a, s-b, s+b))
    assert len(plaza.interiors) == len(spec['beds']) == 2
    front, rear = spec['access']
    lane = grid([(-w, 18.22), (-w, front), (-w, rear), (-w, 77.9), (-3.35, 79.56), (-3.76, 80.83),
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
    landing = strip(-6.64, -spec['width']/2, *spec['access'])
    on_axis = strip(-.24, .24, 4.68, 82.10)
    lots = areas[:]
    areas.clear()
    joins = []
    approach = []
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
        elif item['layer'] == 'curb' and (p.intersects(paths) or p.intersects(trim) or p.intersects(landing)):
            p = p.difference(trim).difference(paths.buffer(.02, quad_segs=1))
            if p.intersects(landing):
                # Join the shortcut to the room's existing plinth strip. The
                # other edges land on matching points of the long brick lane.
                added = landing.difference(p)
                assert 9 < added.area < 9.5 and added.disjoint(shells)
                p = sh.set_precision(p, .01).union(landing)
                approach.append(p)
            emit(item['id'], 'curb', p)
            continue
        else:
            areas.append(item)
        if p.distance(paths) < .06:
            joins.append(p)
    assert len(approach) == 1
    step = approach[0].intersection(centre)
    assert step.area < .0001 and 2.79 < step.length < 2.81, step
    print('West blue door connection', round(step.length, 3))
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

# Synthetic rows from the earlier, road-width based generation. Work by
# exact root, not by table index, so the other districts retain their order.
old = {(-860.5, 543.7), (-826.8, 611.3), (-828.8, 603.6), (-830.9, 595.4),
       (-832.7, 587.1), (-835.1, 579.2), (-837., 571.5), (-841.4, 555.),
       (-842.9, 547.2), (-845.2, 538.9), (-844., 607.), (-857.4, 552.6),
       (-817.4, 607.3), (-841.3, 613.4), (-849., 615.3)}


def planting(canopy, hedges, seats, lights, areas, buildings):
    # Plant only inside this checked part of the courtyard.
    area = strip(-19, 21, 4.42, 82.41)

    def nearby(items, layers):
        for a in items:
            if layers and a['layer'] not in layers:
                continue
            g = Polygon(a['plan'][0], a['plan'][1:])
            if g.intersects(area):
                yield g
                if 'lowWing' in a:
                    yield Polygon(a['lowWing']['ring'])

    walls = sh.union_all(list(nearby(buildings, None)))
    ground = sh.union_all(list(nearby(areas, ['path', 'plaza', 'curb', 'road', 'sport', 'water'])))
    change = [i for i, row in enumerate(canopy) if tuple(row[:2]) in old]
    assert len(change) == len(old) == 15
    seat, = [p for p in seats if math.dist(p[:2], (-843.23, 602.11)) < .011]
    seat[:] = [*(round(v, 2) for v in point(*spec['bench'])), round(math.atan2(S, C), 3)]
    roots = [p[:2] for p in seats+lights+canopy if tuple(p[:2]) not in old]
    widths = {}
    beds = [[*p, h, 4, width] for p, (h, width) in zip(spec['beds'], spec['crowns'], strict=True)]
    for i, (u, s, h, k, width) in enumerate(beds+spec['trees']):
        xz = tuple(round(v, 1) for v in point(u, s))
        stem = sh.Point(xz)
        assert area.contains(stem) and walls.distance(stem) > 1.52, (u, s, walls.distance(stem))
        assert ground.distance(stem) > .56, (u, s, ground.distance(stem))
        assert min(math.dist(xz, q) for q in roots) > 1.87, (u, s)
        tree = [*xz, round(h, 1), k]
        if i < len(change):
            canopy[change[i]] = tree
        else:
            canopy.append(tree)
        widths[xz] = width*(spec['sheetScale'] if i < len(beds) else 1)
        roots.append(xz)
    edits = {(-844.6, 610.2): (-9.81, 13.43, 1.14, 0), (-841.5, 611.3): (-7.53, 13.69, .98, 1),
             (-845.5, 610.): (-11.43, 13.34, 1.21, 1)}
    for h in hedges:
        key = tuple(h[:2])
        if key in edits:
            u, s, size, k = edits.pop(key)
            h[:] = [*(round(v, 2) for v in point(u, s)), size, k]
            assert ground.distance(sh.Point(h[:2])) > .55
    assert not edits
    print('West lane stems, replaced sites, seats', len(widths), len(change), seat)
    return widths


def lawns(areas, emit, campus, water, buildings):
    # Only fill between the short end walls, stone kerbs and the mapped
    # transverse walks. In particular, exclude both tree wells in the yard.
    left, right, end = spec['turf'][:3]
    zone = strip(left, -3.05, 9.6, end).union(strip(3.05, right, 13.56, end))
    assert campus.covers(zone) and water.disjoint(zone)
    exclude = []
    for item in buildings+areas:
        if item.get('layer') == 'campus':
            continue
        p = Polygon(item['plan'][0], item['plan'][1:])
        if p.intersects(zone):
            exclude.append(sh.set_precision(p, .01))
            if 'lowWing' in item:
                exclude.append(sh.set_precision(Polygon(item['lowWing']['ring']), .01))
    used = sh.union_all(exclude)
    beds = [p for p in sh.get_parts(zone.difference(used)) if p.area > 5]
    lawn = sh.union_all(beds)
    assert len(beds) == 5 and 918 < lawn.area < 938
    assert used.intersection(lawn).area < .002
    for u, s, *rest in spec['trees']+spec['lawnCovers']:
        clearance = .36 if len(rest) == 1 else .25
        assert lawn.contains(sh.Point(point(u, s)).buffer(clearance)), (u, s)
    for bed in beds:
        assert not bed.interiors
        emit('west-turf', 'grass', bed)
    print('West 6 and 7 lawns', len(beds), round(lawn.area, 2))
