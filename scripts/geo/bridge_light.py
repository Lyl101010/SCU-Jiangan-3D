"""Check the sightline from the bridge via the tilted auditorium glazing.

X is east, Y up and Z south. Angles are geographic bearings, clockwise
from north. This is a geometric test of the model, not an assertion about
the actual shooting date, brightness, trees or uses of distant buildings.
"""

import json
from math import asin, atan2, cos, degrees, hypot, radians, sin
from pathlib import Path

root = Path(__file__).resolve().parents[2]
buildings = json.loads((root/'public/data/layout.json').read_text())['buildings']
trees = json.loads((root/'public/data/canopy.json').read_text())


def unit(p):
    return tuple(v / hypot(*p) for v in p)


def dot(p, q):
    return sum(a*b for a, b in zip(p, q))


# From qimingHall.ts, the pane is inset behind the rim. Check three
# positions instead of treating the surface like a single flat photograph.
axis = unit((-110.65, 79.89))
normal = unit((-axis[1], -1.02/(15.075-7.517), axis[0]))
eye = (-160.0609, 1.9245, 200.9604)  # bridgeRail, wide screen
latitude = radians(30.56)


def angles(ray):
    x, y, z = ray
    return degrees(atan2(x, -z)) % 360, degrees(asin(y))


def trace(u, y):
    v = 22.06 - .215 + (y-7.517)*1.02/(15.075-7.517)
    p = (-62.49 + axis[0]*u - axis[1]*v, y, 197.81 + axis[1]*u + axis[0]*v)
    to_eye = unit(tuple(a-b for a, b in zip(eye, p)))
    reflected = tuple(2*dot(normal, to_eye)*n-d for n, d in zip(normal, to_eye))
    a, h = angles(reflected)
    x, z = unit((reflected[0], reflected[2]))
    slope = reflected[1] / hypot(reflected[0], reflected[2])

    def local(px, pz):
        return (px-p[0])*x+(pz-p[2])*z, (pz-p[2])*x-(px-p[0])*z

    blocks = []
    for b in buildings:
        if b['kind'] == 'qiming':
            continue
        pts = [local(*q) for q in b['plan'][0]]
        for (s, m), (t, n) in zip(pts, pts[1:]+pts[:1]):
            if (m < 0) == (n < 0):
                continue
            d = s + (t-s)*m/(m-n)
            level = y + slope*d
            if d > 0 and 0 < level <= b['height']:
                blocks.append((round(d, 2), b['id'], round(level, 2), b['height']))
    # Rough crown only. Real profiles vary by species and individual.
    leaves = [(round(d, 2), height) for px, pz, height, _ in trees
              for d, offset in [local(px, pz)]
              if d > 0 and abs(offset) < height*.25 and .32*height <= y+slope*d <= height]
    print(f'u {u:.3f}, y {y:.3f}, bearing {a:.2f}, altitude {h:.2f}, '
          f'first building {min(blocks, default=None)}, first crown {min(leaves, default=None)}')


if __name__ == '__main__':
    print('normal bearing and elevation', *(round(v, 2) for v in angles(normal)))
    for u in (139., 149.205, 159.):
        trace(u, 11.296)
    for name, ray in [('early', (1., .204, .228)), ('day', (1.03, 1., .21)),
                      ('dusk', (-.862, .054, .504))]:
        x, y, z = unit(ray)
        dec = degrees(asin(y*sin(latitude)-z*cos(latitude)))
        a, h = angles((x, y, z))
        print(f'{name} bearing {a:.2f}, altitude {h:.2f}, normal dot sun '
              f'{dot(normal,(x,y,z)):.3f}, equivalent declination {dec:.2f}')
