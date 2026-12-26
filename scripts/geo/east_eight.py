"""Fit the East Eight doorway to the existing estimated service walk.

All paths are in the raw OSM metre frame. Only the front geometry and
first row have a photo constraint. No new surveyed centreline is implied.
"""
from pathlib import Path
import json
import math

import shapely as sh
from shapely.geometry import Point, Polygon, LineString, MultiPoint
from .east_court import Wall

spec=json.loads((Path(__file__).resolve().parents[2]/'data/east-eight.json').read_text())
wall=Wall(*spec['origin'],*spec['edge'])
u=spec['axis']
half=spec['width']*.5


def snap(g):
    return sh.set_precision(g,.01)


def match_edges(areas,shape):
    """Insert all local intersections on both sides after cm rounding.

    An intersection with the long cross-walk edge can move a few mm in
    either direction when snapped to the grid. If only one side gets the
    extra vertex, a ray between those edges can hit bare ground.
    """
    region=shape.buffer(.04)
    edges=[]
    for a in areas:
        if a['id'] not in ('path','curb') and not a['id'].startswith('eight-'):continue
        p=Polygon(a['plan'][0],a['plan'][1:])
        if p.intersects(region):edges.append((a,p))
    vertices=MultiPoint(sorted({tuple(pt) for _,p in edges for pt in sh.get_coordinates(p)
                                if region.contains(Point(pt))}))
    cut=[]
    for a,p in edges:
        q=sh.snap(p,vertices,.008)
        assert q.is_valid and abs(q.area-p.area)<.2
        if len(sh.get_coordinates(q))!=len(sh.get_coordinates(p)):
            a['plan']=[[list(xz) for xz in r.coords[:-1]] for r in (q.exterior,*q.interiors)]
        cut.append((a['id'],q))
    front=[p for name,p in cut if name.startswith('eight-')]
    whole=sh.union_all(front)
    assert whole.geom_type=='Polygon' and not whole.interiors
    assert abs(whole.area-sum(p.area for p in front))<1e-7
    joints={}
    for name in ('path','curb'):
        neighbour=sh.union_all([p for label,p in cut if label==name])
        assert whole.intersection(neighbour).area<1e-7
        joints[name]=whole.boundary.intersection(neighbour.boundary).length
    assert 3.79<joints['path']<3.81 and 19.58<joints['curb']<19.62,joints
    print('East 8 common edges',joints)


def paving(areas,ways,emit,campus,water,shells):
    """Cut from existing curb. End flush with the near edge of the old walk."""
    cross=next(w for w in ways if w['id']=='e-east-dorm-cross')
    a,b=cross['path'][:2]
    d=math.dist(a,b)
    dx,dz=(b[0]-a[0])/d,(b[1]-a[1])/d
    t=spec['join']
    hit=(a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t)
    bend=[wall(u,7.5),wall(u,14.4),(hit[0]+dz*4.8,hit[1]-dx*4.8),hit]
    def point(f):
        weights=((1-f)**3,3*f*(1-f)**2,3*f*f*(1-f),f**3)
        return tuple(round(sum(w*p[i] for p,w in zip(bend,weights)),2) for i in range(2))
    pts=[point(i/12) for i in range(13)]
    # The main avenue already has its own paving, road surface and kerb.
    # Use an exactly shared cut instead of a second, overlapping layer.
    path=LineString(pts)
    band=path.buffer(half,cap_style='flat',quad_segs=3)
    apron=wall.region((u-8.12,-.13),(u+8.12,-.13),(u+8.12,5.76),
                      (u+7.55,6.33),(u+3.44,6.33),(u+2.71,6.48),
                      (u+2.11,7.09),(u+half,7.82),(u+half,8.11),
                      (u-half,8.11),(u-half,7.82),(u-2.11,7.09),
                      (u-2.71,6.48),(u-3.44,6.33),(u-7.55,6.33),(u-8.12,5.76))
    shape=snap(apron.union(band).difference(shells.buffer(.12,quad_segs=1)))
    rim=snap(shape.difference(shape.buffer(-.215,join_style='mitre')))
    assert shape.is_valid and campus.contains(shape) and water.disjoint(shape)
    prior=areas.copy()
    areas.clear()
    joins=0
    for row in prior:
        if row['layer'] in ('curb','road','path','plaza'):
            g=Polygon(row['plan'][0],row['plan'][1:])
            if shape.intersects(g):
                if row['id']=='path':
                    overlap=shape.intersection(g,grid_size=.01)
                    assert 5.8<overlap.area<6.4,overlap.area
                    shape=shape.difference(g,grid_size=.01)
                    joins+=1
                else:
                    assert row['id']=='curb',row['id']
                    emit(row['id'],row['layer'],g.difference(shape,grid_size=.01))
                    continue
        areas.append(row)
    assert joins==1 and shape.geom_type=='Polygon'
    borders=shape.intersection(rim)
    apron=shape.difference(borders)
    strip=snap(wall.rect(u-8.2,u+8.2,5.12,5.69))
    accent=apron.intersection(strip)
    plain=apron.difference(strip)
    assert min(borders.area,plain.area,accent.area)>6
    emit('eight-edge','plaza',borders)
    emit('eight-strip','plaza',accent)
    emit('eight-front','plaza',plain)
    match_edges(areas,shape)
    start=[round(x,2) for x in wall(u,1.58)]
    ways.append(dict(id='e-east-eight-approach',name='',path=[start,*map(list,pts)],
                     width=spec['width'],bridge=False,side=True))
    print('East 8 porch',round(shape.area,2),'m², walk',round(path.length+5.92,2),'m to the cross path')


def planting(canopy,fixtures,campus,shells,water,areas):
    """Retain both service-road verges, leaving a small break at the gate."""
    fronts=[Polygon(row['plan'][0],row['plan'][1:]) for row in areas if row['id'].startswith('eight-')]
    assert fronts
    hard=sh.union_all([Polygon(row['plan'][0],row['plan'][1:]) for row in areas
                      if row['layer'] in ('road','path','plaza','curb')])
    replacements={(x,z):(a,b,h,w) for x,z,a,b,h,w in spec['verge']}
    for p in canopy:
        old=tuple(p[:2])
        if old in replacements:
            a,b,h,_=replacements.pop(old)
            p[:]=[a,b,h,4]
    assert not replacements
    for x,z,h,w in spec['saplings']:
        canopy.append([x,z,h,4])
    widths={}
    for x,z,h,w in [*spec['saplings'],*[row[2:] for row in spec['verge']]]:
        p=Point(x,z)
        assert campus.contains(p) and water.disjoint(p) and p.distance(shells)>2.14
        assert hard.distance(p)>.54,(x,z,hard.distance(p))
        distances=sorted(math.hypot(x-a,z-b) for a,b,*_ in canopy+fixtures)
        assert distances[0]==0 and distances[1]>2.5,(x,z,distances[:2])
        widths[x,z]=w*.78
    return widths
