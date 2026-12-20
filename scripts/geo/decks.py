"""Separate the exposed deck top from the projected driving surface.
Uses the actual exported road and crossing masks in local metres. Does
not split the volume, change a crossing or infer additional traffic.
"""
import json
from math import dist
from pathlib import Path
from shapely import Polygon, get_parts, union_all

white = json.loads((Path(__file__).resolve().parents[2]/'data/white-bridge.json').read_text())


def shoulders(ways, paint):
    """Paved shoulders within the existing deck. Meet the narrower
    approaches without widening the archived road or the footways."""
    way, = [w for w in ways if w['id']==white['way']]
    b,a = way['path']
    assert a==white['start'] and b==white['end'] and way['width']==12.4
    length = dist(a,b)
    c,s = (b[0]-a[0])/length,(b[1]-a[1])/length
    def project(u,v):
        return (a[0]+c*u-s*v, a[1]+s*u+c*v)
    def mark(u,v,t,w,kind):
        paint.append([*(round(x,2) for x in (*project(u,v),*project(t,w))),kind])
    t = white['taper']
    bands = []
    for i,sign in enumerate((-1,1)):
        v = white['kerb'][i]
        stripe = white['edgeLine'][i]
        bands.append([project(x,y) for x,y in [(.2,sign*6.07),(t,v),(length-t,v),(length-.2,sign*6.07)]])
        mark(.45,sign*5.78,t,stripe,3)
        mark(t,stripe,length-t,stripe,3)
        mark(length-t,stripe,length-.45,sign*5.78,3)
        mark(.45,sign*.115,length-.45,sign*.115,4)
    # Both ends have visible zebra stripes, immediately before the
    # stepped stone end posts. The exact count and width are estimates.
    # Keep them on the asphalt of the existing abutments (type 5).
    for j in range(-5,6):
        mark(-4.65,j*.95,-.89,j*.95,5)
        mark(length+.89,j*.95,length+4.65,j*.95,5)
    return Polygon(bands[0]+bands[1][::-1])


def area_poly(a):
    return Polygon(a['plan'][0],a['plan'][1:])


def deck_finish(areas, ways, paint):
    widening = shoulders(ways,paint)
    crossings = union_all([area_poly(a) for a in areas if a['id']=='roaddeck'])
    assert crossings.covers(widening)
    drives = union_all([area_poly(a) for a in areas if a['id']=='drive']+[widening])
    def plans(surface):
        # Keep cut points on the original centimetre edges. The extra
        # digits are only to avoid sub-centimetre cracks on diagonals.
        return [[[[round(x,6),round(z,6)] for x,z in ring.coords[:-1]]
                 for ring in (p.exterior,*p.interiors)]
                for p in get_parts(surface) if isinstance(p,Polygon) and not p.is_empty]

    road_area = 0.
    count = 0
    for item in areas:
        if item['id']!='roaddeck':
            continue
        deck = area_poly(item)
        lanes = plans(deck.intersection(drives))
        if not lanes:
            continue
        margins = plans(deck.difference(drives))
        pieces = [Polygon(plan[0],plan[1:]) for plan in lanes+margins]
        assert all(p.is_valid and p.area>0 for p in pieces)
        assert abs(deck.area-sum(p.area for p in pieces))<.0001
        assert union_all(pieces).symmetric_difference(deck).area<.0001
        item['deck'] = dict(road=lanes,stone=margins)
        if deck.covers(widening):
            item['deck']['way'] = white['way']
        count += 1
        road_area += sum(p.area for p in pieces[:len(lanes)])
    print('Road surface over',count,'crossing polygons:',round(road_area,2),'m²')
