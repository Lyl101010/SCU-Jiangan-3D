"""Clip illustrative lane paint to the drivable part of the campus in metres.
Intersections and crossings are inferred, not official traffic guidance.
"""
from __future__ import annotations
import math
from collections import defaultdict
from shapely.geometry import LineString,Point
from shapely.ops import unary_union
from geo.decks import white
from geo.south_gate import frontage
import shapely as sh

def strokes(ways,asphalt,deck,sport,buildings,water,campus,tags):
    # The civil geometry can be wider than a narrow bridge. Keep deck markings
    # separate from paint over asphalt. Both masks have a small safety inset.
    roads=asphalt.intersection(campus.buffer(18).union(frontage)).difference(unary_union([sport,buildings]))
    allowed=[roads.difference(deck.union(water)),roads.intersection(deck)]
    linework=[(a.buffer(-.105,quad_segs=2),a.buffer(-.276,quad_segs=2)) for a in allowed]
    for row in linework:
        for shape in row:sh.prepare(shape)
    links=defaultdict(list)
    active=[]
    for w in ways:
        # White Stone Bridge has its own photo-based paint and shoulders.
        if w['id']==white['way']: continue
        if w['side'] or w['width']<8.5 or w['id'] in ('w484339153','w604437738','w604437739'):continue
        source=tags.get(w['id'],{})
        # A single carriageway has white lane dividers. Keep an unknown
        # lane count unmarked rather than implying opposing traffic.
        lanes=None
        if source.get('oneway') in ('yes','1','-1'):
            n=source.get('lanes','')
            lanes=int(n) if n.isdigit() else 1
        for a,b in zip(w['path'],w['path'][1:]):
            dx,dz=b[0]-a[0],b[1]-a[1]
            d=math.hypot(dx,dz)
            if d<.1:continue
            links[tuple(a)].append((dx/d,dz/d))
            links[tuple(b)].append((-dx/d,-dz/d))
            active.append((a,b,d,dx/d,dz/d,w['width'],w['bridge'],lanes))
    junctions={k for k,v in links.items() if len(v)>=3}
    output=[]
    def add(a,b,kind,bridge):
        # Width categories: 0 white line, 1 dashed yellow, 2 zebra.
        mask=linework[int(bridge)][int(kind==2)]
        line=LineString([a,b])
        if mask.contains(line):segments=[line]
        else:segments=sh.get_parts(mask.intersection(line))
        for part in segments:
            if part.length<.42 or (kind==2 and part.length<3.25):continue
            x,z=part.coords[0];u,v=part.coords[-1]
            output.append([round(x,2),round(z,2),round(u,2),round(v,2),int(bridge)*3+kind])
    for a,b,d,c,s,width,bridge,lanes in active:
        if d<4:continue
        def pos(u,v):return (a[0]+u*c-v*s,a[1]+u*s+v*c)
        ends=[]
        for flip,point in enumerate((a,b)):
            cross=tuple(point) in junctions
            zebra=cross and not bridge and d>35 and campus.contains(Point(point))
            ends.append(13 if zebra else 6.8 if cross else .42)
            if zebra:
                for i in range(-round(width/2-.91),round(width/2-.91)+1):
                    lo=d-11.75 if flip else 8.25
                    add(pos(lo,i*.95),pos(lo+3.5,i*.95),2,bridge)
        lo,hi=ends[0],d-ends[1]
        if hi-lo<1.4:continue
        for side in (-1,1):
            v=(.5*width-.42)*side
            add(pos(lo,v),pos(hi,v),0,bridge)
        if lanes is None and width<10.5:continue
        # Divide the distance between the two edge lines evenly. Spacing
        # and phase are visual estimates. Reuse the same junction gaps.
        offsets=[0] if lanes is None else [(width-.84)*(j/lanes-.5) for j in range(1,lanes)]
        for v in offsets:
            for n in range(int((hi-lo+3)/7)):
                u=lo+1+n*7
                add(pos(u,v),pos(min(u+3,hi),v),int(lanes is None),bridge)
    return output
