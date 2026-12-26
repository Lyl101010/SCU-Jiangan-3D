"""Compare East Garden project-photo hypotheses without redistributing the photos.

Only the primary wall is fitted (fit_east_towers.py). Left return, roof edge
and the neighbouring green screen are held out. See docs/FOOTPRINT_EVIDENCE.md.
"""
import argparse
from collections import Counter
from itertools import product
import json
from math import atan2, degrees, radians

import numpy as np
import shapely as sh

from fit_east_towers import ROOT, TALL, WIDE, orientation, records, solve

# East 4–8 and their only uninterrupted outer wall longer than 45 m.
WALLS = [('w923118807', 3), ('w923118700', 3), ('w956998276', 7),
         ('w956998275', 1), ('w956998274', 0)]
# Manual readings in the 586 x 734 image, pixels from upper left.
LEFT = [(28, 265), (25, 285), (23, 295), (21, 305), (18, 315), (14, 335), (11, 345)]
RIGHT = [(504, 265), (507, 285), (511, 315), (514, 335), (517, 345), (520, 375), (527, 425)]
RAIL = [(250, 20), (285, 48), (320, 77), (365, 106), (450, 185), (475, 206)]
GREEN = [(538, 335), (542, 360), (543, 375), (549, 400), (552, 430), (557, 460),
         (563, 490), (568, 520), (573, 550), (576, 580), (578, 591)]
PROBE = (565, 330)


def ring(key):
    return np.array(records[key]['plan'][0])


def frame(key, side, mirror=False):
    a, b = ring(key)[side:side + 2]
    length = np.linalg.norm(b - a)
    u = (b - a) / length
    n = np.array([-u[1], u[0]])
    return (b if mirror else a), length, np.column_stack((-u if mirror else u, n))


def transfer(base, wall, mirror=False):
    """Carry the original relative camera onto a candidate, scaling by facade length."""
    origin, width, axes = frame(*WALLS[2])
    corner, length, basis = frame(*wall, mirror)
    transform = basis @ axes.T
    scale = length / width
    cam = base.copy()
    cam[[0, 2]] = corner + scale * transform @ (base[[0, 2]] - origin)
    cam[1] *= scale
    forward = transform @ orientation(base)[[0, 2], 2]
    cam[4] = atan2(forward[0], -forward[1])
    return cam, scale


def pixel(camera, point, height):
    x, z = point
    p = (np.array([x, height, z]) - camera[:3]) @ orientation(camera)
    return TALL * 0.5 + camera[3] * p[:2] / p[2]


def vertical(camera, point, marks):
    a = pixel(camera, point, 0)
    b = pixel(camera, point, 50)
    return np.array([a[0] + (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) - x for x, y in marks])


def edge_check(cam, scale, key, side):
    points = ring(key)
    a, length, axes = frame(key, side)
    left = vertical(cam, points[side - 1], LEFT)
    right = vertical(cam, points[side + 1], RIGHT)
    print(key, 'wall m / normal X,Z', round(length, 2), axes[:, 1].round(3),
          'eye X,Y,Z / bearing', cam[:3].round(2), round(degrees(cam[4]) % 360, 1),
          'left/right dx px', np.round([np.median(left), np.median(right)], 1))
    # A raised frame can stand forward of the footprint. Try fixed depths,
    # without using the green screen or these samples to adjust the camera.
    for depth in (0, 1, 2):
        offset = depth * axes[:, 1]
        h = scale * (cam[7] + cam[8])
        p, q = (pixel(cam, pt + offset, h) for pt in (a, points[side + 1]))
        slope = (q[1] - p[1]) / (q[0] - p[0])
        error = [p[1] + slope * (x - p[0]) - y for x, y in RAIL]
        print('  frame depth m / slope / median dy px', depth, round(slope, 3), round(np.median(error), 1))


def ray(cam, x, y, mirror=False, size=TALL):
    sx = (x - size[0] / 2) * (-1 if mirror else 1)
    vector = orientation(cam) @ np.array([sx, y - size[1] / 2, cam[3]])
    return vector / np.linalg.norm(vector[[0, 2]])


