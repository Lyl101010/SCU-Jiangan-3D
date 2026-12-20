"""Cross-check the east-facing glazed return of 604433542.

Angles come from the two entrance panorama stops. Local comparison cameras
for the unsurveyed east wing are anchored to one lip of the coping. We keep
the university map and entrance models fixed. See docs/WENXIANG.md.
"""
import json

import numpy as np
from canal import axes, camera, campus, orient, root, study as canal_study
from wenxiang import bridge, data, report, zoom_view
from east_approach import View, basis, marks, match, reference, stations

study = json.loads((root/'data/wenxiang-return.json').read_text())
wing = json.loads((root/'data/wenxiang.json').read_text())['short']
cap = wing['glass']
shell = next(b for b in campus['buildings'] if b['id'] == wing['id'])
corners = axes(shell['plan'][0])
origin = (np.r_[corners[1], 0.]-reference) @ basis.T
width = np.linalg.norm(corners[2]-corners[1])
dx, dz = ((corners[2]-corners[1]) @ basis[:2, :2].T)/width
front = np.array([[dx, dz, 0.], [-dz, dx, 0.], [0., 0., 1.]])


def street(p):
    return (np.asarray(p)-origin) @ front.T


def world(p):
    return np.asarray(p) @ front+origin


def compare_frames(inner, outer):
    z = zoom_view('bridge', orient(canal_study['culture']), data['bridge'])
    far = View((bridge-reference) @ basis.T, camera(z[1:]) @ basis.T, z[0])
    arch = study['archFromBridge']['points']
    stone = np.array([marks[int(i)][0] for i in arch])[:, [0, 2, 1]]*[1., -1., 1.]
    err = far.screen(stone)-np.array(list(arch.values()))
    print('back of arch, mean offset px', err.mean(0).round(2))
    lower = data['single']
    left = [lower['eaves'][1], *lower['glass']]
    right = study['eaveFromCity']['points']
    middle = lower['outer'][:3]
    before = match(far, inner['wxCorner'], list(zip(left, middle)))
    after = match(inner['wxCorner'], outer['return'], list(zip(middle, right)))
    print('eave and coping heights (bridge-arch)', before[:, 2].round(2))
    print('eave and coping heights (arch-city)', after[:, 2].round(2))
    print('city in raw arch frame, reprojection error px',
          np.linalg.norm(outer['return'].screen(before[:, :3])-right, axis=1).round(2))
    # Without a measured gateway or ground control, do not infer a
    # global scale factor from the two different estimates.


def inspect(outer):
    results = []
    lip = np.array([cap['right'], cap['lip'], cap['height']])
    for name, values in study['recess'].items():
        view = outer[name]
        pixels = np.asarray(values)
        top = street(view.plane(pixels[:2], cap['height']))
        # Subtract two points at the same height, removing the unknown
        # translation. The depth still varies with the assumed height.
        length = np.linalg.norm(top[0]-top[1])
        results.append(length)
        print(name, 'coping depth m', round(length, 2))
        assert 15 < length < 18.5
        # Put the local origin at the first top corner. Hold all other
        # measurements, including the other end of the coping, aside.
        adjusted = view.position+world(lip)-world(top[0])
        local = View(adjusted, view.turn, view.focal)
        p = street(adjusted)
        r = local.ray(pixels) @ front.T
        side = p+r*((cap['right']-p[0])/r[:, :1])
        print('beam underside, sill, wall end, transom', np.round([
            side[2, 2], side[7, 2], side[9, 1], side[10, 2]], 2))
        print('local camera U V Y', np.round(adjusted @ basis+reference, 4))
        report(name, view.turn @ basis, view.focal)
        if name == study['columns']['frame']:
            piers = study['columns']['points']
            pts = street(local.plane(piers, 20.87))
            print('column pitch at given level', np.diff(pts[:, 0]).round(2))
    assert np.ptp(results) < .65
    print('mean depth', round(np.mean(results), 2))


if __name__ == '__main__':
    a, b = stations()
    compare_frames(a, b)
    inspect(b)
