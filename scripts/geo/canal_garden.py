"""Photo-informed promenade. The tree and lamp positions are estimates.
Run after the original seeded placement, preserving unrelated specimens.
"""
import json
import math
import random
from pathlib import Path

import shapely as sh
from shapely.geometry import Point, Polygon


root = Path(__file__).resolve().parents[2]
spec = json.loads((root/'data/canal-garden.json').read_text())
study = json.loads((root/'data/canal-study.json').read_text())
x0,z0 = study['anchor']['axisOrigin']
yaw = math.atan(-study['anchor']['axisSlope'])
c,s = math.cos(yaw),math.sin(yaw)
angle = math.radians(spec['roadAngle'])
ca,sa = math.cos(angle),math.sin(angle)
u0 = spec['roadCentre']


def point(u,v):
    return x0+c*u+s*v,z0-s*u+c*v


def local(p):
    x,z = p[0]-x0,p[1]-z0
    return x*c-z*s,x*s+z*c


def road(x,r):
    return point(u0+sa*x+ca*r,sa*r-ca*x)


def rect(u,v,w,d,func=point):
    return Polygon([func(u+i*w*.5,v+j*d*.5) for i,j in [(-1,-1),(1,-1),(1,1),(-1,1)]])


def books():
    depth = spec['bookDepth']
    return [rect(u,side*(spec['edge']+.5*depth),spec['bookHalf']*2,depth)
            for u in spec['books'] for side in [-1,1]]


def lamps():
    return [point(u,v) for u in spec['lampU'] for v in spec['lampV']]


def wells():
    # Two tree rows frame each group of calendar sculptures. Stagger
    # them slightly. The paving holes follow the actual planted roots.
    rand = random.Random(185934942)
    for side in [-1,1]:
        for row,v in enumerate(spec['treeV']):
            for k in range(64):
                u = 2.6+9*k+row*.64+rand.uniform(-.29,.29)
                if 201<u<271:continue
                # Shift the nearest tree out of the plinth, within its bay.
                near = min(spec['books'],key=lambda x:abs(u-x))
                if abs(near-u)<3.32:
                    left,right = near-3.34,near+3.34
                    u = min([left,right],key=lambda x:abs(x-u))
                if u<0 or u>574:continue
                # Leave both diagonal exits clear of trunks.
                if (side>0 and (86<u<93 or 415<u<421) or
                        side<0 and (57<u<64 or 449<u<454)):continue
                # The first inner-row pit clipped the west diagonal's
                # bank exit. Use the vacant outer-row bay at the same U.
                # Keep the random sequence and every other root fixed.
                band = spec['treeV'][1] if side<0 and not row and 56<u<57 else v
                x,z = point(u,side*(band+rand.uniform(-.105,.105)))
                h = rand.uniform(6.6,9.6) if row else rand.uniform(5.6,8.25)
                if u>495:h *= .82
                kind = rand.choice([1,1,4,5,2,2] if row else [0,4,4,5,1])
                # Keep roots and wells. The small crowns closest to the
                # two SCU camera stations do not cover the eaves in situ.
                if side<0 and 271<u<274:
                    h,kind=((5.25,0) if row else (4.1,1))
                if side<0 and 433<u<436 and not row:
                    h,kind=5.6,1
                yield round(x,2),round(z,2),round(h,1),kind


def pave(areas,ways,emit,campus):
    def polygon(area):
        return Polygon(area['plan'][0],area['plan'][1:])
    way, = [w for w in ways if w['id']==spec['road']]
    line = sh.LineString(way['path'])
    assert way['bridge'] and line.distance(Point(road(0,0)))<.01
    assert max(line.distance(Point(road(0,y)))for y in [-20,20])<.01
    bridge, = [a for a in areas if a['id']=='roaddeck' and polygon(a).contains(Point(road(0,0)))]
    bridge['deck']['way'] = spec['road']
    # The existing rounded road buffer tapers away from the planter
    # at the NW end. Add an independent triangular stone apron there.
    first,last = spec['potCentres'][0],spec['potCentres'][-1]
    ledge = rect(spec['potFront']-.087,.5*(first+last),1.7,last-first+1.738,road)
    gap = ledge.difference(polygon(bridge))
    assert gap.geom_type=='Polygon' and 12<gap.area<16 and campus.covers(gap)
    assert all(polygon(a).distance(gap)>2 for a in areas if a['layer'] in ('road','water'))
    emit('canal-shoulder','bridge',gap)
    protected = sh.union_all([polygon(a) for a in areas if a['layer'] in
                              ('plaza','path','bridge','road','paving','curb','water')])
    # Connect the broad walks along the water to the city-side sidewalk.
    # Preserve the original driveway, open water and the grass outside.
    frame = rect(288.1,0,582.2,46.2)
    ribbon = frame.difference(protected)
    holes = []
    for x,z,_,_ in wells():
        u,v = local([x,z])
        hole = rect(u,v,2*spec['pitRadius'],2*spec['pitRadius'])
        assert hole.distance(protected)>.13,(u,v)
        assert all(hole.distance(prev)>.49 for prev in holes),(u,v)
        holes.append(hole)
    # Exclude the sub-2 cm seal at the mapped water edge. That gap is
    # already closed by the top tread in canalSurface.ts.
    fields = [g for g in sh.get_parts(ribbon) if g.area>200]
    assert len(fields)==2
    apron = sh.union_all(fields).difference(sh.union_all(holes))
    assert campus.covers(apron) and apron.area>9000
    emit('canal-grove','plaza',apron)
    print('History promenade',len(holes),'wells,',len(books()),'calendars,',
          len(lamps()),'lamps,',round(apron.area,2),'m²')


def planting(canopy,hedges,paths,campus,water,shells):
    def keep(p,margin):
        u,v = local(p)
        return not (-3-margin<u<579.2+margin and abs(v)<23.1+margin)
    old = len(canopy),len(hedges)
    # Do not touch the gate's dedicated wells at U > 579 m.
    canopy[:] = [p for p in canopy if keep(p,0) or local(p)[0]>578.]
    hedges[:] = [p for p in hedges if keep(p,1.35)]
    reserve = sh.union_all(books())
    for x,z,h,k in wells():
        p = Point(x,z)
        assert campus.contains(p) and min(p.distance(g) for g in (paths,shells,water))>1.4
        assert min(math.hypot(x-a,z-b) for a,b,*_ in canopy)>3.,(local((x,z)),x,z)
        assert reserve.distance(p)>1.98 and min(math.dist((x,z),c) for c in lamps())>2.
        canopy.append([x,z,h,k])
    print('Canal planting',len(canopy)-old[0],'tree delta,',old[1]-len(hedges),'shrubs cleared')


def pruning():
    return {(x,z):.72 for x,z,_,_ in wells()}


def shadows(ao,sun,lamps_map,spots,pixels,oval):
    for x,z in lamps():
        oval(lamps_map,x,z,4.79,4.79,181)
        oval(spots,x,z,2.04,2.04,92)
        oval(ao,x,z,.73,.73,91)
        sun.line(pixels([(x,z),(x-4.4,z-.90)]),fill=121)
        oval(sun,x-4.31,z-.89,.75,.58,117)
    for book in books():
        ao.polygon(pixels(book.exterior.coords),fill=55)
        sun.polygon(pixels(book.exterior.coords,-.68,-.13),fill=58)
    for side in [-1,1]:
        for r in spec['potCentres']:
            x,z = road(side*(spec['potFront']+.8),r)
            oval(ao,x,z,1.46,1.46,61)
            oval(sun,x-1.74,z-.36,1.6,1.37,55)