def site():
    blocks = [(k, b['height'], sh.Polygon(b['plan'][0], b['plan'][1:])) for k, b in records.items()]
    context = json.loads((ROOT / 'public/data/context.json').read_bytes())
    blocks += [(f'outside-{i}', h, sh.Polygon(points)) for i, (h, points) in enumerate(context['buildings'])]
    return blocks, sh.STRtree([g for _, _, g in blocks])


def trace(scene, cam, x, y, mirror, max_height=None):
    """First entry of each prism along a rising ray, including short buildings below it."""
    blocks, tree = scene
    direction = ray(cam, x, y, mirror)
    origin = cam[[0, 2]]
    if direction[1] <= 0:
        raise ValueError('The screen probe must lie above the horizon')
    distance_limit = 6000 if max_height is None else (max_height - cam[1]) / direction[1] + 1
    line = sh.LineString([origin, origin + direction[[0, 2]] * distance_limit])
    hits = []
    for i in tree.query(line, predicate='intersects'):
        key, height, g = blocks[i]
        distance = sh.Point(origin).distance(line.intersection(g))
        hits.append((distance, key, cam[1] + direction[1] * distance, height))
    return sorted(hits)


def poses(camera):
    for yaw, pitch, zoom in product((-1, 0, 1), repeat=3):
        cam = camera.copy()
        cam[4:6] += [radians(yaw * .5), radians(pitch * .5)]
        cam[3] *= 1 + zoom * .02
        yield cam


def alternatives(scene, camera, key, mirror):
    blocks, tree = scene
    start = sh.Point(camera[[0, 2]])
    occupied = [blocks[i][0] for i in tree.query(start, predicate='within') if blocks[i][1] > camera[1]]
    if occupied:
        print('  incompatible with the model, camera inside', occupied)
        return
    nearby = [row for row in trace(scene, camera, *PROBE, mirror) if row[1] != key]
    if nearby:
        d, k, h, roof = nearby[0]
        print('  closest other plan / distance, ray height, model height', k, np.round([d, h, roof], 1))
    # A deterministic sensitivity grid. These are correlated scenarios, not probabilities.
    max_height = max(h for _, h, _ in blocks) + 3
    exact = Counter()
    margin = Counter()
    for cam in poses(camera):
        for dx, dy in product((-5, 0, 5), repeat=2):
            hits = trace(scene, cam, PROBE[0] + dx, PROBE[1] + dy, mirror, max_height)
            for delta, counts in [(0, exact), (3, margin)]:
                counts[next((k for _, k, h, roof in hits if h <= roof + delta), 'none')] += 1
    print('  243 rays at model height / plus 3m', dict(exact), dict(margin))


def green_check(camera):
    # The inner end of East 7's projecting wing, visible from the west.
    corner = ring(WALLS[3][0])[6]
    offset = corner - camera[[0, 2]]
    for label, marks in [('screen', GREEN), ('upper edge', [(550, 310), (540, 330)])]:
        distances, heights = [], []
        for x, y in marks:
            unit = ray(camera, x, y)
            distances.append(offset @ np.array([-unit[2], unit[0]]))
            heights.append(camera[1] + (offset @ unit[[0, 2]]) * unit[1])
        print(label, 'cross-track offset / corresponding height ranges (m)',
              np.round([min(distances), max(distances), min(heights), max(heights)], 2))
    service = 'e-east-services'
    print('services minimum x (px)', round(min(pixel(camera, p, h)[0]
          for p in ring(service) for h in (0, records[service]['height'])), 1))


def silhouette(camera, key, height):
    """2019 photo. Whole opaque extrusions, no trees or balcony projections."""
    points = np.array([[x, h, z] for h in (0, height) for x, z in ring(key)])
    local = (points - camera[:3]) @ orientation(camera)
    if local[:, 2].min() <= 0:
        raise ValueError('prism crosses the focal plane')
    screen = WIDE / 2 + camera[3] * local[:, :2] / local[:, 2, None]
    n = len(points) // 2
    faces = [sh.Polygon(screen[:n]), sh.Polygon(screen[n:])]
    for i in range(n):
        j = (i + 1) % n
        faces.append(sh.Polygon(screen[[i, j, j+n, i+n]]))
    return sh.union_all(faces) & sh.box(0, 0, *WIDE), local[:, 2].min(), local[:, 2].max()


