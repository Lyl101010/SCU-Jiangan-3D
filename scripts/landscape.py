"""Reproducible plant distribution, area lights and baked ground occlusion.
These are illustrative elements, not an inventory of individual trees.
"""
from __future__ import annotations
import json, math, random
from collections import defaultdict
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageChops
from shapely.geometry import Point, Polygon, LineString, box
from shapely.ops import unary_union
from west_gardens import garden_planting
from geo.library_walk import path as garden_row, point as library_point, east as east_layout
from geo.streets import MARKET, surface_spec
from geo.arena_shadow import arena_shadow
from prepare import (ROOT,areas,planting_areas,planting_hall,planting_lake,wing_terrace,law,wen,arena_roof,west_courts,sh,OUT,encode,xy,ids,geoms,tags,campus,shells,water,visible_water,stream,planting_ways,bridgeRect,
                     buildings,asphalt,plaza,office_front,library_garden,east_garden,base_walks,court_walks,paved,deck,disk,rect)
# Linear, north-up Copernicus-derived vegetation weights, 10 metres per cell.
# A high reading may be grass or shrubs. It is only a probability modifier.
vegetation=np.asarray(Image.open(ROOT/'data/geo/vegetation/weights.png'),dtype=float)/255
def green(x,z):
    u,v=(x+1535)*.1,(z+1025)*.1
    if not(0<=u<307 and 0<=v<205):return .5
    i,j=int(u),int(v)
    a,b=u-i,v-j
    return float((1-b)*((1-a)*vegetation[j,i]+a*vegetation[j,i+1])+
                 b*((1-a)*vegetation[j+1,i]+a*vegetation[j+1,i+1]))
rnd=random.Random(1896)
uni=rnd.uniform
pick=rnd.choice
canopy=[];lights=[];hedges=[];benches=[]
spacing=defaultdict(list)
woods=unary_union([geoms[i] for i in ['w681334505','w681334506','w681334507','w599647564','w953475816']])
courts=unary_union([geoms[i] for i in ids('sport')])
# Keep the original planted verge outside the narrower market pavement.
market_verge=geoms[MARKET].buffer(surface_spec(MARKET,tags[MARKET])[0]/2,quad_segs=3)
paths=unary_union([asphalt,base_walks,deck,market_verge])
# Reproduce the campus scatter before applying local edits at the hall.
seed_shells=shells.difference(geoms['w604436540']).union(planting_hall)
seed_water=water.union(planting_lake)
banned=unary_union([seed_shells.buffer(2.2),seed_water.buffer(1.3),paths.buffer(1.2),plaza,courts.buffer(1.2),
                   geoms['e-south-bridge'].buffer(7.6),rect(37.42,458.06,48,14,14.036),
                   rect(40.08,468.74,29,4,14.036),rect(-556,182,98,12),
                   LineString([(-158,-117),(-116.5,-149)]).buffer(7),
                   rect(-527,246,22,49),rect(-574,147,66,11,6),
                   bridgeRect(-430,31,-19,19),disk(-24,97,34),rect(544,-331,70,65,37),
                   rect(114,350,15,19,37),rect(-144,254,157,42,37),rect(-770,399,220,47,-53)])
