"""Western end of the history walk, fitted to the existing circular drive.

The images constrain the opening, orientation and relative bed lengths.
The detailed paving, trees and dimensions are estimates. See docs/CANAL.md.
"""
import json
import math

import shapely as sh
from shapely.geometry import Point, Polygon

from .canal_garden import point, rect, root


spec = json.loads((root/'data/canal-approach.json').read_text())


def field():
    def panel(u, end, v, back):
        return rect((u+end)*.5, (v+back)*.5, end-u, back-v)
    return sh.union_all([panel(*spec[key]) for key in ('entry','cross','walk')])


def beds():
    return [rect(u, (a+b)*.5, width, b-a) for u,a,b,width,h in spec['beds']]


def wells():
    edge = 2*spec['pitRadius']
    return [rect(u,v,edge,edge) for x,z,u,v,h,k in spec['trees']]


def pave(areas, emit, campus, shells):
    footprint = field()
    protected = []
    lips = []
    for area in areas:
        if area['layer'] not in ('plaza','path','bridge','road','paving','curb','water'):
            continue
        polygon = Polygon(area['plan'][0],area['plan'][1:])
        # Tiny remnants of the 2.1 m road buffer just outside the
        # circular stone apron. Keep their ends beyond the new path.
        if area['layer']=='curb' and polygon.area<2 and footprint.intersects(polygon):
            lips.append((area,polygon.difference(footprint)))
        else:
            protected.append(polygon)
    assert len(lips)==3
    for area,rest in lips:
        areas.remove(area)
        emit('curb','curb',rest)
    fixed = sh.union_all(protected)
    clipped = sh.difference(footprint,fixed,grid_size=.01)
    apron, = [p for p in sh.get_parts(clipped) if p.area>.15]
    assert campus.contains(apron) and shells.distance(apron)>2 and not apron.interiors
    assert 2382<apron.area<2384 and apron.intersection(fixed).area<.01
    pits = wells()
    assert min(apron.boundary.distance(p) for p in pits)>1.
    assert all(apron.contains(p) for p in pits)
    strips = beds()
    assert min(g.distance(fixed) for g in strips)>.36
    assert all(g.intersection(apron).area<.01 for g in strips)
    top = sh.difference(apron,sh.union_all(pits),grid_size=.01)
    assert top.is_valid and len(top.interiors)==len(pits)
    emit('canal-mouth','plaza',top)
    print('Canal opening',len(pits),'wells,',len(strips),'beds,',round(top.area,2),'m²')


def planting(canopy, hedges, fixtures, campus, shells, water, paths):
    by_root = {tuple(t[:2]): i for i,t in enumerate(canopy)}
    rows = spec['trees']
    changes = {by_root[x,z]: [*map(lambda t: round(t,2),point(u,v)),h,k]
               for x,z,u,v,h,k in rows}
    assert len(changes)==len(rows)
    for i,t in changes.items():
        canopy[i] = t
    barrier = sh.union_all(beds())
    for i,t in changes.items():
        p = Point(t[:2])
        assert campus.contains(p) and min(g.distance(p) for g in (water,paths,shells))>2
        assert min(math.dist(t[:2],q[:2]) for j,q in enumerate(canopy) if j!=i)>5
        assert min(math.dist(t[:2],q[:2]) for q in fixtures)>2
    patch = field()
    assert all(barrier.distance(Point(q[:2]))>1 for q in fixtures)
    assert all(not patch.contains(Point(q[:2])) and barrier.distance(Point(q[:2]))>1
               for i,q in enumerate(canopy) if i not in changes)
    before = len(hedges)
    clear = patch.union(barrier).buffer(1.36)
    sh.prepare(clear)
    hedges[:] = [t for t in hedges if not sh.contains_xy(clear,t[0],t[1])]
    print('Canal opening',len(changes),'trees placed,',before-len(hedges),'shrubs cleared')


def shadows(ao,sun,pixels):
    for g,(_,_,_,_,h) in zip(beds(),spec['beds']):
        ao.polygon(pixels(g.exterior.coords),fill=69)
        sun.polygon(pixels(g.exterior.coords,-1.03*h,-.21*h),fill=66)
