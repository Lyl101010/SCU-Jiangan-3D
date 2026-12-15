"""Additional surface strips inside the mapped library walk, in metres."""
from pathlib import Path
import json
import math
import shapely as sh
from shapely.geometry import LineString, Polygon

spec=json.loads((Path(__file__).resolve().parents[2]/'data/library-arc.json').read_text())
angle=math.atan2(60.63,62.72)
c,s=math.cos(angle),math.sin(angle)


def point(u,v):
    return -107.5+u*c+v*s,88.225+v*c-u*s


def path(key):
    return [point(*p) for p in spec[key]]


def rounded(coords):
    for _ in range(3):
        next_line=[coords[0]]
        for a,b in zip(coords,coords[1:]):
            for t in (.25,.75):
                next_line.append(tuple(x+(y-x)*t for x,y in zip(a,b)))
        coords=next_line+[coords[-1]]
    return LineString(coords).simplify(.034)


def arc_surfaces(lane,shells,water):
    # Keep the mapped outer centreline. Broad stone crosscuts
    # meet the existing curb; boundaries on the lawn are only estimates.
    inner=rounded(path('inner'))
    lights=path('lamps')
    lip=rounded([point(-50.24,-81.7),*lights,point(-51.63,-25.33)])
    edge=lip.offset_curve(.82)
    end=lane.coords[11:21]
    assert math.dist(end[0],point(-56.11,-21.32))<.03
    facing=Polygon(list(lip.coords)+list(end))
    assert facing.is_valid
    links=sh.union_all([Polygon(path('north')),Polygon(path('south'))])
    assert links.is_valid
    spokes=[LineString([point(*a) for a in pts]).buffer(.68,cap_style='flat') for pts in spec['spokes']]
    red=sh.union_all([inner.buffer(1.06,quad_segs=3),edge.buffer(.64,cap_style='flat'),*spokes])
    # Paving outside the two brick strips. Fade into the surrounding
    # paths instead of stacking another layer on top of the mapped lane.
    pale=sh.union_all([links,facing,inner.buffer(1.31,quad_segs=3)])
    footprint=pale.union(red)
    assert footprint.is_valid and footprint.distance(water)>3
    assert footprint.distance(shells)>1.55
    assert footprint.geom_type=='Polygon'
    return footprint,links,red


def finishes(surf,links,brick):
    # Snap all three boundary networks together just once. If the link
    # has a long oblique edge and a red joint stops in its middle, the
    # link must also receive that vertex, or the two faces can overlap.
    net=sh.union_all([surf.boundary,links.boundary,brick.boundary],grid_size=.01)
    fields={'library-link':[],'library-band':[],'library-trim':[]}
    for patch in sh.get_parts(sh.polygonize(sh.get_parts(net))):
        p=patch.representative_point()
        if surf.contains(p):
            k='library-link' if links.contains(p) else 'library-band' if brick.contains(p) else 'library-trim'
            fields[k].append(patch)
    pieces={k:sh.coverage_union_all(items) for k,items in fields.items()}
    joined=sh.union_all(list(pieces.values()))
    assert abs(sum(g.area for g in pieces.values())-joined.area)<1e-6
    assert joined.symmetric_difference(sh.set_precision(surf,0)).area<.15
    return pieces


east=json.loads((Path(__file__).resolve().parents[2]/'data/library-east-garden.json').read_text())


def east_surface(curb,plaza,water,roads,walks,shells):
    # The dark transverse strip in 37484 is part of the paving. Its
    # function is uncertain. Don't infer a barrier or an underground
    # route from its shape. Join the plaza and existing road sidewalk.
    lane=Polygon([point(*p) for p in east['paving']])
    assert lane.is_valid and lane.distance(water)>5 and lane.distance(shells)>2
    assert lane.intersection(plaza).area>2 and lane.intersection(curb).area>2
    cut=sh.union_all([curb,plaza,roads,walks]).intersection(lane.envelope.buffer(2))
    apron=sh.set_precision(lane.difference(cut.buffer(.016,quad_segs=1)),.01)
    assert apron.geom_type=='Polygon' and apron.is_valid
    assert sh.set_precision(apron,0).disjoint(cut)
    return apron
