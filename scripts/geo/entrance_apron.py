"""Apply only the visible local partitions at the outer east entrance.

The retained OSM line enters the campus off-centre. The school panorama
shows an open shared surface on the city side of the ring road. Keep the
original paving and planting inputs. Route the displayed centreline through
the opening and rework the inferred art centre path.
"""
import json
from pathlib import Path

import shapely as sh
from shapely.geometry import LineString, Point, Polygon

from .arch_garden import centre, place
from .canal_garden import local

root = Path(__file__).resolve().parents[2]
spec = json.loads((root/'data/east-entrance.json').read_text())


def xy(u,v):
    return place(u,v,2)


def frame(p):
    a,b = local(p)
    return centre[1]-b,a-centre[0]


def rect(a,b,start,end):
    return Polygon([xy(a,start),xy(b,start),xy(b,end),xy(a,end)])


def surface(a):
    return Polygon(a['plan'][0],a['plan'][1:])


def pave(areas,ways,paint,emit,campus,water,shells):
    apron = Polygon([xy(*q) for q in spec['apron']])
    # The pavement is visible from the other side of the road. The
    # pedestrian controller must still stop at the original campus edge.
    assert apron.disjoint(water.union(shells))
    assert all(campus.covers(Point(xy(*q)).buffer(.326)) for k in ('left','right')
               for q in spec['stones'][k])
    # Preserve both mapped endpoints and the ring road junction.
    # On the shared apron, the direct chord would cut the south booth.
    approach, = [w['path'] for w in ways if w['id']=='w484339152']
    a,b = map(frame,approach[1:3])
    assert abs(a[1]-87.35)<.02 and abs(b[1]-45.05)<.02
    approach[2:2] = [list(xy(0,v)) for v in (64,52)]
    assert apron.covers(LineString(approach[2:4]))
    old_path, = [w for w in ways if w['id']=='e-art-lane']
    path = old_path['path']
    assert -45.1 < frame(path[1])[0] < -44.9 and old_path['side']
    first = [path[0]]+[list(xy(*q)) for q in spec['artPath']]
    old_path['path'] = first+path[2:]
    lane = LineString(old_path['path']).buffer(old_path['width']/2,quad_segs=3)
    cut = rect(-73,-30,43,78)
    bed = rect(-57.9,-14.04,55.99,61.61)
    assert lane.distance(bed)>.28 and lane.disjoint(apron)
    ring = rect(-34,36,40,49.8)
    assert ring.disjoint(apron)
    local_lane = lane.intersection(cut.buffer(.42))
    assert campus.covers(local_lane) and local_lane.disjoint(shells)
    protected = sh.union_all([surface(a) for a in areas if a['layer'] in
                              ('plaza','bridge','road','paving','curb','water')])
    previous = areas[:]
    areas.clear()
    changed = 0
    for a in previous:
        layer = a['layer']
        if layer in ('road','curb','plaza','path'):
            g = surface(a)
            if layer=='path' and g.intersects(cut):
                assert g.contains(Point(xy(-40.,61.)))
                changed += 1
                route = g.difference(cut).union(local_lane.difference(protected))
                assert route.disjoint(apron)
                emit(a['id'],layer,route)
                continue
            if g.intersects(apron):
                assert layer!='path' and 'deck' not in a
                emit(a['id'],layer,g.difference(apron))
                continue
        areas.append(a)
    assert changed==1
    # The original plaza extends just beyond the gate on the south side.
    # This narrow part of the city's existing sidewalk stays outside.
    emit('east-entrance','plaza',apron.intersection(campus))
    emit('east-sidewalk','curb',apron.difference(campus))
    count = len(paint)
    paint[:] = [m for m in paint if apron.disjoint(LineString([m[:2],m[2:4]]))]
    assert 8<count-len(paint)<27
    print('East entrance',round(apron.intersection(campus).area,2),'m² plus',
          round(apron.difference(campus).area,2),'m² of city sidewalk, removed',count-len(paint),'road markings')


def planting(canopy,benches,lights,campus,shells,water):
    """Move only the four generated trees and one seat on the apron."""
    from math import pi
    from .canal_garden import yaw
    apron = Polygon([xy(*q) for q in spec['apron']])
    local_lane = LineString([xy(*q) for q in spec['artPath']])
    for x,z,u,v,h in spec['replace']:
        i, = [i for i,p in enumerate(canopy) if tuple(p[:2])==(x,z)]
        assert apron.contains(Point(x,z))
        a,b = place(u,v)
        p = Point(a,b)
        assert campus.covers(p) and all(p.distance(g)>1.1 for g in (shells,water,apron))
        assert min(p.distance(Point(o[:2])) for o in canopy)>4.5
        assert local_lane.distance(p)>2.4
        canopy[i] = [a,b,h,canopy[i][3]]
    seat, = [i for i,q in enumerate(benches) if apron.contains(Point(q[:2]))]
    a,b = xy(*spec['bench'])
    benches[seat] = [a,b,pi/2+yaw]
    assert local_lane.distance(Point(a,b))>2.1
    for p in canopy+benches+lights:
        assert apron.distance(Point(p[:2]))>.43,p
    print('East entrance, relocated',len(spec['replace']),'trees and one bench')
