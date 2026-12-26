"""Estimated forecourt finishes and planting at Jiang'an East 4–6.

The construction photos constrain the portico and some paving edges. Keep
the archived map data separate. Work in metres along the facing walls.
"""
import json
from pathlib import Path
from math import atan2, cos, hypot, pi, sin

import shapely as sh
from shapely.geometry import Point, Polygon


class Wall:
    def __init__(self,x,z,dx,dz):
        self.x,self.z=x,z
        self.yaw=atan2(-dz,dx)
        self.c,self.s=cos(self.yaw),sin(self.yaw)

    def __call__(self,u,v):
        return (self.x+u*self.c+v*self.s,self.z-u*self.s+v*self.c)

    def region(self,*corners):
        return Polygon([self(*q) for q in corners])

    def rect(self,x0,x1,z0,z1):
        return self.region((x0,z0),(x1,z0),(x1,z1),(x0,z1))


study=json.loads((Path(__file__).resolve().parents[2]/'data/east-court.json').read_text())
design=study['layout']
planting_plan=study['planting']
four=Wall(*design['origin'],*design['edge'])
six=Wall(*study['sixWall']['origin'],*study['sixWall']['edge'])
# The opposite wall is not quite parallel. Keep the original centreline
# and both 8.8 m carriageway widths. Only change the visible finish here.
court=four.region((-3.85,-.19),(50.96,-.19),(50.96,27.60),(-3.85,30.08))
# Dark, short paved return seen in the foreground. This is not an
# assertion that the street continues through or has a mapped junction.
return_pad=four.region((-11.62,10),(-3.85,10),(-3.85,25.63),(-11.62,25.63))
porch=six.rect(13.94,31.34,-.17,6.63)
def levels(u,side):
    if not side:return planting_plan['four']
    base,slope=planting_plan['opposite']
    return [base+slope*u-d for d in planting_plan['five']]


def plot(lo,hi,side,edge=None):
    def limit(u):
        a,b=levels(u,side)
        if edge is None:return a,b
        w=planting_plan['widths'][side][edge]
        inset=planting_plan['sideMargin']
        return (b-inset-w,b-inset) if edge else (a+inset,a+inset+w)
    a,b=limit(lo)
    c,d=limit(hi)
    return four.region((lo,a),(hi,c),(hi,d),(lo,b))


beds=[plot(lo,hi,i%2) for i,(lo,hi) in enumerate(planting_plan['beds'])]
garden=sh.union_all(beds)
# SCU 12556. The edge and first band are both oblique to the wall.
# Retain the mapped drive under the stone. No barrier is placed on it.
def crossing(start, end, lo, hi):
    u,v=design['crossing']
    slope=design['rake']
    def point(d,y):
        return (u+slope*(y-v)+d*hypot(1,slope),y)
    return four.region(point(start,lo),point(end,lo),point(end,hi),point(start,hi))


# Ease the two visible corners into the asphalt. The left-hand planter
# in the photograph projects onto the mapped carriageway. Preserve the
# drive and its clear width there. These short radii are inferred.
lo,hi=design['outer']
def edge_at(v):
    return design['crossing'][0]+design['rake']*(v-design['crossing'][1])
apron=four.region(
    (-3.50,1.86),(-3.85,1.86),(-3.91,2.36),(-4.11,2.84),(-4.45,3.27),
    (-4.86,3.59),(-5.35,3.79),(-5.87,3.86),(-6.61,3.86),(-6.99,3.93),
    (-7.31,4.15),(-7.52,4.46),(edge_at(lo),lo),
    (edge_at(hi),hi),(-5.56,23.54),(-5.22,23.84),(-4.61,24.02),
    (-4.22,24.24),(-3.96,24.58),(-3.85,25.01),(-3.50,25.01))
court=court.union(apron)
# The curved apron continues beyond both ends of the original rectangular
# paint exclusion. Trim the approach to the same snapped stone edge.
paint_cut=four.rect(-13,51.52,2.5,23).union(sh.set_precision(court,.01))
header=crossing(0,design['borderDepth'],lo-1,hi+1.2).intersection(apron)
open_lane=four.region((-8,5.03),(51,5.03),(51,20.71),(-8,23.16))
stripes=[]
for j in range(9):
    middle=design['band']+j*design['interval']
    half=design['course']*.5
    stripes.append(crossing(middle-half,middle+half,*design['outer']))
bands=sh.union_all(stripes).intersection(open_lane)


