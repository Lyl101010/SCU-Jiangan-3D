"""Local exterior finishes at the two laboratory buildings.
Plan, tree heights and tiny site objects are interpreted from SCU panoramas.
Edits stay downstream of the stored routes and original planting masks.
"""
import json
from pathlib import Path
from math import hypot
import shapely as sh
from shapely.geometry import Point, Polygon
from .east_court import Wall

data=Path(__file__).resolve().parents[2]/'data'
garden=json.loads((data/'shuiming-garden.json').read_text())
wall=Wall(*garden['origin'],*garden['edge'])


def resurface(areas,emit,clear,campus):
    marker=Point(wall(24,7))
    def geom(a):return Polygon(a['plan'][0],a['plan'][1:])
    old,=[a for a in areas if a['id']=='square' and geom(a).covers(marker)]
    original=geom(old)
    assert 449<original.area<450
    pad=sh.set_precision(wall.region(*garden['paving']),.01)
    assert campus.contains(pad) and clear.disjoint(pad)
    # Follow the existing kerb, including its opening on w604442359.
    # The entire trunk road and all road markings remain untouched.
    for a in areas:
        if a['layer'] in ('curb','road'):
            g=geom(a)
            if pad.intersects(g):
                pad=pad.difference(g,grid_size=.01)
    apron=pad.union(original,grid_size=.01)
    assert apron.geom_type=='Polygon' and apron.is_valid and not apron.interiors
    # Only the rendered finish changes where the transverse footpaths
    # cross the square. Their centre lines and grades are retained.
    paths=[a for a in areas if a['id']=='path' and geom(a).intersects(apron)]
    assert len(paths)==1
    areas.remove(old)
    for a in paths:
        areas.remove(a)
        emit(a['id'],a['layer'],geom(a).difference(apron,grid_size=.01))
    emit('shuiming-apron','plaza',apron)
    print('Shuiming plaza',round(original.area,2),'->',round(apron.area,2),'m²')


def planting(canopy,benches,lights,campus,paths,shells):
    # Move the seeded roadside tree back into the verge exactly once.
    corner,=[p for p in canopy if p[:2]==[-62.2,7.2]]
    corner[:2]=[round(n,1) for n in wall(10.44,38.76)]
    lights.append([*wall(*garden['lamp']),wall.yaw])
    def sapling(u,v,h,k):
        x,z=[round(n,1) for n in wall(u,v)]
        pt=Point(x,z)
        assert campus.contains(pt) and pt.distance(paths)>.72 and pt.distance(shells)>2.1,(x,z)
        gap=min(hypot(x-a[0],z-a[1]) for a in canopy+lights+benches)
        assert gap>2.12,(x,z,gap)
        canopy.append([x,z,h,k])
    for u,v,w,d,h,k in garden['wells']:
        box=wall.rect(u-w*.5,u+w*.5,v-d*.5,v+d*.5)
        assert box.distance(paths)>.15,(u,v,box.distance(paths))
        sapling(u,v,h,k)
    for tree in garden['grove']:
        sapling(*tree)
