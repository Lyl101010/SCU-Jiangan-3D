"""Local render-only road edit beside the park display. See docs/CANAL.md."""
import json
import math
import shapely as sh
from shapely.geometry import Polygon, LineString, Point
from shapely.ops import substring
from .canal_garden import root

spec = json.loads((root/'data/canal-lane.json').read_text())


def taper(line, station, end, large, small):
    p, q = line.interpolate(station), line.interpolate(end)
    yaw = math.atan2(q.y-p.y, q.x-p.x)
    c, s = math.cos(yaw), math.sin(yaw)

    def side(k, w):
        return k.x-w*s, k.y+w*c
    return Polygon([side(p,large), side(q,small), side(q,-small), side(p,-large)])


def soften(way):
    # Replace the two abrupt interior corners by tangent quadratics. Leave
    # both intersections, the southern connecting segment and source intact.
    points = way['path']
    assert len(points)==5

    def inset(a, b, distance):
        return [x+(u-x)*distance/math.dist(a,b) for x,u in zip(a,b)]

    samples = [points[0]]
    for i, blend in enumerate(spec['bend'], 1):
        p = points[i]
        left, right = [inset(p, points[j], blend) for j in (i-1,i+1)]
        for k in range(9):
            t = k/8
            samples.append([round(a*(1-t)**2+2*b*t*(1-t)+c*t*t, 2)
                            for a,b,c in zip(left,p,right)])
    samples.extend(points[3:])
    axis = LineString(samples)
    assert axis.is_simple and axis.hausdorff_distance(LineString(points))<.80
    return samples


def pave(areas, ways, paint, plan):
    way, = [w for w in ways if w['id']==spec['way']]
    markable = LineString(way['path']).buffer(4.25)
    way['path'] = soften(way)
    route = LineString(way['path'])
    assert abs(way['width']-8.8)<.01
    way['width'] = spec['width']
    # Cut inside the two mouth flares, well before the adjacent streets.
    a, b = spec['first'], route.length-spec['last']
    path = substring(route, a, b)
    window = path.buffer(7.15, quad_segs=3, cap_style='flat')
    half = way['width']/2
    def road(width):
        hard = path.buffer(width, join_style='mitre', cap_style='flat')
        return hard.union(taper(route, a, a+spec['ease'], width+spec['flare'], width)).union(
            taper(route, b, b-5.7, width+spec['flare'], width))
    tar = road(half)
    edging = road(half+spec['border'])
    cut = window.difference(tar)
    # Replace only intersecting parts. Do not run a difference on the
    # whole campus before smoothing the curbs or simplify unrelated streets.
    new, removed = [], 0
    for area in areas:
        if area['layer'] not in ('road','curb'):
            new.append(area)
            continue
        p = Polygon(area['plan'][0], area['plan'][1:])
        clip = cut if area['layer']=='road' else window
        if p.disjoint(clip):
            new.append(area)
            continue
        rest = sh.difference(p, clip)
        if area['layer']=='road':
            removed += p.area-rest.area
        for part in sh.get_parts(rest):
            if part.area>.15:
                new.append(dict(area, plan=plan(part)))
    strip = sh.intersection(sh.difference(edging, tar.buffer(.032, join_style='mitre'), grid_size=.01),
                            window, grid_size=.01)
    strip = strip.simplify(.012)
    for p in sh.get_parts(strip):
        if p.area>.15:
            new.append(dict(id='canal-edging', layer='curb', plan=plan(p)))
    areas[:] = new
    before = len(paint)
    def margin(row):
        x, z, u, v, style = row
        return style==0 and markable.covers(LineString([(x,z), (u,v)]))
    paint[:] = [p for p in paint if not margin(p)]
    print('Wood lane, road reduction m², strokes removed', round(removed, 2), before-len(paint))
    assert 235<removed<300 and before-len(paint)==6


def lamp_row(ways, areas, canopy, fixtures):
    way, = [w for w in ways if w['id']==spec['way']]
    line = LineString(way['path'])
    solid = sh.union_all([Polygon(r['plan'][0], r['plan'][1:]) for r in areas
                          if r['layer'] in ('road', 'curb', 'plaza', 'path')])
    lamps = []
    for s in spec['stations']:
        p = line.interpolate(s)
        q = line.interpolate(s+.1)
        dx, dz = q.x-p.x, q.y-p.y
        width = way['width']/2+spec['border']+spec['verge']
        width += spec['flare']*max(0., 1-(s-spec['first'])/spec['ease'])
        side = width/math.hypot(dx,dz)
        x, z = round(p.x+dz*side, 2), round(p.y-dx*side, 2)
        assert solid.distance(Point(x,z))>.28
        assert min(math.hypot(u-x,v-z) for u,v,*_ in canopy)>3.5
        assert min(math.hypot(u-x,v-z) for u,v,*_ in fixtures)>1.85
        lamps.append([x,z,round(math.atan2(-dx,-dz),3)])
    return lamps
