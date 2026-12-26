"""Local paving cut for the photographed stepped end of West 6.

Do not change the archived OSM polygon. Store the low, stepped part
separately so that ground, camera and detailed building use the same ring.
Measurements and model assumptions are in docs/RESIDENCE.md.
"""
import math
from shapely.geometry import Polygon

SIX = 'w599579628'


def short_wing(r):
    x, z = r[4]
    dx, dz = x-r[3][0], z-r[3][1]
    length = math.hypot(dx, dz)
    c, s = dx/length, dz/length

    def at(u, v):
        return [round(x+c*u-s*v, 4), round(z+s*u+c*v, 4)]

    def cut(a, b):
        q = 9.2/math.dist(a, b)
        return [round(t+q*(u-t), 4) for t, u in zip(a, b)]

    # Successive sides are the short return, the broad face with white
    # trim, the drain corner, the transom, the blue door and the back.
    return dict(height=4.08, ring=[
        cut(r[4], r[3]), at(-9.20, 2.99), at(-.98, 2.99),
        at(-.98, 1.43), at(1.82, 1.43), at(1.82, -10.77), cut(r[5], r[6])])


def end_paving(buildings, areas, emit, campus, water):
    six = next(b for b in buildings if b['id'] == SIX)
    wing = six['lowWing'] = short_wing(six['plan'][0])
    volume = Polygon(wing['ring'])
    assert volume.is_valid and volume.exterior.is_ccw is False
    assert campus.covers(volume) and volume.disjoint(water)
    extra = volume.difference(Polygon(six['plan'][0]))
    assert 46 < extra.area < 49
    for b in buildings:
        if b['id'] != SIX:
            assert volume.disjoint(Polygon(b['plan'][0], b['plan'][1:]))
    # Trim only the affected curb, after vegetation seeding masks are fixed.
    pad = volume.buffer(.024, quad_segs=1)
    apron = volume.buffer(.59, quad_segs=2).difference(
        Polygon(six['plan'][0]).buffer(.024, quad_segs=1)).difference(pad)
    for a in areas:
        if a['layer'] != 'curb':
            continue
        p = Polygon(a['plan'][0], a['plan'][1:])
        if p.disjoint(pad) and p.intersects(apron):
            apron = apron.difference(p.buffer(.026, quad_segs=1))
    clipped = 0
    pending = areas[:]
    areas.clear()
    for a in pending:
        if a['layer'] not in ('curb', 'road', 'plaza', 'path', 'sport'):
            areas.append(a)
            continue
        p = Polygon(a['plan'][0], a['plan'][1:])
        if a['layer'] != 'curb':
            assert p.disjoint(pad) and p.disjoint(apron)
        if a['layer'] != 'curb' or p.disjoint(pad):
            areas.append(a)
            continue
        clipped += 1
        emit(a['id'], 'curb', p.union(apron).difference(pad))
    assert clipped == 1
