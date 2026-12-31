"""Fill only the mapped wood south of the west canal. See docs/VEGETATION.md."""
import math
import random
from collections import defaultdict

import shapely as sh
from shapely.geometry import Point, Polygon


def planting(canopy, shrubs, fixtures, areas, campus, shells, water, paths, green):
    def polygon(a):
        return Polygon(a['plan'][0], a['plan'][1:])

    wood = polygon(next(a for a in areas if a['id'] == 'w953475816'))
    forbidden = [paths, shells, water]
    for a in areas:
        if a['layer'] in {'campus', 'grass', 'wood'}:
            continue
        shape = polygon(a)
        if shape.distance(wood) < 4:
            forbidden.append(shape)
    # Do not follow the forest polygon onto Qiming Road and its kerb.
    usable = wood.buffer(-2.65).intersection(campus).difference(
        sh.union_all(forbidden).buffer(2.25))
    sh.prepare(usable)
    # Keep existing planting, seats and light posts. Quantise candidate
    # stems before testing the same coordinates used in the scene.
    spacing = defaultdict(list)

    def mark(x, z, clearance, tree=False):
        spacing[math.floor(x/8), math.floor(z/8)].append((x, z, clearance, tree))

    for x, z, h, k in canopy:
        mark(x, z, min(6.3, max(4.8, h*.4)), True)
    for x, z, h, k in shrubs:
        mark(x, z, 1.15+h*.6)
    for x, z, *_ in fixtures:
        mark(x, z, 4.2)

    # Fixed local generator. Vary the closure and tree height slowly, with
    # gaps between groups. Do not consume the main landscape random stream.
    rng = random.Random(953475816)
    count = len(canopy)
    a, b, c, d = usable.bounds
    for _ in range(16500):
        x = round(rng.uniform(a, c), 1)
        z = round(rng.uniform(b, d), 1)
        if not sh.contains_xy(usable, x, z):
            continue
        ix, iz = math.floor(x/8), math.floor(z/8)
        wave = .46*math.sin(.088*x+.033*z)+.34*math.cos(.142*z-.094*x)
        signal = green(x, z)
        gap = 5.8+.65*wave+.62*(.85-signal)
        if any((x-u)**2+(z-v)**2 < (max(r, gap) if tree else r)**2
               for i in range(ix-1, ix+2) for j in range(iz-1, iz+2)
               for u, v, r, tree in spacing.get((i, j), ())):
            continue
        h = round(rng.uniform(10.8, 15.3)+1.3*wave+1.85*(signal-.8), 1)
        kind = rng.choice([0, 0, 0, 1, 1, 1, 3, 4, 5, 5])
        mark(x, z, gap, True)
        canopy.append([x, z, h, kind])
    assert all(usable.contains(Point(x, z)) for x, z, *_ in canopy[count:])
    print('Watercourse wood, added trees', len(canopy)-count)
