"""Tree and ground changes for the covered panels by the roundabout."""
import json
import math

from shapely.geometry import Point, LineString

from .canal_garden import point, root


spec = json.loads((root/'data/canal-display.json').read_text())
length = spec['span']
a = spec['angle']
u, v = spec['anchor']
s, c = math.sin(a), math.cos(a)


def world(x, z):
    return point(u-s*x-c*z, v+c*x-s*z)


def planting(trees, shrubs, furniture, grass):
    # Two former avenue stems compete with the posts and the ends of
    # the eaves. Keep the open strip through the middle of this lawn.
    moves = {(28.5, 145.6): (12.6, 137.5, 5.3),
             (31.4, 150.7): (23.5, 159.2, 7.9),
             (11.8, 151.7): (9.7, 153.8, 8.2)}
    revised = set()
    for i, (x, z, h, kind) in enumerate(trees):
        if (x, z) in moves:
            trees[i] = [*moves[x, z], kind]
            revised.add(i)
    assert len(revised)==len(moves)
    line = LineString([world(0, 0), world(length, 0)])
    assert min(line.distance(Point(p[:2])) for p in trees+shrubs+furniture)>4
    for i in revised:
        p = trees[i][:2]
        assert grass.contains(Point(p))
        assert min(math.dist(p, other[:2]) for other in shrubs+furniture)>2.3
        assert min(math.dist(p, other[:2]) for j, other in enumerate(trees) if i!=j)>5.4
    print('Display row, adjusted trees', len(revised))


def shadows(ao, sun, pixels):
    # The sloping cap projects farther than the case, leaving an open
    # strip of light below the panels. Follow the same sun as the walls.
    rim = spec['overhang']
    half = spec['depth']*.5
    peak, drop = spec['peak'], spec['fall']
    def projected(x, y, z):
        e, n = world(x, z)
        return e-1.03*y, n-.21*y
    def band(a, b):
        return [projected(x, h, d) for x, (h, d) in
                ((-rim, a), (length+rim, a), (length+rim, b), (-rim, b))]
    back = (peak-.075*drop, -half)
    ridge = (peak, 0)
    front = (peak-drop, half)
    for a, b in ((back, ridge), (ridge, front),
                 ((spec['upper'], 0), (spec['lower'], 0))):
        sun.polygon(pixels(band(a, b)), fill=73)
    for i in range(4):
        x=i*length/3
        sun.line(pixels([world(x,0),projected(x,peak,0)]),fill=80,width=1)
    ao.line(pixels([world(0,0), world(length,0)]),fill=98,width=1)
