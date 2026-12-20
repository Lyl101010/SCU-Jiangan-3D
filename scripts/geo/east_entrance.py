"""Project the two entrance shelters, stone frames and exterior bollards.
No imagery is needed. Uses the shot directions from east_approach.py.
"""
import json
import numpy as np

from east_approach import stations, root, basis, report

spec = json.loads((root/'data/east-entrance.json').read_text())
study = json.loads((root/'data/east-entrance-study.json').read_text())
wall, panel = spec['wall'], spec['panel']
paving = spec['paving']


def pavilion(i, inside):
    p = spec['pavilions'][i]
    x, t = p['axis'], panel['outer']
    a, b = p['near'], p['far']
    d, h = panel['post'], p['height']
    v = a if inside else b
    q = v+(d if inside else -d)
    pts = [[x, a, h], [x, b, h], [t, v, h], [x+d, q, paving]]
    if inside or i == 0:
        pts.append([t-d, q, paving])
    if not inside and i == 0:
        pts.extend([[wall['edge'], panel[k], paving] for k in ('stoneA', 'window')])
    return np.array(pts)*[p['side'], 1., 1.]


def flank(sign):
    u, v, h = wall['turn'], wall['lip'], wall['height']
    pts = [[u, wall['front'], h], [u, v, h], [wall['end'], v, h]]
    for pair in wall['bays']:
        pts.extend([[x, wall['face'], wall['crown']] for x in pair])
    return np.asarray(pts)*[sign, 1., 1.]


def stones(side):
    xy = np.array(spec['stones'][side])
    height = paving+spec['stones']['lift']+.315
    return np.column_stack([xy, np.full(len(xy), height)])


def samples():
    yield 'pavilion', 'frame', np.vstack([pavilion(i, True) for i in (0, 1)])
    for i, name in enumerate(['rightWing', 'leftWing']):
        yield 'pavilion', name, pavilion(i, False)
    yield 'panels', 'rightWing', flank(1)
    yield 'panels', 'leftWall', flank(-1)
    yield 'stones', 'rightWing', stones('right')[:5]
    yield 'stones', 'leftWall', stones('left')[1:5]
    yield 'stones', 'returnSide', stones('right')[4:]


def main():
    inner, outer = stations()
    for name in ['frame', 'faceClose', 'rightWing', 'leftWing', 'leftWall', 'returnSide']:
        v = inner.get(name) or outer[name]
        report(name, v.turn @ basis, v.focal)
    for kind, name, markers in samples():
        view = inner.get(name) or outer[name]
        pixels = study[kind][name]
        delta = np.linalg.norm(view.screen(markers)-pixels, axis=1)
        print(kind, name, len(delta), 'mean/max px', delta.mean().round(2), delta.max().round(2))
        # The last sphere is moved in from the mapped property line.
        bound = 34. if name == 'returnSide' else {'stones': 3, 'panels': 8, 'pavilion': 16}[kind]
        assert delta.max() < bound
        if kind == 'stones':
            raw = view.plane(pixels, markers[0, 2])
            print('  apparent centres', raw[:, :2].round(2).tolist())


if __name__ == '__main__':
    main()