def court_check(camera):
    front = WALLS[0][0]
    for cap in (records[front]['height'], 45):
        block, _, rear = silhouette(camera, front, cap)
        for key, _ in WALLS[2:]:
            target, near, _ = silhouette(camera, key, records[key]['height'])
            if rear >= near:
                raise ValueError('depth ranges overlap')
            print('2019 East 4 height', cap, 'background', key, 'near/far limit, total/uncovered px²',
                  np.round([near, rear, target.area, (target - block).area], 1))

    # A clear patch of sky in the 830 x 554 view from the 2019 article.
    # If East 7 had reached its present estimated height, would it have been visible here?
    seven = sh.Polygon(ring(WALLS[3][0]))
    heights = []
    for cam in poses(camera):
        eye = cam[[0, 2]]
        for x, y in product((30, 42, 55), (215, 230, 245)):
            unit = ray(cam, x, y, size=WIDE)
            line = sh.LineString([eye, eye + unit[[0, 2]] * 400])
            hit = line.intersection(seven)
            if not hit.is_empty:
                heights.append(cam[1] + unit[1] * hit.distance(sh.Point(eye)))
    print('2019 sky rays crossing East 7 / height range', len(heights),
          np.round([min(heights), max(heights)], 1) if heights else '-')


def raw_check(path, base):
    """Look for omitted objects in the same Overture release used for the context."""
    import pyarrow.compute as pc
    import pyarrow.parquet as pq
    from context import BBOX, local

    src = pq.ParquetFile(path)
    cols = ['id', 'geometry', 'bbox']
    if src.metadata.num_rows == 6818:
        table = src.read(columns=cols)
    else:
        table = src.read_row_groups([11, 14], columns=cols)
    for key, compare, limit in (
        ('xmin', pc.less, BBOX[2]), ('xmax', pc.greater, BBOX[0]),
        ('ymin', pc.less, BBOX[3]), ('ymax', pc.greater, BBOX[1])
    ):
        table = table.filter(compare(pc.struct_field(table['bbox'], key), limit))
    if table.num_rows != 6818:
        raise ValueError('Check the 2026-11-18.0 Overture building shard and row groups')
    plans = [local(sh.from_wkb(g)) for g in table['geometry'].to_pylist()]
    tree = sh.STRtree(plans)
    print('Before building filters:', len(plans), 'plans')
    for wall in WALLS[2:]:
        cam, _ = transfer(base, wall)
        eye = cam[[0, 2]]

        def sight(x, y):
            direction = ray(cam, x, y)
            return sh.LineString([eye, eye + direction[[0, 2]] * 175]), direction[1]

        green, rise = sight(*PROBE)
        door, slope = sight(350, 625)
        print(wall[0], 'within 175 m, plan area / distance / green ray height / door ray height if crossed')
        for i in sorted(tree.query(green, predicate='intersects')):
            plan = plans[i]
            d = sh.Point(eye).distance(plan.intersection(green))
            u = sh.Point(eye).distance(plan.intersection(door))
            print(' ', table['id'][i].as_py(), np.round([plan.area, d, cam[1] + d * rise], 1),
                  round(cam[1] + u * slope, 1) if np.isfinite(u) else '-')


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('--overture', help='Optional local 2026-11-18.0 00465 building shard for an unfiltered check')
    args = cli.parse_args()
    court, base = solve()
    scene = site()
    print('primary top-edge slope', round(np.polyfit(*np.array(RAIL).T, 1)[0], 3))
    for wall in WALLS:
        cam, scale = transfer(base, wall)
        edge_check(cam, scale, *wall)
        alternatives(scene, cam, wall[0], False)
        if wall == WALLS[4]:
            green_check(cam)
    for wall in WALLS[2:]:
        cam, _ = transfer(base, wall, True)
        print('reversed photo test', wall[0], 'eye', cam[:3].round(2))
        alternatives(scene, cam, wall[0], True)
    court_check(court)
    if args.overture:
        raw_check(args.overture, base)


if __name__ == '__main__':
    main()
