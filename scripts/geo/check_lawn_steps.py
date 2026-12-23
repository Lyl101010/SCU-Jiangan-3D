"""Check the fitted stone flights, approach, tree clearance and unchanged lake.

The slope adapts only on the landward side of its former zero contour.
See SHORE.md for photo coverage and uncertainty.
"""
import json
from pathlib import Path
import numpy as np
import shapely as sh
from shapely import Point, Polygon

from fit_lawn_steps import legacy, report

root = Path(__file__).resolve().parents[2]
s = json.loads((root / 'data/lawn-steps.json').read_text())
path = np.array(s['outer'])
delta = np.diff(path, axis=0)
length = np.linalg.norm(delta, axis=1)
along = delta / length[:, None]
normal = along[:, ::-1] * [1, -1]
# Adjacent faces meet at the intersection of two parallel offsets.
middle = (normal[:-1] + normal[1:]) / (1 + (normal[:-1] * normal[1:]).sum(axis=1))[:, None]
joint = np.vstack([normal[0], middle, normal[-1]])


def section(width, north=0, east=0):
    edge = path + joint * width
    edge[0] += along[0] * north
    edge[-1] += along[-1] * (s['east'] + east - length[-1])
    return edge


def polygon(x):
    return Polygon(x['plan'][0], x['plan'][1:])


def points():
    foot = section(s['width'], s['north'])
    top = section(s['width'] + s['run'] * s['count'], s['north'])
    flat = s['base']
    high = flat + s['count'] * s['rise']
    xy = np.stack([path[3], foot[3], top[3], path[1], top[1]])
    return np.column_stack([xy[:, 0], [flat, flat, high, flat, high], xy[:, 1]])


def surfaces():
    low = section(0)
    ramp = section(s['width'], s['north'])
    high = section(s['width'] + s['count'] * s['run'], s['north'])
    inner = section(s['width'] + s['count'] * s['run'] + s['lawn'], s['north'] - s['endN'], s['endE'])
    edge = section(s['width'])
    def paving(line, width, exit_point):
        first = section(width, s['north'])[0]
        last = section(width, 0, s['endE'])[-1]
        return np.vstack([line[0], first, line[1:], last, exit_point])
    approach = paving(low, 0, path[-1])
    rear = paving(edge, s['width'], s['junction'])
    walk = Polygon(np.vstack([approach, rear[::-1]]))
    stairs = Polygon(np.vstack([ramp, high[::-1]]))
    ground = Polygon(np.vstack([high, inner[::-1]]))
    wing_n = Polygon([inner[0], high[0], ramp[0], edge[0]])
    wing_e = Polygon([inner[-1], high[-1], ramp[-1], section(s['width'], 0, s['endE'])[-1]])
    return walk, stairs, ground, wing_n, wing_e


def shoulder(bank):
    xy = bank[:, :2]
    inside = bank[:, 2:4]
    d = inside - xy
    low = xy + d * bank[:, 6, None] / np.linalg.norm(d, axis=1)[:, None]
    scale = np.ones(len(low))
    scale[s['start']:s['start'] + len(s['scale'])] = s['scale']
    assert np.min(scale) > .4 and np.max(scale) == 1
    actual = low + (inside - low) * scale[:, None]
    dry = Polygon(np.vstack([low, actual[::-1]]))
    assert dry.is_valid
    return dry


def main():
    before = report('Old geometry', legacy())
    after = report('New course ends', points())
    assert np.all(after < before)
    campus = json.loads((root / 'public/data/layout.json').read_text())
    bank, = (q for q in campus['banks'] if q['seed'] == 1)
    field = shoulder(np.array(bank['rows']))
    elements = surfaces()
    walk, stairs = elements[:2]
    assert all(e.is_valid for e in elements)
    envelope = sh.union_all(elements)
    assert abs(envelope.area - sum(e.area for e in elements)) < 1e-5
    assert envelope.geom_type == 'Polygon' and not len(envelope.interiors)
    print('Pavement, stairs and regraded lawn m²', np.round([e.area for e in elements], 2))
    print('Separation from dry bank m', round(envelope.distance(field), 3))
    for name in ('water', 'path', 'plaza'):
        features = sh.union_all([polygon(a) for a in campus['areas'] if a['layer'] == name])
        overlap = envelope.intersection(features).area
        gap = envelope.distance(features)
        print(name, 'separation m / overlap m²', round(gap, 3), round(overlap, 3))
        if name == 'plaza':
            assert 0 < overlap < .1 and stairs.distance(features) > 8
        else:
            assert gap > (4 if name == 'water' else 1)
    assert envelope.distance(field) > .25
    trees = json.loads((root / 'public/data/canopy.json').read_text())
    shrubs = json.loads((root / 'public/data/tiles/-1_0.json').read_text())['plants']
    solids = walk.union(stairs)
    for kind, group in [('trees', trees), ('shrubs', shrubs)]:
        nearby = [p for p in group if -225 < p[0] < -125 and 75 < p[1] < 150]
        clear = np.array([solids.distance(Point(p[:2])) - (.8 * p[2] if kind == 'shrubs' else .28)
                          for p in nearby])
        print(kind, 'clearance m, nearest', round(min(clear), 3), nearby[np.argmin(clear)])
        assert min(clear) > .1


if __name__ == '__main__':
    main()
