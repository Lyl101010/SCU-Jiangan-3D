"""Placement and lighting for the foreground at the foot of Bugaoshan."""
from pathlib import Path
import json
import math

from shapely.geometry import Point, Polygon


spec = json.loads((Path(__file__).resolve().parents[2]/'data/hill-garden.json').read_text())
x0,z0 = spec['origin']
dx,dz = spec['edge']
c,s = dx/math.hypot(dx,dz),-dz/math.hypot(dx,dz)


def point(u,v):
    return (round(x0+c*u+s*v,2),round(z0-s*u+c*v,2))


def local(p):
    x,z = p[0]-x0,p[1]-z0
    return c*x-s*z,s*x+c*z


def relocate(canopy,hedges,lights,paths,campus):
    masked = {tuple(p) for p in spec['replace']}
    size = len(canopy)
    canopy[:] = [p for p in canopy if tuple(p[:2]) not in masked]
    assert len(masked) == size-len(canopy) == len(spec['trees'])
    for u,v,h,k in spec['trees']:
        centre = point(u,v)
        p = Point(centre)
        assert campus.covers(p) and p.distance(paths)>.54,(u,v)
        assert min(math.dist(centre,t[:2]) for t in canopy)>4,(u,v)
        canopy.append([*centre,h,k])
    for old,(u,v) in zip(spec['move'],spec['lamps'],strict=True):
        [lamp] = [p for p in lights if math.dist(old,p[:2])<.01]
        centre = point(u,v)
        assert Point(centre).distance(paths)>.54
        assert min(math.dist(centre,t[:2]) for t in canopy)>2.5
        lamp[:] = [*centre,math.atan2(-c,s)+(math.pi if v>0 else 0)]
    # The previous procedural shrubs in front of the stone included one
    # in the pavement. Keep unrelated positions and the same random seed.
    def in_bed(p):
        u,v = local(p)
        return 14<u<21 and -15<v< -8
    before = len(hedges)
    hedges[:] = [p for p in hedges if not in_bed(p)]
    removed=before-len(hedges)
    assert removed==6
    for u,v,h,k in spec['understory']:
        centre = point(u,v)
        assert campus.covers(Point(centre)) and Point(centre).distance(paths)>h*.45
        hedges.append([*centre,h,k])
    for key in ('stem','slab','palms','cycads'):
        for uv in ([spec[key]] if key in ('stem','slab') else spec[key]):
            p = Point(point(*uv[:2]))
            assert campus.covers(p) and p.distance(paths)>1.74,(key,uv)
    u0,u1,v0,v1,_ = spec['slope']
    outline = Polygon([point(u0,-v0),point(u1,-v0),point(u1,-v1+.86*(u1-30)),
                       point(30,-v1),point(u0,-v1)])
    assert outline.distance(paths)>.05
    print('Hill entrance',len(masked),'trees,',removed,'shrubs removed,',
          len(spec['understory']),'new shrubs,',len(spec['lamps']),'lamps moved, slope clearance',round(outline.distance(paths),2))


def shadows(ao,sun,lamps,spots,pixels,ell):
    # Each local palm has a tilted canopy with a projected scalloped edge.
    for index,(u,v,h,r) in enumerate(spec['palms']+spec['cycads']):
        x,z = point(u,v)
        ell(ao,x,z,r*.78,r*.71,134)
        sun.line(pixels([(x,z),(x-.84*h,z-.18*h)]),fill=111,width=1)
        crown = []
        for j in range(28):
            a = index*1.373+j*math.pi/14
            w = r*(.84+.26*math.cos(3.31*j))
            crown.append((x-.94*h+w*math.cos(a),z-.193*h+w*.75*math.sin(a)))
        sun.polygon(pixels(crown),fill=105)
    for key,h,r in [('stem',spec['stem'][3],.92),('slab',.89,1.06),('pole',3.7,.23)]:
        x,z = point(*spec[key][:2])
        ell(ao,x,z,r*1.35,r,94)
        sun.line(pixels([(x,z),(x-h,z-h*.205)]),fill=67,width=1 if r<.5 else 2)
    x,z = point(*spec['low'])
    ell(lamps,x,z,2.94,2.94,138)
    ell(spots,x,z,1.48,1.48,128)
