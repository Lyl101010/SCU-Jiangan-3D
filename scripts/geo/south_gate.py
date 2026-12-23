"""Finish changes at the southern entrance. Stored highway geometries,
walkway widths, basin outlines and the original planting seed stay intact.
Local dimensions are visual estimates, see fit_south_gate.py.
"""
from math import hypot
import shapely as sh
from shapely.geometry import Point, Polygon
from .east_court import Wall

wall = Wall(37.42,458.06,4,-1)
# Keep the original sidewalks and zebra crossings outboard of the plaza.
crossing = wall.rect(-27.2,27.2,-16.42,-5.56)
# Both carriageways are visible in the gate and fountain cameras. The
# existing 18 m campus fringe clips paint across the middle of this view.
frontage = wall.rect(-148,136,18,57)


def resurface(areas,emit,water,shells):
    def polygon(a):
        return Polygon(a['plan'][0],a['plan'][1:])
    def match(key,p):
        item, = (a for a in areas if a['id']==key and polygon(a).covers(Point(p)))
        return item
    inner = match('square',wall(0,-23.10))
    opening = match('square',wall(0,-3.51))
    road = match('drive',wall(0,-10.54))
    street = polygon(road)
    cut = sh.set_precision(crossing,.01)
    approach = street.intersection(cut,grid_size=.01)
    rest = street.difference(cut,grid_size=.01)
    assert approach.geom_type=='Polygon' and 478<approach.area<480
    assert approach.intersection(rest).area<1e-6
    assert street.symmetric_difference(approach.union(rest)).area<.55
    assert len(polygon(inner).interiors)==3
    # Level the thin seams on both sides of the crossing. Keep the three
    # fountain holes, the lawn beyond the wing ends and the exterior lane.
    extent = wall.rect(-49.62,49.62,-3.14,3.33)
    slab = sh.union_all([polygon(inner),polygon(opening),cut,extent],grid_size=.01)
    slab = slab.difference(street,grid_size=.01)
    assert slab.intersection(water).area<.008 and slab.disjoint(shells)
    for a in list(areas):
        if a['layer']!='curb':
            continue
        before = polygon(a)
        if not slab.intersects(before):
            continue
        areas.remove(a)
        emit('curb','curb',before.difference(slab,grid_size=.01))
    for old in (inner,opening,road):
        areas.remove(old)
    emit('drive','road',rest)
    emit('south-drive','road',approach)
    emit('south-stone','plaza',slab)
    print('South gate stone',round(slab.area,2),'and shared crossing',round(approach.area,2),'m²')


def south_forecourt(areas):
    """Join the apron to the street, leaving the estimated detour on the
    small map. Work on the final shared edge only. Changing the upstream
    union also changes distant curb simplification and the planting masks.
    """
    joins = wall.rect(-6,6,29,30)
    local = wall.rect(-20,20,4,30)
    sh.prepare(joins)
    edits = {}
    for area in areas:
        key = area['id']
        if key not in ('drive','south-stone'):
            continue
        for ring in area['plan']:
            corners = [i for i,(x,z) in enumerate(ring) if sh.contains_xy(joins,x,z)]
            if not corners:
                continue
            a,b = corners
            path = ring[a:b+1]
            if not all(sh.contains_xy(local,x,z) for x,z in path):
                path = ring[b:]+ring[:a+1]
                rest = ring[a:b+1]
            else:
                rest = ring[:a+1]+ring[b:]
            assert all(sh.contains_xy(local,x,z) for x,z in path)
            assert key not in edits and len(rest)>=3
            edits[key] = Polygon(path)
            ring[:] = rest
    road,stone = edits['drive'],edits['south-stone']
    assert road.is_valid and road.equals(stone) and 274<road.area<275
    print('South gate apron, stone transfer',round(road.area,3),'m²')


def trees(canopy,fixtures,campus,paths,shells,water):
    # Only move the five pre-existing generated trees falling under the
    # side wings or too close to the new facade. Keep their size and kind.
    moves = {(-6.9,467.3):(-56,-27),(.4,464.3):(-56,-36),(9.5,462.5):(-56,-45),
             (70.3,446.7):(56,-35),(79.2,444.7):(56,-26)}
    for row in canopy:
        key = tuple(row[:2])
        if key not in moves:
            continue
        x,z = (round(k,1) for k in wall(*moves.pop(key)))
        point = Point(x,z)
        assert campus.contains(point)
        assert min(point.distance(a) for a in (paths,water,shells))>2.5,(x,z)
        gap = min(hypot(x-a,z-b) for a,b,*_ in canopy+fixtures)
        assert gap>3.5,(x,z,gap)
        row[:2] = [x,z]
    assert not moves
