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
    join_path(areas)
    print('Shuiming plaza',round(original.area,2),'->',round(apron.area,2),'m²')


def join_path(areas):
    """Stitch the 22 mm clipping gap at the entrance to the short path."""
    def at(name,u,v):
        pt=Point(wall(u,v))
        a,=[a for a in areas if a['id']==name and Polygon(a['plan'][0],a['plan'][1:]).covers(pt)]
        assert len(a['plan'])==1
        return a
    def get(ring,u,v,reach=.14):
        x,z=wall(u,v)
        hit,=[q for q in ring if hypot(x-q[0],z-q[1])<reach]
        return hit

    section=at('path',24.56,44.5)
    path=section['plan'][0]
    pad=at('shuiming-apron',24.56,42.2)['plan'][0]
    old_area=Polygon(path).area
    assert len(path)==5
    for u,v,edge in [(22.96,43.69,22.4),(26.18,43.94,26.7)]:
        side=at('curb',edge,44.5)
        curb=side['plan'][0]
        side['id']='shuiming-kerb'
        old=Polygon(curb)
        front=get(pad,u,v)
        back=get(path,u,v+1.82)
        cut=get(curb,u,v-.28)
        foot=get(curb,u,v+1.82)
        assert cut in pad
        assert 0<hypot(foot[0]-back[0],foot[1]-back[1])<.036
        path[path.index(get(path,u,v))]=front
        i,j=curb.index(cut),curb.index(foot)
        # Preserve the outer kerb corner and the long edge beyond it.
        # Only insert the two path endpoints, in the ring's own order.
        if (i-j)%len(curb)==1:
            curb[i:i]=[back,front]
        else:
            assert (j-i)%len(curb)==1
            curb[j:j]=[front,back]
        assert Polygon(curb).is_valid and Polygon(path).is_valid
        joined=Polygon(curb)
        assert 0<joined.area-old.area<.03
        shared=joined.intersection(Polygon(path))
        assert shared.area<1e-8 and 1.8<shared.length<1.86
    assert 0<Polygon(path).area-old_area<.05
    shared=Polygon(path).intersection(Polygon(pad))
    assert shared.area<1e-8 and 3.23<shared.length<3.26
    section['id']='shuiming-threshold'


def planting(canopy,benches,lights,campus,paths,shells):
    # Move the seeded roadside tree back into the verge exactly once.
    corner,=[p for p in canopy if p[:2]==[-62.2,7.2]]
    u,v,h,k=garden['corner']
    corner[:]=[round(n,1) for n in wall(u,v)]+[h,k]
    # The tapered extension of the apron covers a second seeded trunk.
    # Retain its height and species on the adjacent grassy shoulder.
    verge,=[p for p in canopy if p[:2]==[-51.7,26.7]]
    x,z=[round(n,1) for n in wall(*garden['verge'])]
    pt=Point(x,z)
    assert campus.contains(pt) and pt.distance(paths)>2 and pt.distance(shells)>6
    assert pt.distance(wall.region(*garden['paving']))>2.5
    assert min(hypot(x-a[0],z-a[1]) for a in canopy+lights+benches)>5.5
    verge[:2]=[x,z]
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
    for u,v,_,r,_ in garden['understorey']['fans']:
        p=Point(wall(u,v))
        assert campus.contains(p) and p.distance(paths)>1.38*r and p.distance(shells)>1.38*r,(u,v)
        dist=min(hypot(p.x-a[0],p.y-a[1]) for a in canopy+benches+lights)
        assert dist>r+.63,(u,v,dist)
    u,v,w,d,h=garden['understorey']['hedge']
    hedge=wall.rect(u-w*.5,u+w*.5,v-d*.5,v+d*.5)
    assert campus.covers(hedge) and min(hedge.distance(ob) for ob in (paths,shells))>1
    assert all(hedge.distance(Point(x,z))>.48 for x,z,*_ in canopy+lights+benches)


def shuiming_shade(ao,sun,pixels,shade_tree):
    for u,v,h,r,_ in garden['understorey']['fans']:
        x,z=wall(u,v)
        shade_tree(ao,x,z,r*.85,r*.85,70)
        shade_tree(sun,x-.452*h,z-.127*h,r*1.11,r*1.11,96)
    u,v,w,d,h=garden['understorey']['hedge']
    hedge=wall.rect(u-w*.5,u+w*.5,v-d*.5,v+d*.5)
    ao.polygon(pixels(hedge.exterior.coords),fill=67)
    sun.polygon(pixels(hedge.exterior.coords,-.52*h,-.12*h),fill=87)


