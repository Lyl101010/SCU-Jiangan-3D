"""Estimated extension of the existing East Seven court walk, in metres."""
from pathlib import Path
import json
import math

import shapely as sh
from shapely.geometry import MultiPoint, Point, Polygon
from .east_court import Wall

spec=json.loads((Path(__file__).resolve().parents[2]/'data/east-seven.json').read_text())
wall=Wall(*spec['origin'],*spec['edge'])


def hard_surfaces(areas):
    for a in areas:
        if a['layer'] in ('road','path','plaza','curb'):
            yield a,Polygon(a['plan'][0],a['plan'][1:])


def paving(areas,plan,campus,water,shells):
    """Widen the same surface. Both adjoining kerbs keep their heights."""
    shape=sh.set_precision(wall.region(*spec['walk']),.01)
    assert campus.contains(shape) and shape.disjoint(water) and shape.disjoint(shells)
    cuts=[(a,p) for a,p in hard_surfaces(areas) if shape.intersects(p)]
    assert sorted(a['id'] for a,_ in cuts)==['curb','curb','path']
    (row,path),=[c for c in cuts if c[0]['id']=='path']
    curbs=[c for c in cuts if c[0]['id']=='curb']
    walk=sh.set_precision(path,.01).union(shape)
    for _,curb in curbs:
        walk=walk.difference(sh.set_precision(curb,.01))
    assert walk.is_valid and walk.geom_type=='Polygon' and not walk.interiors
    added=walk.area-path.area
    assert 185<added<194,added
    row['plan']=plan(walk)
    # Share the new cm-rounded intersections on the long straight edges.
    local=shape.buffer(.04)
    points=MultiPoint([p for p in walk.exterior.coords[:-1] if local.contains(Point(p))])
    for a,curb in curbs:
        g=sh.snap(curb,points,.008)
        assert g.is_valid and g.symmetric_difference(curb).area<.1
        assert g.intersection(walk).area<1e-7
        seam=g.boundary.intersection(walk.boundary).length
        assert seam>6.4,seam
        a['plan']=plan(g)
    print('East 7 walk adds',round(added,2),'m²')


def planting(canopy,fixtures,campus,shells,water,areas):
    """Five indicative trees on grass, clear of both paths and seats."""
    paths=[g for _,g in hard_surfaces(areas)]
    for u,v,h in spec['trees']:
        x,z=[round(a,1) for a in wall(u,v)]
        p=Point(x,z)
        assert campus.contains(p) and p.distance(shells)>3 and p.disjoint(water)
        assert min(p.distance(g) for g in paths)>1.5
        assert min(math.hypot(x-a,z-b) for a,b,*_ in canopy+fixtures)>2.8
        canopy.append([x,z,h,0])
