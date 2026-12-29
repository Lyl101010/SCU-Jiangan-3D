"""Connect the East 3 footways to the existing mapped street.

The building and kerb are read from the generated map. The partition,
including all tree positions, is a reconstruction, not a site survey.
"""
import json
import math
from pathlib import Path

import shapely as sh
from shapely.geometry import Point, Polygon, MultiPoint

spec = json.loads((Path(__file__).resolve().parents[2]/'data/east-third-walk.json').read_text())
ids = {key for key, _ in spec['surfaces']}


def axis(buildings):
    ring = next(b['plan'][0] for b in buildings if b['id'] == spec['building'])
    x, z = ring[0]
    a, b = ring[7]
    w = math.hypot(a-x, b-z)
    assert 101.8 < w < 101.82
    c, s = (a-x)/w, (b-z)/w
    return (lambda u, v: (x+u*c+v*s, z+u*s-v*c),
            lambda a, b: ((a-x)*c+(b-z)*s, (a-x)*s-(b-z)*c))


def polygon(a):
    return Polygon(a['plan'][0], a['plan'][1:])


def paving(areas, buildings, plan, campus, water, shells):
    """Keep the same carriageway and all four of the old perimeter kerbs."""
    at, _ = axis(buildings)
    sample = Point(at(50, 1.23))
    curb, = [a for a in areas if a['layer'] == 'curb' and polygon(a).contains(sample)]
    edge = polygon(curb)
    # Reuse the exact cm vertices on the housing and street sides. Join
    # the north end at the diagonal leaving the junction undisturbed.
    def corner(u, v):
        p = min(curb['plan'][0], key=lambda p: math.dist(p, at(u,v)))
        assert math.dist(p, at(u,v)) < .025
        return p
    available = Polygon([corner(5.98,25.46),corner(99.94,24.23),corner(100.16,1.81),
                         corner(0,1.8),corner(-4.41,1.32)])
    assert available.is_valid and available.intersection(edge).area < .0001
    assert campus.contains(available) and available.disjoint(shells) and available.disjoint(water)
    snap = lambda p: sh.set_precision(p, .01)
    parts = {key:snap(available).intersection(snap(Polygon([at(*p) for p in uv])))
             for key, uv in spec['surfaces']}
    vertices = MultiPoint(sorted({tuple(p) for g in parts.values() for p in sh.get_coordinates(g)}))
    # Insert each shared cut on both sides, otherwise a centimetre of
    # independent rounding creates a seam on long edges.
    aligned = sh.snap(edge, vertices, .009)
    assert aligned.is_valid and aligned.symmetric_difference(edge).area < .5
    curb['plan'] = plan(aligned)
    polys = []
    for key, g in parts.items():
        a = sh.snap(g, vertices, .009)
        assert a.geom_type == 'Polygon' and not a.interiors and a.is_valid
        assert a.intersection(aligned).area < 1e-7, (key, a.intersection(aligned).area)
        assert a.boundary.intersection(aligned.boundary).length > 2.5
        assert all(p.intersection(a).area < 1e-7 for p in polys)
        areas.append(dict(id=key, layer='path', plan=plan(a)))
        polys.append(a)
    seam = polys[0].boundary.intersection(polys[1].boundary).length
    assert 95 < seam < 97, seam
    group = sh.union_all(polys)
    assert group.geom_type == 'MultiPolygon' and len(group.geoms) == 2
    for a in areas:
        if a['id'] in ids or a['layer'] not in ('road','path','curb','plaza','paving'):
            continue
        assert polygon(a).intersection(group).area < 1e-7, a['id']
    print('East 3 walks m²', [round(p.area, 2) for p in polys],
          'shared m', round(seam, 2), 'kerb m', round(group.boundary.intersection(aligned.boundary).length, 2))


def planting(canopy, hedges, fixtures, buildings, areas):
    """Keep a gap near the middle and retain the old trees as individuals."""
    at, local = axis(buildings)
    def here(x,z):
        u,v=local(x,z)
        return -1.1 < u < 100 and .1 < v < 26
    def tree(u,v):
        return [round(n,1) for n in at(u,v)]

    targets = {(x,z):tree(u,v) for x,z,u,v in spec['move']}
    moved = 0
    for j,(x,z,h,k) in enumerate(canopy):
        if (x,z) in targets:
            canopy[j] = [*targets[x,z],h,k]
            moved += 1
    assert moved == len(targets)
    for u,v,h,k in spec['new']:
        canopy.append([*tree(u,v),h,k])
    # The north-west tie-in runs 4.41 m past the facade. Check each
    # full path polygon against all tree centres, including the corners
    # beyond the placement strip used to maintain the planting rows.
    paths = [polygon(a) for a in areas if a['id'] in ids]
    assert len(paths) == len(ids)
    pavement = sh.union_all(paths)
    roots = sh.points([(x, z) for x, z, *_ in canopy])
    close = sh.dwithin(pavement, roots, .49)
    assert not close.any(), sh.get_coordinates(roots[close])
    trunks = [Point(x,z) for x,z,*_ in canopy if here(x,z)]
    patch = Point(at(50,14)).buffer(62)
    walks = sh.union_all([p for a in areas if a['layer'] in ('curb','road','path','plaza')
                          and (p:=polygon(a)).intersects(patch)])
    all_stems = [Point(x,z) for x,z,*_ in canopy+fixtures
                 if math.dist((x,z),at(50,14)) < 62]
    clearance = min(walks.distance(p) for p in trunks)
    gap = min(sorted(p.distance(q) for q in all_stems)[1] for p in trunks)
    print('East 3 trunks',len(trunks),'moved',moved,'gap, paving',round(gap,2),round(clearance,2))
    assert gap > 2.5 and clearance > .49, [
        (*local(*p.coords[0]),walks.distance(p)) for p in trunks if p.distance(walks)<.49]
    # Move groups previously put on the new walking lines to the adjacent
    # tree borders. Keep species/size and the generator sequence elsewhere.
    occupied = [Point(x,z) for x,z,*_ in fixtures if math.dist((x,z),at(50,14)) < 62]
    moved = 0
    for j,(x,z,h,k) in enumerate(hedges):
        if not here(x,z):continue
        p = Point(x,z)
        radius = .26+h*.66
        if p.distance(walks)>radius:continue
        u,v=local(x,z)
        for n in range(80):
            # Search outward in half-metre steps at the original end of
            # the block. Larger clusters stay within the two planting rows.
            a = u+((n+1)//2)*.5*(-1 if n%2 else 1)
            if not 1.8 < a < 98:continue
            d = 22.1 if v > 19.4 else 12.8
            b = d+.69*math.cos(j*7.81+n*.69)
            q = Point([round(t,2) for t in at(a,b)])
            if q.distance(walks)<=radius:continue
            if any(q.distance(r)<.63 for r in occupied+trunks):continue
            occupied.append(q)
            hedges[j] = [q.x,q.y,h,k]
            moved += 1
            break
        else:
            raise ValueError(('no grass gap',u,v,h,k))
    print('East 3 shrubs moved',moved)