study=json.loads((data/'qizhi-study.json').read_text())
court=json.loads((data/'qizhi-garden.json').read_text())
wing=Wall(*study['origin'],*study['edge'])


def qizhi_apron(areas,emit,campus,clear):
    # A separate finish inside the original kerb, with narrow flush
    # bands. Nothing in the original verge or adjacent drive is trimmed.
    snap=lambda g: sh.set_precision(g,.01)
    extent=snap(wing.region(*court['boundary']))
    assert extent.is_valid and campus.covers(extent) and extent.disjoint(clear)
    pad=extent
    for a in areas:
        if a['layer']=='campus':continue
        g=Polygon(a['plan'][0],a['plan'][1:])
        if not extent.intersects(g):continue
        assert a['layer']=='curb'
        pad=pad.difference(snap(g.buffer(.011,quad_segs=1)),grid_size=.01)
    assert pad.geom_type=='Polygon' and 2480<pad.area<2495 and not pad.interiors
    a,b=court['centrePath']
    lane=snap(wing.rect(-12,88,a,b))
    lines=[wing.rect(-12,88,v-.137,v+.137) for v in (a,b,38.66)]
    lines.extend(wing.rect(u-.098,u+.098,b,71) for u in court['joints'])
    bands=snap(sh.union_all(lines))
    brick=pad.difference(bands)
    walkway=brick.intersection(lane)
    paving=brick.difference(lane)
    edges=pad.intersection(bands)
    pieces=[walkway,paving,edges]
    total=sum(piece.area for piece in pieces)
    combined=sh.union_all(pieces)
    assert abs(total-combined.area)<1e-6 and abs(total-pad.area)<.1
    emit('qizhi-lane','plaza',walkway)
    emit('qizhi-clay','plaza',paving)
    emit('qizhi-joint','plaza',edges)
    for sample in court['islands']+court['roundBeds']+court['lanterns']:
        assert pad.contains(Point(wing(*sample[:2])).buffer(1.7))
    print('Qizhi court m²: total',round(total,2),'red brick',round(paving.area,2),
          'walkway',round(walkway.area,2),'bands',round(edges.area,2))


def qizhi_trees(canopy,benches,lights,campus,paths,shells):
    # One seeded crown obscures the tower from the court. Move it to the
    # first raised bed and append new trees after the random pass.
    first,=[p for p in canopy if p[:2]==[206.,256.9]]
    samples=[(u,v,h,k) for u,v,_,h,k in court['roundBeds']]
    samples.extend(court['islands']+court['verge'])
    posts=[wing(*pt) for pt in court['lanterns']]
    for j,(u,v,h,k) in enumerate(samples):
        x,z=[round(n,1) for n in wing(u,v)]
        pt=Point(x,z)
        assert campus.contains(pt) and pt.distance(paths)>1. and pt.distance(shells)>4,(x,z)
        gap=min(hypot(x-a[0],z-a[1]) for a in canopy+lights+benches+posts if j or a is not first)
        assert gap>3.26,(x,z,gap)
        if not j:first[:]=[x,z,h,k]
        else:canopy.append([x,z,h,k])


def qizhi_shade(ao,sun,light,spots,pixels,shade_tree):
    for u,v in court['lanterns']:
        x,z=wing(u,v)
        h=court['lampHeight']
        # Broad spill + a brighter pool under the lantern. Preserve
        # darker spaces between lamps on the roughly eight-metre pitch.
        shade_tree(light,x,z,4.24,4.24,122)
        shade_tree(spots,x,z,2.61,2.61,186)
        shade_tree(ao,x,z,.55,.55,61)
        sun.line(pixels([(x,z),(x-1.03*h,z-.21*h)]),fill=128,width=1)
    for u,v,r,h,k in court['roundBeds']:
        shade_tree(ao,*wing(u,v),r+.43,r+.43,58)
    for u,v,h,k in court['islands']:
        line=[wing(u-1.74,v),wing(u+1.74,v)]
        ao.line(pixels(line),fill=60,width=4)
