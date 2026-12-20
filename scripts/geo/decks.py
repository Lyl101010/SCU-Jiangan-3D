"""Separate the exposed deck top from the projected driving surface.
Uses the actual exported road and crossing masks in local metres. Does
not split the volume, change a crossing or infer additional traffic.
"""
from shapely import Polygon, get_parts, union_all


def area_poly(a):
    return Polygon(a['plan'][0],a['plan'][1:])


def deck_finish(areas):
    drives = union_all([area_poly(a) for a in areas if a['id']=='drive'])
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
        count += 1
        road_area += sum(p.area for p in pieces[:len(lanes)])
    print('Road surface over',count,'crossing polygons:',round(road_area,2),'m²')
