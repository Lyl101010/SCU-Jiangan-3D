"""Estimated forecourt finishes and planting at Jiang'an East 4–6.

The construction photos constrain the portico and some paving edges. Keep
the archived map data separate. Work in metres along the facing walls.
"""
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


four=Wall(227.48,-508.93,-31.85,-37.90)
six=Wall(130.08,-513.96,-32.93,-41.34)
# The opposite wall is not quite parallel. Keep the original centreline
# and both 8.8 m carriageway widths. Only change the visible finish here.
court=four.region((-3.85,-.19),(50.96,-.19),(50.96,27.60),(-3.85,30.08))
# Dark, short paved return seen in the foreground. This is not an
# assertion that the street continues through or has a mapped junction.
return_pad=four.region((-11.62,10),(-3.85,10),(-3.85,25.63),(-11.62,25.63))
porch=six.rect(13.94,31.34,-.17,6.63)
paint_cut=four.rect(-13,51.52,2.5,23)
beds=[]
for lo,hi in [(-2.18,7.75),(10.95,18.98),(30.79,38.88),(42.27,49.27)]:
    beds.append(four.rect(lo,hi,2.29,4.82))
    def back(u):return 29.827-.045*u
    beds.append(four.region((lo,back(lo)-6.59),(hi,back(hi)-6.59),
                            (hi,back(hi)-2.34),(lo,back(lo)-2.34)))
garden=sh.union_all(beds)
# Continuous grey setts. Narrow stone courses run across the central
# strip without creating a raised step or covering the tree wells.
bands=sh.union_all([four.rect(u-.24,u+.24,4.82,22.45-.045*u)
                    for u in [-3.40,3.46,10.32,17.18,24.04,30.9,37.76,44.62,50.46]])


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
    skirt=snap(return_pad).intersection(mask)
    emit('drive','road',lanes.intersection(skirt))
    emit('east-return','plaza',skirt.difference(lanes))
    edge=snap(garden.buffer(.19,join_style='mitre')).difference(cut)
    assert lanes.disjoint(edge)
    emit('east-rim','curb',edge)
    hard=mask.difference(skirt).difference(cut.union(edge))
    stripe=snap(bands)
    for label,layer,area in [('east-setts','plaza',hard.difference(lanes)),
                             ('east-lane','road',hard.intersection(lanes))]:
        emit(label,layer,area.difference(stripe))
        emit('east-band',layer,area.intersection(stripe))
    print('East garden',round(lanes.area,2),'m² original drives,',
          round(cut.area,2),'m² planted beds,',round(hard.area,2),'m² paving')


def planting(canopy,hedges,benches,lights,campus,paths,shells):
    # Apply adjustments after the last random draw. The six trees at the
    # approach and entrances were generic mature crowns unrelated to the
    # younger street trees in the reference views.
    resize={(234.5,-495.1):(6.1,2), (241.7,-501.1):(5.2,2), (242.1,-528.4):(5.3,2),
            (139.1,-520.9):(5.25,2), (147.5,-527.2):(4.5,2), (161.6,-519.3):(6.2,2)}
    for p in canopy:
        key=tuple(p[:2])
        if key in resize:p[2:]=resize.pop(key)
    assert not resize,resize
    seats=[p for p in benches if p[:2]==[235.29,-525.66]]
    assert len(seats)==1
    seats[0][:]=[*four(9.36,22.52),four.yaw-pi]
    for u,v,yaw in [(-1.48,4.26,four.yaw-pi/2),(34.79,22.28,four.yaw+pi/2)]:
        lights.append([*four(u,v),yaw])
    def sapling(w,u,v,h):
        x,z=map(lambda n:round(n,1),w(u,v))
        pt=Point(x,z)
        assert campus.contains(pt) and pt.distance(paths)>.74 and pt.distance(shells)>2.1,(x,z)
        assert min(hypot(x-a[0],z-a[1]) for a in canopy+lights+benches)>2.15,(x,z)
        canopy.append([x,z,h,2])
    for u,v,h in [(1.17,3.52,5.6),(6.28,3.48,4.2),(14.86,3.57,4.9),
                  (34.68,3.42,5.5),(45.65,3.52,4.4),
                  (.29,25.27,5.15),(14.92,24.69,5.1),(32.38,23.99,4.9),(45.68,23.44,5.57)]:
        assert garden.contains(Point(four(u,v)))
        sapling(four,u,v,round(h,1))
    for u,v,h in [(2.1,2.23,5.4),(8.48,2.24,4.7),(12.38,2.21,5.8),
                  (33.4,3.16,4.6),(40.46,3.11,5.5),(48.54,3.19,4.8)]:
        sapling(six,u,v,h)
    for i,g in enumerate(beds):
        # Soft hedge rows stay inside the stone edging. End clearances
        # reserve the links to all three entrances and the bench.
        for j in range(88):
            u=-1.74+j*.583
            for k in range(2 if i%2 else 1):
                v=29.827-.045*u-5.98+2.97*k if i%2 else 4.21
                p=Point(four(u,v))
                if not g.contains(p) or p.distance(g.boundary)<.44:continue
                if min(p.distance(Point(a[:2])) for a in lights[-2:])<.61:continue
                x,z=p.coords[0]
                h=round(.67+.053*cos(j*.93+i)+.044*sin(j*1.71),2)
                hedges.append([round(x,2),round(z,2),h,(i+k+j//5)%2])