def resurface(areas,emit,clear,campus):
    snap=lambda g:sh.set_precision(g,.01)
    mask=snap(court.union(porch).union(return_pad).intersection(campus.buffer(-.09)).difference(clear))
    cut=snap(garden)
    assert mask.contains(cut)
    # Trim the few existing surfaces touching the site. The callback
    # appends the snapped parts to the original export list.
    old=areas.copy()
    areas.clear()
    road=[]
    for a in old:
        if a['id'] in ('drive','curb','square','path'):
            g=Polygon(a['plan'][0],a['plan'][1:])
            if mask.intersects(g):
                if a['layer']=='road':road.append(snap(g).intersection(mask))
                emit(a['id'],a['layer'],g.difference(mask,grid_size=.01))
                continue
        areas.append(a)
    lanes=sh.union_all(road)
    assert lanes.area>490 and lanes.intersection(cut).area<.001
    skirt=snap(return_pad).intersection(mask).difference(snap(apron))
    emit('drive','road',lanes.intersection(skirt))
    emit('east-return','plaza',skirt.difference(lanes))
    edge=snap(garden.buffer(.19,join_style='mitre')).difference(cut)
    assert lanes.disjoint(edge)
    emit('east-rim','curb',edge)
    hard=mask.difference(skirt).difference(cut.union(edge))
    stripe=snap(bands)
    lip=snap(header)
    assert stripe.intersection(cut.union(edge)).area < .001
    assert lip.intersection(cut.union(edge)).area < .001
    for label,layer,area in [('east-setts','plaza',hard.difference(lanes)),
                             ('east-lane','road',hard.intersection(lanes))]:
        # Clip to the snapped road once. Then cut the exact same segments
        # from the base so both sides share every centimetre-grid vertex.
        border=area.intersection(lip)
        bars=area.intersection(stripe)
        plain=area.difference(border.union(bars))
        assert sh.set_precision(plain,0).intersection(sh.set_precision(border.union(bars),0)).area<.0001
        emit(label,layer,plain)
        emit('east-border',layer,border)
        emit('east-band',layer,bars)
    print('East garden',round(lanes.area,2),'m² original drives,',
          round(cut.area,2),'m² planted beds,',round(hard.area,2),'m² paving')


def planting(canopy,benches,lights,campus,paths,shells):
    # Apply adjustments after the last random draw. The six trees at the
    # approach and entrances were generic mature crowns unrelated to the
    # younger street trees in the reference views.
    row=study['sixSaplings']
    resize={(x,z):(h,4) for x,z,h,_ in row[6:]}
    resize.update({(x,z):(h,4) for x,z,h,_ in study['saplings'][:3]})
    for p in canopy:
        key=tuple(p[:2])
        if key in resize:p[2:]=resize.pop(key)
    assert not resize,resize
    seats=[p for p in benches if p[:2]==[235.29,-525.66]]
    assert len(seats)==1
    furniture=study['fixtures']
    assert any(q[:2]==furniture['returnSeat'] for q in benches)
    for i,(u,v) in enumerate(furniture['seats']):
        x,z=four(u,v)
        footprint=four.rect(u-1.04,u+1.04,v-.414,v+.414)
        assert campus.contains(footprint) and footprint.disjoint(paths) and footprint.disjoint(garden)
        assert footprint.distance(shells)>2
        if i==0:seats[0][:]=[x,z,four.yaw-pi]
        else:benches.append([x,z,four.yaw-pi])
    for u,v,turn in furniture['lamps']:
        x,z=four(u,v)
        assert garden.contains(Point(x,z).buffer(.23))
        lights.append([x,z,four.yaw+pi/2*turn])
    def sapling(x,z,h,kind):
        pt=Point(x,z)
        assert campus.contains(pt) and pt.distance(paths)>.74 and pt.distance(shells)>2.1,(x,z)
        assert min(hypot(x-a[0],z-a[1]) for a in canopy+lights+benches)>2.15,(x,z)
        canopy.append([x,z,h,kind])
    for x,z,h,_ in study['saplings'][3:]:
        assert garden.contains(Point(x,z))
        sapling(x,z,h,4)
    for x,z,h,_ in row[:6]:
        assert porch.distance(Point(x,z))>1
        sapling(x,z,h,4)
    # The broadleaf sheet is 0.78 heights across. Bake its projected
    # spread at the same width as the visible crown.
    return {(x,z):.78*w for x,z,h,w in study['saplings']+row}


def garden_shade(a,pixels):
    """The same trimmed rows now supply the contact shadows and geometry."""
    margin=planting_plan['endMargin']
    for i,bed in enumerate(beds):
        l,r=planting_plan['beds'][i]
        for edge in range(2):
            intervals=[(l+margin,r-margin)]
            for index,which,left,right in planting_plan['gaps']:
                if i==index and edge==which:
                    intervals=[(a,b) for x,y in intervals
                               for a,b in [(x,min(y,left)),(max(x,right),y)] if b-a>.1]
            for x,y in intervals:
                hedge=plot(x,y,i%2,edge)
                assert bed.contains(hedge)
                a.polygon(pixels(hedge.exterior.coords),fill=116)