lawn=campus.difference(banned)
for g in (banned,woods,lawn,campus,shells,water,courts,plaza,paths):sh.prepare(g)
def check(g,x,z):return bool(sh.contains_xy(g,x,z))
def place(x,z,size,species=0,gap=4,hard=False):
    if not hard and not check(lawn,x,z):return
    if ((x-386)**2+(z+149)**2<13**2 or (x-101)**2+(z-360)**2<13**2 or
        (x-234)**2+(z+450)**2<14**2 or (x+24)**2+(z+8)**2<10**2):return
    ix,iz=int(x//8),int(z//8)
    for i in range(ix-1,ix+2):
        for j in range(iz-1,iz+2):
            for px,pz in spacing[i,j]:
                if (x-px)**2+(z-pz)**2 < gap**2:return
    spacing[ix,iz].append((x,z))
    canopy.append([round(x,1),round(z,1),round(size,1),species])
def row(a,b,n,t,heights,jitter=.5,hard=False):
    x,z=a;dx=b[0]-x;dz=b[1]-z
    for i in range(n+1):
        place(x+dx*i/n+uni(-jitter,jitter),z+dz*i/n+uni(-jitter,jitter),uni(*heights),t,3,hard)
# Cypresses and broadleaf stands frame the library in the waterfront photos.
row((-188,50),(-180,32),5,2,(10,17),.4)
row((-174,29),(-148,14),7,2,(9,15),.65)
row((-141,14),(-108,32),6,2,(10,15),.5)
row((-182,79),(-166,98),5,2,(10,14),.5)
row((-148,125),(-133,151),5,3,(6.5,9.5),1.6)
# Symmetric tree avenues alongside the two axial ponds.
for d in [-1,1]:
    x0,z0=513.9,-310
    for a in range(9,585,9):
        for b in (12,21):
            x=x0-.7937*a-.608*d*b
            z=z0+.608*a-.7937*d*b
            place(x+uni(-.4,.4),z+uni(-.4,.4),uni(8,11.8)*((.50 if b==12 else .73) if a<79 else 1),pick([0,4,4,5]) if b==12 else 2,4)
# Reserve the old planting cells until all seeded neighbourhoods are done.
arch_slots=set()
def gate_tree(u,v,rng):
    x=521.02-.60885*u+.79329*v
    z=-315.38-.79329*u-.60885*v
    if not check(paths,x,z) and not check(shells,x,z):
        h=rng.uniform(11,14) if u==-10.4 else rng.uniform(8,11)
        arch_slots.add((round(x,1),round(z,1)))
        place(x,z,h*(.77 if u>0 else 1),rng.choice([0,0,1,5] if abs(u)>12 else [1,4,5,5]),3,True)
for u in (-26,-18.8,18.8,26):
    for v in (4,14,24,34):gate_tree(u,v,rnd)
place(-24,97,6.2,0,4,True)
# Tidy groves along boundaries of athletic fields.
for i in ids('sport'):
    if i=='w1174250744':continue
    curve=geoms[i].buffer(4).exterior
    for dist in np.arange(0,curve.length,9):
        p=curve.interpolate(dist)
        place(p.x,p.y,uni(7,11.5),pick([0,1,2,4]),5)
# Trees in individual stone beds along the east end of the bridge.
from prepare import bridgePoint
forecourt=json.loads((ROOT/'data/forecourt.json').read_text())
for u,v,h in forecourt['trees']:
    x,z=bridgePoint(u,v)
    # Preserve the former height draw so unrelated planting stays fixed.
    uni(3.5,5.3)
    place(x,z,h,0,2,True)
# The tall parallel rows facing the West No.1 dining hall are visible in
# the university panorama. Keep the paths across Youth Square open.
for u in [-16.1,16.1]:
    for v in [34.3,44.18,54.06,63.94]:
        c,s=math.cos(1.820265),math.sin(1.820265)
        place(-658.10+u*c+v*s,314.68+v*c-u*s,uni(9,11),4,3,True)
# Low planters along the covered passage at Qiming B, C and D.
for u in (19,42,51,60,69,78,85,107,116,136,145,154,178):
    v=-28.4-.022*u
    x,z=-62.49-.8107623*u-.5853755*v,197.81+.5853755*u-.8107623*v
    if not any(check(g,x,z) for g in (shells,water,paths)):
        place(x,z,uni(8.5,12.5),2,4,True)
# Reinforce road edges. Do not place props in the roadway or inside towers.
for way in planting_ways:
    if way['bridge'] or way['side'] and way['id']!='w1490039901':continue
    line=LineString(way['path'])
    w=way['width']*.5
    if line.length<22:continue
    kind=pick([0,0,1,4,5])
    for side in [-1,1]:
        for distance in np.arange(4+uni(0,4),line.length-3,uni(8,11)):
            p=line.interpolate(distance);p2=line.interpolate(distance+1)
            dx=p2.x-p.x; dz=p2.y-p.y
            ox,oz=side*dz,-side*dx
            x,z=p.x+ox*(w+3.25),p.y+oz*(w+3.25)
            place(x+uni(-.4,.4),z+uni(-.4,.4),uni(7.5,12),kind,4.9)
        if side==1 or w<4.7:continue
        for dist in np.arange(12,line.length-4,30):
            p=line.interpolate(dist);b=line.interpolate(dist+1)
            dx,dz=b.x-p.x,b.y-p.y
            x,z=p.x-(w+1)*dz,p.y+(w+1)*dx
            if not check(campus,x,z) or any(check(g,x,z) for g in (shells,water,courts,paths)):continue
            lights.append([*xy((x,z)),round(math.atan2(-dx,dz),3)])
# Waterfront walkways, willow groups and alternating shrubs.
shore=planting_lake
for j,r in enumerate([shore.exterior,*shore.interiors]):
    for d in np.arange(0,r.length,6):
        a=r.interpolate(d); b=r.interpolate(d+1 if d+1<r.length else d)
        dx,dz=b.x-a.x,b.y-a.y
        for sign in [-1,1]:
            w=uni(2.4,6)
            x=a.x+dz*w*sign;z=a.y-dx*w*sign
            if not check(lawn,x,z):continue
            if rnd.random()<.82:
                place(x,z,uni(7.,12.3),pick([0,1,2,3,3,3]),4.6)
            else:
                for k in range(3):
                    bx,bz=x+uni(-1.6,1.6),z+uni(-1.6,1.6)
                    if check(lawn,bx,bz):hedges.append([round(bx,1),round(bz,1),round(uni(.7,1.65),1),pick([0,1,2])])
# Young courtyard trees between the main paths of Wenxiang.
for x,z,h in [(361.55,-332.53,6.2),(366.18,-326.5,5.7),(351.44,-328.3,5.8),(356.25,-322.03,5.5)]:
    place(x,z,h,4,3.4)
# Dense groves alternate with real clearings.
for _ in range(25600):
    x=uni(-1225,1170);z=uni(-780,760)
    if not check(lawn,x,z):continue
    dense=check(woods,x,z)
    f=math.sin(x*.037+z*.058)+math.sin(x*.093)*math.cos(z*.064)+math.cos(z*.041-x*.017)
    signal=green(x,z)
    if not dense:
        if f+4.85*(signal-.46)<-.52 or rnd.random()>.40+.67*signal:continue
    elif rnd.random()>.65+.49*signal:continue
    height=uni(8.2,17.4) if dense else uni(6.1,12.5)
    place(x,z,height*(.91+signal*.16),pick([0,0,0,1,1,2,3,4,5,5]),5.4 if dense else 8.55-2.8*signal)
# Regional context kept deliberately generic, not used for navigation.
for _ in range(7600):
    x=uni(-1680,1530);z=uni(-1130,1050)
    if check(campus,x,z) or check(water,x,z) or check(paths,x,z):continue
    if check(campus,x+25,z) or check(campus,x-25,z) or check(campus,x,z-25) or check(campus,x,z+25):continue
    if math.sin(x*.021)*math.cos(z*.04)+1.6*(green(x,z)-.46)<.15:continue
    if check(banned,x,z):continue
    place(x,z,uni(8,15),pick([0,0,1,2,4,5]),6,True)
# Keep the dormitory and the transverse axis visible from the No. 10 gate.
for item in canopy:
    if item[:2]==[-930.9,402.2] and check(lawn,-930.9,407.4):
        item[1]=407.4
# Local paths must not change the seeded sequence in other districts.
# First generate the same candidates, then clear these courtyard approaches.
approach_clearance=court_walks.buffer(1.2).union(office_front)
sh.prepare(approach_clearance)
canopy[:]=[p for p in canopy if not check(approach_clearance,*p[:2])]
hedges[:]=[p for p in hedges if not check(approach_clearance,*p[:2])]
lawn=lawn.difference(approach_clearance)
paths=paths.union(court_walks).union(office_front)
sh.prepare(lawn);sh.prepare(paths)
# Short ornamental trees and willows in front of the energy institute.
# Keep both the stair axis and the ramp exit clear. Match the south wall
# frame in src/model/energy.ts, without consuming any layout RNG draws.
ec,es=57.53/math.hypot(57.53,11.29),11.29/math.hypot(57.53,11.29)
for u,v,h,t in [(-1.9,9.8,6.1,0),(3.1,12.7,6.4,4),(8.5,14.2,5.3,1),
                 (17.5,12.8,4.9,5),(23.2,14.2,6.8,0),(28.2,11.7,5.7,4),
                 (33.6,13.5,6.3,0),(39.2,12.2,6.6,3),(45.3,10.2,5.1,1),
                 (49.4,15.2,7.6,3),(53.7,10.1,5.5,0)]:
    place(-773.98+ec*u+es*v,-386.22-es*u+ec*v,h,t,3.8)
# The West No. 2 courtyard photograph shows smaller trees among the blocks.
for p in canopy:
    dx,dz=p[0]+810,p[1]-575
    if -48<dx*.970296-dz*.241922<-15 and -25<dz*.970296+dx*.241922<47:
        p[2]=min(p[2],4.8)
# 1700 and 35705 show an open meadow below the library staircase.
# Keep the advancing bank visible in both views, retaining the trees
# behind the stairs. Do this after the campus-wide seeded placements.
meadow=Polygon([(-219.,107.),(-205.,99.),(-188.,104.),(-183.4,126.),(-146.,132.4),(-134.,137.),(-134.,149.),(-211.,152.)])
removed=[p for p in canopy if check(meadow,*p[:2])]
assert len(removed)==16
canopy[:]=[p for p in canopy if not check(meadow,*p[:2])]
for p in canopy:
    if p[:2]==[-143.8,131.1]:
        p[2:]=[12.83,2]
for x,z,h,k in [(-182.5,108.4,9.1,0),(-177.4,119.3,6.2,5),(-148.4,129.2,13.5,2)]:
    place(x,z,h,k,3.1)
assert not any(check(meadow,*p[:2]) for p in canopy)
# SCU's oblique panorama resolves the previously hidden foreground
# beside the terrace. Keep the meadow open except for this small group.
# Relocate the six synthetic spires in front of the sloping window and
# the one tree on the north link after the campus-wide pass.
replace={(-182.2,79.4),(-178.4,82.3),(-175.6,86.2),(-172.6,90.6),
         (-169.3,94.1),(-166.5,98.3),(-194.4,55.4)}
count=len(canopy)
canopy[:]=[p for p in canopy if tuple(p[:2]) not in replace]
assert len(canopy)==count-len(replace)
lake_screen={(-217.7,116.7):(6.2,0),(-223.,112.7):(6.7,3),
             (-225.5,108.2):(5.9,3),(-195.4,75.5):(4.35,4)}
for p in canopy:
    change=lake_screen.get(tuple(p[:2]))
    if change:p[2:]=change
for u,v,h,k in [(-60,-13.72,8.1,2),(-60.73,-10.81,9.3,2),(-58.73,-3.83,8.,2),
                (-67.87,-55.94,6.8,0),(-66.41,-67.71,6.1,5),
                (-63.72,-77.09,7.42,0),(-52.42,-91.37,7.55,4)]:
    x,z=library_point(u,v)
    assert Point(x,z).distance(library_garden)>2.6
    assert Point(x,z).distance(paths)>2.6 and Point(x,z).distance(water)>2.6
    place(x,z,h,k,2.85,True)
assert len(canopy)==count
assert all(Point(x,z).distance(library_garden)>.85 for x,z,_,_ in canopy
           if -240<x<-135 and 0<z<150)
# The automatic exclusion around the long bridge covers most of the
# narrow island shoulders. Place the tree row from the two bridge photos on
# mapped dry ground only, outside the clear width of both promenades.
island_trees=[
    (-143, 18.62, 7.5, 3),
    (-136, 18.35, 5.9, 3),
    (-126, 18.36, 7.3, 3),
    (-120, 17.41, 5.57, 1),
    (-112, 18.7, 5.91, 3),
    (-152, 17.82, 5.7, 0),
    (-105.65, -18.45, 4.76, 0),
    (-111.55, -20.02, 4.96, 5),
    (-119.62, -18.52, 6.34, 0),
    (-128.4, -18.17, 5.82, 4),
    (-138.1, -18.35, 4.32, 1),
    (-141.2, -20.65, 5.44, 4),
]
before_island=len(canopy)
for u,v,h,k in island_trees:
    x,z=bridgePoint(u,v)
    base=Point(round(x,1),round(z,1))
    assert base.distance(water)>1.36 and base.distance(paths)>1.8
    place(x,z,h,k,2.8,True)
assert len(canopy)-before_island==len(island_trees)
# Small shrubs close to the camera, served by cell.
# Seed each cluster by the parent tree location. Removing one tree for
# a doorway must not reshuffle every district or invalidate the whole cache.
for tx,tz,_,_ in canopy:
    shrub=random.Random((round(tx*10)+20000)*40001+round(tz*10)+20000)
    if shrub.random()>.27:continue
    x=tx+shrub.uniform(-5,5);z=tz+shrub.uniform(-5,5)
    if not check(lawn,x,z):continue
    for j in range(shrub.randint(2,6)):
        a=x+shrub.uniform(-2.7,2.7);b=z+shrub.uniform(-1.7,1.7)
        if check(lawn,a,b):hedges.append([round(a,1),round(b,1),round(shrub.uniform(.6,1.65),1),shrub.choice([0,0,1,2])])
# Low shrubs at the sill leave the building curb and both arcs clear.
library_rng=random.Random(170337484)
library_start=len(hedges)
for i in range(18):
    for j in range(4):
        x,z=library_point(-41.38-1.12*j+library_rng.uniform(-.32,.32),
                          -56.41+1.025*i+library_rng.uniform(-.32,.32))
        h=round(library_rng.uniform(.64,1.21),1)
        plant=Point(round(x,1),round(z,1))
        if min(plant.distance(library_garden),plant.distance(paved))<.32+.67*h:continue
        hedges.append([plant.x,plant.y,h,library_rng.randrange(2)])
print('Library low shrubs',len(hedges)-library_start)
# Patchy, low planting on the island. The sign changes between the
# library and Qiming sides. Crown radii leave the pedestrian lanes free.
island_rng=random.Random(357051700)
island_start=len(hedges)
for side in (-1,1):
    for i in range(17):
        u=-158+3.13*i+island_rng.uniform(-.85,.85)
        v=side*island_rng.uniform(16.0,19.4 if side>0 else 23.7)
        for j in range(island_rng.randint(3,7)):
            x,z=bridgePoint(u+island_rng.uniform(-2.1,2.1),v+island_rng.uniform(-1.7,1.7))
            h=round(island_rng.uniform(.81,2.27),1)
            p=Point(round(x,1),round(z,1))
            if p.distance(water)<.8 or p.distance(paths)<.81*h+.24:continue
            hedges.append([p.x,p.y,h,island_rng.randrange(2)])
print('Island trees and shrubs',len(island_trees),len(hedges)-island_start)
for way in planting_ways:
    if way['bridge']:continue
    l=LineString(way['path'])
    for d in np.arange(19,l.length-7,62):
        p=l.interpolate(d);q=l.interpolate(d+1);dx,dz=q.x-p.x,q.y-p.y
        shift=way['width']/2+1.5
        x,z=p.x+dz*shift,p.y-dx*shift
        if not check(campus,x,z) or any(check(g,x,z) for g in [paths,water,shells,courts]):continue
        benches.append([*xy([x,z]),round(math.atan2(-dz,dx),3)])
garden=random.Random(17011702)
for u in (-26,-18.8,18.8,26):gate_tree(u,-6.2,garden)
for u in (-10.4,11.3):
    for v in (-8.1,4.4,11.3,18.45,25.6,32.75):gate_tree(u,v,garden)
place(-124.09,115.88,6.3,0,3,True)
# Match the six freestanding planters around the sunken dining plaza.
for x,z,h,k in [(897.8,272.7,6.6,0),(903.9,282.5,6.2,0),(906.4,262.0,5.9,4),
                (922.5,251.9,6.2,4),(935.9,248.9,6.7,0),(942.1,258.7,6.4,0)]:
    place(x,z,h,k,3,True)
garden_planting(west_courts,canopy,hedges,benches)
# The first two spires are beyond the projecting corner. Retain them
# at the lake. Replace only the five fronting the windows in SCU 37484.
# Run after all seeded planting, to leave the rest of the campus intact.
old_row={(-130.5,19.8),(-124.2,22.9),(-118.8,26.4),(-113.2,28.7),(-107.7,31.9)}
old_count=len(canopy)
canopy[:]=[p for p in canopy if tuple(p[:2]) not in old_row]
assert len(canopy)==old_count-len(old_row)
trees=[
    (34.18, -65.24, 8.6, 1),
    (33.79, -58.74, 8.15, 5),
    (35.82, -51.63, 6.2, 0),
    (37.71, -45.87, 8.97, 0),
    (37.34, -37.42, 8.6, 1),
    (39.23, -31.03, 7.25, 0),
    (45.12, -33.94, 6.5, 1),
    (43.53, -41.56, 6.57, 0),
    (49.24, -16.67, 9.78, 0),
    (51.59, -18.84, 6.36, 1),
    (55.11, -52.37, 11.72, 0),
    (60.15, -58.15, 12.84, 1),
    (55.42, -43.53, 11.94, 0),
    (67.81, -48.61, 10.97, 1),
    (59.75, -35.35, 8.08, 0),
    (66.83, -38.16, 8.64, 0),
]
centre=Point(library_point(51,-43))
nearby=[Point(x,z) for x,z,_,_ in canopy if centre.distance(Point(x,z))<60]
for u,v,h,k in trees:
    raw=library_point(u,v)
    plant=Point(*(round(t,1) for t in raw))
    assert lawn.contains(plant),(u,v)
    assert min(plant.distance(g) for g in [paths,shells,water,east_garden])>2.6
    assert plant.distance(paved)>2.25 and min(plant.distance(t) for t in nearby)>3
    canopy.append([plant.x,plant.y,round(h,1),k])
    nearby.append(plant)

# Retire the old clump in the newly traced paving. Break up the edge
# towards the two lamps, with a gap near the corner of the veranda.
hedges[:]=[p for p in hedges if math.dist(p[:2],(centre.x,centre.y))>55 or
           Point(*p[:2]).distance(east_garden)>.28+.66*p[2]]
east_start=len(hedges)
e_rng=random.Random(37484)
for u0,v0,n,r in [(32.47,-28.86,15,.94),(52.26,-29.27,18,.92),
                  (34.22,-50.72,5,1.04),(40.15,-61.32,8,.9),
                  (48.73,-14.84,4,.91),(61.58,-31.34,9,1.1)]:
    for i in range(n):
        u=u0+r*i+e_rng.uniform(-.18,.18)
        v=v0+e_rng.uniform(-.68,.62)
        x,z=library_point(u,v)
        pt=Point(round(x,1),round(z,1))
        h=round(e_rng.uniform(.67,1.42),1)
        if not lawn.contains(pt):continue
        if min(pt.distance(east_garden),pt.distance(paved))<.28+.66*h:continue
        hedges.append([pt.x,pt.y,h,e_rng.randrange(2)])
# A low bed tight against the wall, only as far as the visible plants.
lo,hi,side,wall=east_layout['bed']
for i in range(26):
    x,z=library_point(lo+.29+(hi-lo-.58)*i/25,(side+wall)*.5+e_rng.uniform(-.045,.045))
    hedges.append([round(x,2),round(z,2),round(e_rng.uniform(.68,.94),2),e_rng.randrange(2)])
print('East garden',len(trees),len(hedges)-east_start,round(east_garden.area,2),'m²')
# Two clusters of tall, narrow trees between the library walk and the
# water. Replace only identified synthetic positions after the seeded pass
# so that updating an estimate here cannot rearrange the rest of campus.
grove=json.loads((ROOT/'data/library-grove.json').read_text())
edge_trees=json.loads((ROOT/'data/library-grove-edges.json').read_text())
old_grove={tuple(x) for x in edge_trees['replace']}
before=len(canopy)
canopy[:]=[tree for tree in canopy if tuple(tree[:2]) not in old_grove]
assert len(canopy)==before-len(old_grove)
neighbours=[Point(x,z) for x,z,h,k in canopy if -240<x<-155 and -31<z<80]
neighbours.extend(Point(a[:2]) for a in lights+benches if -240<a[0]<-155 and -31<a[1]<80)
spread={}
for row in grove['east']+grove['west']+edge_trees['broadleaf']:
    x,z,h,k=row[:4]
    plant=Point(x,z)
    assert min(plant.distance(geom) for geom in [paths,paved,shells,water,library_garden])>2.58,row
    assert min(plant.distance(other) for other in neighbours)>2.51,row
    if len(row)>4:spread[x,z]=row[4]
    neighbours.append(plant)
    canopy.append(row[:4])
print('Lakeside grove',len(old_grove),'removed,',len(spread),'custom widths,',len(edge_trees['broadleaf']),'broadleaf')

# The small plants live in local detail tiles, separately from the trees.
# Remove a whole shrub if its projected foliage reaches a stone tread.
terrace=json.loads((ROOT/'data/library-terrace.json').read_text())
front=terrace['front']
bottom=front+sum(terrace['runs'])
left,right=terrace['left'],terrace['right']
apron=Polygon([library_point(u,v) for u,v in
               [(left,front),(right,front),(right,bottom),(left,bottom)]])
def room_for_shrub(p):
    x,z,h,k=p
    return not (-240<x<-170 and -25<z<50) or Point(x,z).distance(apron)>.77*h+.08
clashing=[p for p in hedges if not room_for_shrub(p)]
assert len(clashing)==4,clashing
hedges[:]=[p for p in hedges if room_for_shrub(p)]
print('Library terrace shrubs removed',len(clashing))

# Surveyed against the model, not observed site furniture. Move a whole
# seat along its bench axis and toward the walk. Keep the seeded positions
# of other furniture, lamps and trees. Tests check both edges of the back.
relocations={
    (660.44,93.77):(3.62,.885), # Pair the seats along the same kerb.
    (-839.2,30.39):(2,0), # Leave the media centre entrance clear.
    (-117.87,201.9):(-12,0.64),
    (-443.81,-551.3):(0,0.64),
    (-663.67,-266.98):(0.75,0),
    (-927.38,-30.64):(0,0.75),
    (-824.07,450.35):(0.85,0.12),
    (-1046.76,-203.27):(0,0.4),
    (-1079.92,82.29):(0,0.4),
    (-974.6,196.53):(0,0.4),
    (233.74,-220.21):(-14.35,0), # Beyond the tree, clear of the law ramp's straight approach.
    (266.86,352.59):(-1.5,0),
    (527.71,-45.18):(-1.5,0),
    (457.77,-350.71):(0,0.64),
}
# The central paving and flag platform are clear in the SCU panorama.
# Use the bridge-facing ends of the two tree beds for these estimated
# seats. Align both backs with the short curbs, 0.94 m beyond the beds.
plaza_seats={(-608.70,308.31):-16.1,(-582.19,294.31):16.1}
for seat in benches:
    x,z,yaw=seat
    key=(x,z)
    if key in plaza_seats:
        u=plaza_seats.pop(key)
        c,s=math.cos(1.820265),math.sin(1.820265)
        seat[:]=[*xy((-658.10+u*c+67.65*s,314.68+67.65*c-u*s)),1.820]
        continue
    if key not in relocations:continue
    along,toward=relocations.pop(key)
    c,s=math.cos(yaw),math.sin(yaw)
    seat[:2]=xy((x+along*c+toward*s,z-along*s+toward*c))
assert not relocations,relocations
assert not plaza_seats,plaza_seats

# Match the planted recesses in the dining hall panorama. Run after the
# seeded street layout so no other planting or furniture shifts position.
dining=json.loads((ROOT/'data/youth-grove.json').read_text())
c,s=math.cos(1.820265),math.sin(1.820265)
for u,v,h,k in dining['trees']:
    x,z=round(-658.10+u*c+v*s,1),round(314.68+v*c-u*s,1)
    point=Point(x,z)
    assert min(point.distance(g) for g in (paths,water,shells))>2.5,(x,z)
    assert min(math.hypot(x-a[0],z-a[1]) for a in canopy+lights+benches)>4.5,(x,z)
    canopy.append([x,z,h,k])

from geo.east_court import planting as east_planting, garden_shade as east_garden_shade
spread.update(east_planting(canopy,benches,lights,campus,paths,shells))
from geo.lab_courts import planting as labs_planting, qizhi_trees, qizhi_shade, shuiming_shade
labs_planting(canopy,benches,lights,campus,paths,shells)
qizhi_trees(canopy,benches,lights,campus,paths,shells)
from geo.south_gate import trees as move_gate_trees
move_gate_trees(canopy,lights+benches,campus,paths,shells,water)
from geo.river import garden_sites, garden_shadows
from prepare import channel
river_garden=garden_sites(ROOT/'data/river-garden.json',canopy,geoms['w291753949'],channel,paths)
from geo.hill_garden import relocate as hill_trees, shadows as hill_shadows
hill_trees(canopy,hedges,lights,paths,campus)
from geo.canal_garden import planting as canal_planting, shadows as canal_shadows, pruning as canal_pruning
canal_planting(canopy,hedges,paths,campus,water,shells)
from geo.arch_garden import planting as arch_planting
spread.update(arch_planting(canopy,lights,benches,arch_slots,paths,shells,water,plaza))
from geo.entrance_apron import planting as entrance_planting
entrance_planting(canopy,benches,lights,campus,shells,water)
from geo.office_court import planting as office_planting
spread.update(office_planting(canopy,lights+benches,campus,shells,water,paths))
# SCU 35780 and 40421 look along both edges of the water. Adjust the
# heights of estimated plantings only after all seeded placements. Bake
# shadows from these same plants and keep the root order and collisions.
edges = json.loads((ROOT/'data/lake-edges.json').read_text())
stems = edges['meadow'] + edges['island']
adjust = {(x, z): (old, kind, h, form) for x, z, old, kind, h, form in stems}
assert len(adjust) == len(stems)
for tree in canopy:
    key = tuple(tree[:2])
    if key not in adjust:
        continue
    old, kind, h, form = adjust.pop(key)
    assert tree[2:] == [old, kind] and 1.8 <= h <= 16 and form in range(6), tree
    tree[2:] = h, form
assert not adjust, adjust
print('Lake edge height estimates', len(stems))

from geo.south_gate import frontage_trees
frontage_trees(canopy,lights+benches,campus,paths,shells,water,areas,
               json.loads((OUT/'context.json').read_bytes()))
from geo.wing_plaza import grove as wing_grove
wing_grove(canopy,hedges,lights+benches,wing_terrace,water,shells,paths,campus)
from geo.qiming_ginkgo import avenue, lamps as ginkgo_lamps
spread.update(avenue(canopy,lights+benches,paths,campus,water,shells))
from geo.west_lane import planting as west_lane_planting, spec as west_lane, point as lane_point
spread.update(west_lane_planting(canopy,hedges,benches,lights,areas,buildings))
from geo.east_eight import planting as eight_trees
spread.update(eight_trees(canopy,lights+benches,campus,shells,water,areas))
from geo.east_seven import planting as seven_trees
seven_trees(canopy,lights+benches,campus,shells,water,areas)
from geo.east_third_walk import planting as third_trees
third_trees(canopy,hedges,lights+benches,buildings,areas)
from geo.art_garden import planting as art_trees
art_trees(canopy,lights+benches,campus,shells,water,areas)
from geo.canal_mouth import planting as mouth_trees, shadows as mouth_shadows
mouth_trees(canopy,hedges,lights+benches,campus,shells,water,paths)
from geo.canal_wood import planting as thicken_wood
thicken_wood(canopy,hedges,lights+benches,planting_areas,campus,shells,water,paths,green)
from geo.canal_display import planting as display_trees, shadows as display_shadows
display_trees(canopy,hedges,lights+benches,lawn)
from geo.swim_row import planting as swim_trees
spread.update(swim_trees(canopy,hedges,lights+benches,campus,shells,water,paths,areas))
(OUT/'canopy.json').write_text(encode(canopy))
from geo.canal_lane import lamp_row
from prepare import ways
wood_lights=lamp_row(ways,areas,canopy,lights+benches+hedges)
# Hard obstructions use a single compact centimetre/milliradian table.
# The renderer and Ground import it together, without fetching a tile.
def placement(items):
    return [[round(x*100),round(z*100),round(yaw*1000)] for x,z,yaw in items]
(ROOT/'data/street-furniture.json').write_text(encode(dict(seats=placement(benches),lamps=placement(lights),wood=placement(wood_lights))))
cells=defaultdict(lambda:{'plants':[]})
for obj in hedges:
    cells[f'{math.floor(obj[0]/320)}_{math.floor(obj[1]/320)}']['plants'].append(obj)
(OUT/'tiles').mkdir(exist_ok=True)
for k,v in sorted(cells.items()):(OUT/f'tiles/{k}.json').write_text(encode(v))
for f in (OUT/'tiles').glob('*_*.json'):
    if f.stem not in cells and all(n.lstrip('-').isdigit() for n in f.stem.split('_')):f.unlink()
(OUT/'cells.json').write_text(encode(sorted(cells)))
print('canopy, shrubs, lamps, benches, tiles',len(canopy),len(hedges),len(lights)+len(wood_lights),len(benches),len(cells))

# Pack grayscale contact occlusion, projected sunlight and night light pools.
W,H=3072,2048
def pixels(seq,dx=0,dz=0):return [(round(x+W*.5+dx),round(z+H*.5+dz)) for x,z in seq]
def shade_tree(draw,x,z,rx,rz,c):
    x+=W/2;z+=H/2
    draw.ellipse((x-rx,z-rz,x+rx,z+rz),fill=c)
ao=Image.new('L',(W,H),255)
sun=Image.new('L',(W,H),255)
lam=Image.new('L',(W,H),0)
a,s,n=map(ImageDraw.Draw,(ao,sun,lam))
# Project the generated crown alpha, rather than an identical circular
# shadow for every tree. These are soft shadows, not an aerial photograph.
overhead=Image.open(OUT/'crowns.webp').getchannel('A')
tile=overhead.width//4
masks=[overhead.crop((tile*(k%4),tile*(k//4),tile*(k%4+1),tile*(k//4+1))) for k in range(6)]
shadow_cache={}
spread.update(canal_pruning())
for x,z,h,k in canopy:
    prune=spread.get((x,z),1.)
    radius=h*(.215 if k==2 else .41)*prune
    shade_tree(a,x,z,radius*.84,radius*.84,146)
    w=max(3,round(h*(1.01 if k==2 else .29+.89*prune)))
    d=max(3,round(h*(.455*spread.get((x,z),1.) if k==2 else .95*prune)))
    key=(k,w,d)
    if key not in shadow_cache:
        alpha=masks[k].resize((w,d),Image.Resampling.LANCZOS)
        shadow_cache[key]=alpha.point(lambda i:255-min(211,i*1.15))
    sx=round(W/2+x-.73*h-w*.5)
    sz=round(H/2+z-.149*h-d*.5)
    if not (0<=sx<=W-w and 0<=sz<=H-d):continue
    sun.paste(ImageChops.darker(sun.crop((sx,sz,sx+w,sz+d)),shadow_cache[key]),(sx,sz))
    s.line(pixels([(x,z),(x-.48*h,z-.098*h)]),fill=96,width=1)
def wall_shade(ring,h):
    for j,p in enumerate(ring):
        edge=[p,ring[j-1]]
        s.polygon(pixels(edge)+pixels(edge[::-1],-1.03*h,-.21*h),fill=50)


def water_frame(start,end):
    origin=np.asarray(start)
    direction=np.asarray(end)-origin
    width=np.linalg.norm(direction)
    along=direction/width
    perp=np.array([-along[1],along[0]])
    def point(x,z):return (origin+along*x+perp*z).tolist()
    return width,point


def gable_shade(point,part,depth):
    a,b,top,dx=part['left'],part['right'],part['ridge'],depth['setback']
    for z in (part['over'],-depth['back']):
        h=part['height']
        s.polygon(pixels([point(a,z),point(b,z)],-1.03*h,-.21*h)+
                  pixels([point(b-dx,-depth['ridgeDepth']),point(a+dx,-depth['ridgeDepth'])],
                         -1.03*top,-.21*top),fill=50)


def law_shade(r):
    # Eaves, roof and stair tower do not share the height of the porch.
    width,point=water_frame(r[6],r[7])
    wall_shade(r,law['low']['height'])
    wall_shade([*r[:7],point(9.48,0),point(9.48,-17.2),point(17.5,-17.2),*r[9:]],law['entrance'])
    tower=law['tower']
    for x,d,h in [(law['high']['left']+law['setback'],21.82,law['high']['height']),
                  (tower['left'],tower['depth'],tower['height'])]:
        wall_shade([point(x,0),point(width,0),point(width,-d),point(x,-d)],h)
    for k in ('low','high'):gable_shade(point,law[k],law)


def wen_shade(r,part):
    width,point=water_frame(r[1],r[2])
    h=part['height']
    if 'glass' in part:
        g=part['glass']
        x=g['left']
        wall_shade(r,g['height'])
        wall_shade([r[0],point(0,part['front']),point(x,part['front']),point(x,-18.13)],h)
        wall_shade([point(u,z) for u,z in ((x,g['lip']),(g['right'],g['lip']),
                    (g['right'],-5.),(x,-5.))],g['height'])
        gable_shade(point,part,part)
        return
    tower=part['tower']
    wall_shade(r,h-4)
    wall_shade([point(0,-24.6),r[1],r[2],r[3],r[4]],h)
    wall_shade([point(x,z) for x,z in [(0,0),(tower['width'],0),
               (tower['width'],-tower['depth']),(0,-tower['depth'])]],tower['height'])
    gable_shade(point,part,part)


for b in buildings:
    if b['kind']=='arena':
        arena_shadow(arena_roof,a,s,pixels)
        continue
    for ring in b['plan']:
        a.line(pixels(ring+[ring[0]]),fill=51,width=5,joint='curve')
        if b['id']==law['id']:law_shade(ring)
        elif b['id']==wen['tall']['id']:wen_shade(ring,wen['tall'])
        elif b['id']==wen['short']['id']:wen_shade(ring,wen['short'])
        else:wall_shade(ring,b['height'])
for x,z,h,_ in hedges:shade_tree(a,x,z,h,h,120)
east_garden_shade(a,pixels)
from geo.east_court import four as east_frame,study as east_court
fixtures=east_court['fixtures']
east_poles={east_frame(u,v) for u,v,_ in fixtures['lamps']}
assert len(east_poles)==3
for x,z,yaw in lights+wood_lights:
    if (x,z) in east_poles:
        reach=fixtures['bulb'][0]
        x,z=x+reach*math.cos(yaw),z-reach*math.sin(yaw)
    shade_tree(n,x,z,6,6,255)
strip=Image.new('L',(W,H),0)
spots=ImageDraw.Draw(strip)
for x,z in ginkgo_lamps():
    shade_tree(spots,x,z,1.47,1.47,156)
qizhi_shade(a,s,n,spots,pixels,shade_tree)
shuiming_shade(a,s,pixels,shade_tree)
garden_shadows(river_garden,s,a,n,spots,shade_tree)
hill_shadows(a,s,n,spots,pixels,shade_tree)
canal_shadows(a,s,n,spots,pixels,shade_tree)
mouth_shadows(a,s,pixels)
display_shadows(a,s,pixels)

# The four triangular frames light both shoulders. Extend the pools a
# little inwards, following the tilt of the upper row on each bracket.
from geo.decks import white
white_start,white_end = np.array(white['start']),np.array(white['end'])
white_axis = (white_end-white_start)/math.dist(white_start,white_end)
for u,v,_,height in white['lamps']:
    x,z = white_start+white_axis*u+np.array([-white_axis[1],white_axis[0]])*(v-math.copysign(.791*.86,v))
    shade_tree(n,x,z,height*.59,height*.59,146)
    shade_tree(spots,x,z,height*.24,height*.24,112)

# Follow the two clipped rows, their rounded front shrubs and one lamp.
# Use darker compositing where leaves overlap the shadows of larger trees.
local_sun=Image.new('L',(W,H),255)
bed_sun=ImageDraw.Draw(local_sun)
for x,z,r,h in edge_trees['shrubs']:
    shade_tree(a,x,z,r*1.22,r*1.22,54)
    shade_tree(bed_sun,x-h*.71,z-h*.145,r+.41*h,r,38)
for bed in edge_trees['beds']:
    x,w=bed['x'],bed['width']*.5
    near,far=bed['from'],bed['to']
    h=bed['top']-.53
    a.line(pixels([(x,near),(x,far)]),fill=57,width=3)
    silhouette=[(x-w-1.03*h,near-.21*h),(x+w-1.03*h,near-.21*h),
                (x+w,near),(x+w,far),(x-w,far),(x-w-1.03*h,far-.21*h)]
    bed_sun.polygon(pixels(silhouette),fill=47)
x,z=edge_trees['lamp']
shade_tree(n,x,z,6,6,255)
shade_tree(a,x,z,.56,.56,64)
bed_sun.line(pixels([(x,z),(x-5.2,z-1.06)]),fill=136)
# Five West 6–7 luminaires. The narrow pool beneath each bulb is
# composited with a broader lobe, and a separate daylight shadow.
for u,d,top,globe in west_lane['lights']:
    x,z=lane_point(u,d)
    radius=top*(.9 if globe else 1.12)
    shade_tree(n,x,z,radius,radius,163 if globe else 211)
    shade_tree(spots,x,z,radius*.55,radius*.55,186 if globe else 229)
    shade_tree(a,x,z,.39,.39,85)
    bed_sun.line(pixels([(x,z),(x-1.03*top,z-.21*top)]),fill=162,width=1)
sun=ImageChops.darker(sun,local_sun)
s=ImageDraw.Draw(sun)
del bed_sun,local_sun
for x,z in garden_row('lamps'):
    shade_tree(n,x,z,3.51,3.51,246)
    shade_tree(a,x,z,.53,.53,99)
for u,v,h in east_layout['lamps']:
    x,z=library_point(u,v)
    shade_tree(n,x,z,5.1,5.1,255)
    shade_tree(a,x,z,.55,.55,94)
    s.line(pixels([(x,z),(x-1.03*h,z-.21*h)]),fill=146,width=1)
porch=east_layout['porch']
edge=[library_point(u,porch['edge']) for u in (porch['inner'],porch['outer'],east_layout['slope']['end'])]
a.line(pixels(edge[:2]),fill=67,width=3)
a.line(pixels(edge[1:]),fill=80,width=1)
# Match the actual fixture spacing and height in src/model/axial.ts.
for i in range(29):
    for side in [-12.25,12.25]:
        shade_tree(n,*bridgePoint(-.24-13.4*i,side),5.1,5.1,218)
for i,v in enumerate(forecourt['stations']):
    turn=-1 if i<4 else 1
    u=forecourt['u']
    x,z=bridgePoint(u+forecourt['lampU'],v-turn*forecourt['lampV'])
    shade_tree(n,x,z,5.9,5.9,216)
    s.line(pixels([(x,z),(x-5.05,z-1.03)]),fill=138,width=1)
    r=forecourt['width']/2
    foot=forecourt['centralLimit']-v if i==4 else -r
    gap=forecourt['gap']/math.sqrt(2)
    for pts in [[(-r,r),(-r,-r+gap),(r-gap,r)],[(r,foot),(r,r-gap),(foot+gap,foot)]]:
        footprint=[bridgePoint(u+dx,v+turn*dz) for dx,dz in pts]
        a.polygon(pixels(footprint),fill=77)
        s.polygon(pixels(footprint,-.95,-.2),fill=73)
for b in buildings:
    for ring in b['plan']:n.line(pixels(ring+[ring[0]]),fill=100,width=4,joint='curve')
# Ground beyond the reddish inlays receives light from the same four
# freestanding lamps and five canopies as the detailed plaza materials.
def youth_point(u,v):
    c,s=math.cos(1.820265),math.sin(1.820265)
    return (-658.10+u*c+v*s,314.68+v*c-u*s)
for side in (-1,1):
    for along in (39.24,59):
        x,z=youth_point(side*17.45,along)
        shade_tree(n,x,z,4.25,4.25,229)
        shade_tree(a,x,z,.49,.49,89)
        s.line(pixels([(x,z),(x-4.76,z-.97)]),fill=128)
    for j in range(4):
        x,z=youth_point(side*(10.84+j*.34),35.3+j*9.88)
        shade_tree(a,x,z,.97,2.55,101)
        shade_tree(s,x-.63,z-.12,.96,2.69,108)
for door in range(-2,3):
    yaw=door*12*math.acos(8.73/25.7)/37
    x,z=youth_point(27.48*math.sin(yaw),27.48*math.cos(yaw))
    shade_tree(n,x,z,3.34,3.34,201)
x,z=youth_point(.68,69.15)
shade_tree(a,x,z,1.78,2.15,86)
shade_tree(s,x-.54,z-.12,1.91,2.21,102)
s.line(pixels([(x,z),(x-15.41,z-3.14)]),fill=169,width=1)
# Cast the two long deck ribbons on the river and shoreline.
for v in [-8.5,8.5]:
    s.polygon(pixels(list(bridgeRect(-379,0,v-5.3,v+5.3).exterior.coords),-1.5,-1.2),fill=90)
# On land red stores contact occlusion. On water use that same component
# for an estimate of openness: dark near a bank or in a narrow inlet, bright
# in the middle of open water. Blur a coverage mask at two scales so both
# the wet edge and shelter from distant banks contribute. Cut out islands.
wet=Image.new('L',(W,H),0)
banks=ImageDraw.Draw(wet)
for poly in sh.get_parts(visible_water.buffer(.06).buffer(-.06)):
    banks.polygon(pixels(poly.exterior.coords),fill=255)
    for ring in poly.interiors:banks.polygon(pixels(ring.coords),fill=0)
fetch=Image.blend(wet.filter(ImageFilter.GaussianBlur(1.65)),wet.filter(ImageFilter.GaussianBlur(9.4)),.69)
fetch=fetch.point(lambda x:max(40,min(255,(x-120)*1.89)))
ao=Image.composite(fetch,ao.filter(ImageFilter.GaussianBlur(1.91)),wet)
def openness(x,z):
    p=pixels([(x,z)])[0]
    assert wet.getpixel(p)==255
    return ao.getpixel(p)
assert all(wet.getpixel(p)==0 for p in pixels([(-367,130),(-271,185),(-136,65)]))
for row in [[(-355,130),(-351,130),(-336,130)],[(-229,185),(-225,185),(-210,185)],
            [(-174,149),(-174,155),(-174,175)]]:
    edge,mid,lake=[openness(*pt) for pt in row]
    assert edge<mid<lake and lake>232,(row,edge,mid,lake)
    print('Bank / inlet / open water',edge,mid,lake)
# Use actual model fixtures, in centimetres. A narrower lobe avoids
# smearing the covered walks across the pedestrian street and the walls.
market_light=json.loads((ROOT/'data/market-lights.json').read_text())
assert (len(market_light['lamps']),len(market_light['arcade']))==(9,54)
# Closed lobby doors in East and West Garden. Centres are exported by
# tests/eastTowers.ts from the same two lamp offsets used in each mesh.
foyer_lights=json.loads((ROOT/'data/residence-lights.json').read_text())
assert len(foyer_lights)==20
for x,z in foyer_lights:
    shade_tree(spots,x*.01,z*.01,2.83,2.83,205)
# Three lights just below the law entrance awning. Keep the same
# origin as the door mesh. The shallow pool reaches the bottom step.
porch=law['porch']
dx,dz=porch['along']
for u in porch['lamps']:
    x=porch['origin'][0]+u*dx-porch['depth']*dz
    z=porch['origin'][1]+u*dz+porch['depth']*dx
    shade_tree(spots,x,z,4.31,4.31,187)
for x,z in market_light['arcade']:
    shade_tree(spots,x*.01,z*.01,2.04,2.04,178)
for x,z in market_light['lamps']:
    shade_tree(spots,x*.01,z*.01,3.47,3.47,211)
    shade_tree(n,x*.01,z*.01,4.36,4.36,194)
lam=ImageChops.lighter(lam.filter(ImageFilter.GaussianBlur(5.0)),strip.filter(ImageFilter.GaussianBlur(1.93)))
texture=Image.merge('RGB',(ao,sun.filter(ImageFilter.GaussianBlur(.62)),lam))
texture.save(OUT/'ground.webp',quality=83,method=6)
