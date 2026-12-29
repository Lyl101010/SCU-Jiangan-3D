"""SCU Qiming A. Compare the measured classroom, cantilever and gold return.

After npm test, run python scripts/geo/study_qiming_hall.py. Only sparse
readings, the exported geometry and scipy/numpy are used. The 40421 and
A4 cameras use classroom marks alone. The other two lake views see the
hall, so report their residuals separately. No camera is written back.
"""
import numpy as np
from scipy.optimize import least_squares

import check_qiming_bridge as br
import fit_qiming_roof as roof
from fit_bridge_rail import deck, marks as rail
from qiming_position import registration

study = br.read('data/qiming-hall-study.json')
photographs = dict(br.read('data/qiming.json'), bank=br.photo)
grove = br.read('data/library-grove-study.json')
air = study['air4']
shift = np.array([0., 0., registration['north']])
original = 136.48
first = 5.65
wall = ('ledgeLeft', 'ledgeRight', 'holeFoot', 'holeEnd', 'split', 'tiles',
        'redEnd', 'tail', 'last', 'endFoot')
sizes = {k: v['viewport'] for k, v in photographs.items()}
sizes.update(north=roof.north['size'], air4=air['image'])
marks = {k: v['marks'] for k, v in photographs.items()}
marks['north'] = {k: grove['winter']['marks'][k] for k in ('hall', 'bottom', 'far', 'farBase', 'upstream')}
marks['air4'] = {k: np.add(v, air['offset']) for k, v in air['hall'].items() if k != 'farRear'}


def local(p):
    return roof.local(*(np.array(p)+shift))


def camera(eye, aim, fov, h, roll=0):
    return roof.initial(eye+shift, aim+shift, fov, h, roll)


actual = {k: local(p) for k, p in br.model.items()}
seeds = {
    'qiming': camera([-40.36888, 1.46, 135.31512], [-79.80172, 24.79484, 233.11359], 45.58945, 682),
    'hall': camera([-336.045, 3.511, 269.3514], [-159.6501, 16.9866, 236.1365], 33.0829, 682),
    'bank': camera([-347.94291, .97225, 257.38622], [-167.9806, 2.8069, 260.5796], 32.78144, 913, .11558),
    'hallGlass': camera([-168.3345, 1.8596, 197.5458], [-214.7293, 11.7201, 274.033], 38.1875, 667),
    'rail': camera([-175.5903, 1.8188, 206.7671], [-219.6842, 13.5376, 284.3455], 45.1427, 667)
}
summer = [
    camera([-366.968, 1.634, 3.641], [-193.49, 43.749, 93.817], 52.77854, 667, .45996),
    camera([-371.221, 1.607, 19.847], [-194.209, 43.27, 103.097], 52.13387, 667, .44994)
]


def moved(end, base, before):
    out = dict(base)
    for k in wall:
        x, y, z = base[k]
        out[k] = [first+(x-first)*(end-first)/(before-first), y, z]
    return out


def trial(end):
    """Keep the measured offsets of the piers from the facade."""
    f = moved(end, actual, actual['tail'][0])
    p = study['trial']
    a, b, lip, nose, bend = np.array([p[k] for k in ('a', 'b', 'lip', 'nose', 'bend')])*end/original
    top, h, root, low = (p[k] for k in ('top', 'deck', 'root', 'low'))
    f.update(hall=[a, top, lip], bottom=[a, h, nose], far=[b, top, lip], farBase=[b, h, nose],
             upstream=[a, top, root], downstream=[a, low, root],
             farRear=[b, top, root], farFoot=[b, low, root])
    n = 0
    for x in np.array(p['cols'])*end/original:
        for z in np.array(p['rows'][::-1])*end/original:
            n += 1
            y = low+min(1., (z-root)/(bend-root))*(h-low)
            f[f'column{n}'] = [x, br.bridge['lakeLevel'], z]
            f[f'cap{n}'] = [x, y-.33, z]
    return f


def error(c, f, key, mirror=False):
    obs = photographs[key]['reflections'] if mirror else marks[key]
    xyz = np.array([f[k] for k in obs])
    if mirror:
        xyz[:, 1] = 2*br.bridge['lakeLevel']-xyz[:, 1]
    delta = roof.pixels(c, xyz, sizes[key])-list(obs.values())
    if key == 'qiming':
        delta[:, 0] -= .08968789*sizes[key][0]
    return delta


def edges(c, key):
    obs, names = (br.photo, ('rail', 'curb')) if key == 'bank' else (rail['close'], ('grip', 'stone'))
    out = []
    for name, k in zip(names, ('rail', 'curb')):
        a, b = roof.pixels(c, [local(p) for p in br.bridge[k]], sizes[key])
        x, y = np.array(obs[name]).T
        out.extend(a[1]+(x-a[0])*(b[1]-a[1])/(b[0]-a[0])-y)
    return np.array(out)


def solve(loss, start, scale=4.):
    result = least_squares(loss, start, x_scale='jac',
                           loss='soft_l1' if scale else 'linear', f_scale=scale or 1.)
    if not result.success:
        raise RuntimeError(result.message)
    return result.x


def lake_camera(f, key, pole=None):
    """Near view with and without a particular lamp on the long bridge."""
    if key == 'qiming':
        return seeds[key]

    def residual(c):
        delta = error(c, f, key).ravel()
        if pole is not None:
            mast = [local(deck(-.24-13.4*(pole-1), h, 13.54))
                    for h in (5.9, 5.9-.218*5.73, 1.275, .17)]
            d = roof.pixels(c, mast, sizes[key])-rail['close']['lamp']
            d[0] *= 2.5
            return np.r_[delta, d.ravel(), edges(c, key), (c[1]-1.82)*20, c[6]*1e5]
        if key == 'bank':
            return np.r_[delta, .8*edges(c, key), np.degrees(c[6])*3]
        flat = np.r_[delta, np.degrees(c[6])*1e4]
        if key == 'hall':
            return np.r_[flat, (c[1]-3.6)*3]
        eye = roof.world(c[:3])-shift
        return np.r_[flat, (c[1]-1.8)*14, (br.location(eye)[1]-10.9)*4, (c[3]-820)/77]

    return solve(residual, seeds['rail' if pole else key], None if pole else 4.)


def classroom_camera(f, north):
    end = f['tail'][0]
    obs = roof.north['points']
    xyz = [f[k] for k in obs]
    piers = roof.north['piers']
    cols = [[first+i*(end-first)/37.5, 22.97, .042] for i, _ in piers]

    def loss(c):
        return np.r_[(roof.pixels(c, xyz, sizes['north'])-list(obs.values())).ravel(),
                     (roof.pixels(c, cols, sizes['north'])[:, 0]-np.array(piers)[:, 1])*.53,
                     (c-north)/[6, 1, 28, 310, .01, .002, .009]*2]

    return solve(loss, north, 2.)


def aerial(g, end=None):
    # Freeze the original panorama eye for the initial comparison.
    # When varying classroom scale, allow a small variation around that solution.
    fixed = end is None
    base = roof.marks
    obs = air['controls']
    if not fixed:
        base = moved(end, base, original)
        base['backEnd'] = [end, 26.04, -25.8*end/original]
    xyz = [base[k] for k in obs]
    uv = np.array(list(obs.values()))+air['offset']
    if fixed:
        start = np.r_[g[:3], 660, -1.64, -.78, 0.]
        sigma = [5., 4., 5., 320, .42, .4, .07]
    else:
        start = aerial(g)
        start[0] *= end/original
        sigma = [3, 3, 5, 35, .02, .025, .005]

    def full(c):
        return np.r_[g[:3], c] if fixed else c

    def loss(c):
        c = full(c)
        return np.r_[(roof.pixels(c, xyz, air['image'])-uv).ravel(), (c-start)*3/sigma]

    return full(solve(loss, start[3:] if fixed else start, 3. if fixed else 2.8))


def stats(delta):
    dist = np.linalg.norm(delta, axis=1)
    return f'{dist.mean():.2f}/{dist.max():.2f}'


def summary(f):
    cols = []
    for key in ('qiming', 'hall', 'hallGlass', 'bank'):
        cols.append(stats(error(lake_camera(f, key), f, key)))
    ss = grove['summer']
    obs = {k: p for k, p in ss['marks'].items() if k in f}
    for c in summer:
        cols.append(stats(roof.pixels(c, [f[k] for k in obs], ss['size'])-list(obs.values())))
    print(f"{f['tail'][0]:6.2f}", *cols)


def describe(c, key, distance):
    eye = roof.world(c[:3])-shift
    aim = roof.world(c[:3]+distance*roof.basis(c)[0])-shift
    fov = np.degrees(2*np.arctan(sizes[key][1]*.5/c[3]))
    print('eye, aim, fov, roll', np.r_[eye, aim, fov, np.degrees(c[6])].round(5))


def openings(c, key, u):
    out = []
    for x, y, w, h in photographs[key]['slots']:
        xy = [[x, y], [x-w/2, y], [x+w/2, y], [x, y-h/2], [x, y+h/2]]
        p, a, b, top, bot = roof.hit(c, xy, sizes[key], 0, u)
        out.append([p[2], p[1], abs(a[2]-b[2]), top[1]-bot[1]])
    return out


def lintel(cams):
    # Reconstruct the continuous upper edge without constraining its depth.
    for name in ('start', 'inner', 'outer'):
        obs = {k: p[name] for k, p in study['trim'].items() if name in p}

        def loss(x):
            return np.concatenate([roof.pixels(cams[k], x, sizes[k])[0]-p for k, p in obs.items()])

        pos = solve(loss, [174., 18.5, -1.], 5.)
        print(name, 'u y v', pos.round(2), 'px', stats(loss(pos).reshape(-1, 2)))


def roof_checks(c, end):
    """Rotate at the same eye. Neither strip contributes to this fit."""
    survey = study['roof']
    station = survey['b8']
    parts = roof.model()
    xyz = np.vstack([[end, 26.08, 0.], [end, 26.04, -25.56], roof.corners(parts[2]),
                     roof.corners(parts[5])[[2, 3]], roof.corners(parts[7])[[2, 3]]])
    uv = np.add(station['origin'], station['controls'])
    initial = np.array(station['initial'])

    def loss(a):
        delta = roof.pixels(np.r_[c[:3], a], xyz, air['image'])-uv
        return np.r_[delta.ravel(), (a-initial)/[60, .18, .18, .006]*2.75]

    b = np.r_[c[:3], solve(loss, initial, 2.5)]
    print('B8 room and classroom controls', stats(roof.pixels(b, xyz, air['image'])-uv))
    for name, cam in (('a', c), ('b', b)):
        d = survey[name]
        for part, y in (('left', 15.45), ('right', 15.45), ('room', 15.38),
                        ('outer', 14.85), ('curb', 15.22)):
            obs = d['origin']+np.array(d[part])/d['scale']
            plane = roof.hit(cam, obs, air['image'], 1, y)[:, ::2]
            print(name, part, plane.round(2).tolist())
            if part in ('left', 'right'):
                x, z = plane.T
                width = x[1:3].mean()-x[[0, 3]].mean()
                length = z[2:].mean()-z[:2].mean()
                bars = d['bars'][part == 'right']
                print('width, length, number of dark lines', round(width, 2), round(length, 2), len(bars))


def diagnose(f, north, g):
    cams = {'north': classroom_camera(f, north), 'air4': aerial(g, f['tail'][0])}
    for k in ('hall', 'bank', 'hallGlass'):
        cams[k] = lake_camera(f, k)
    holes = []
    for k, c in cams.items():
        print(k, stats(error(c, f, k)))
        if k not in photographs:
            continue
        describe(c, k, 90 if k == 'hallGlass' else 180)
        if 'reflections' in photographs[k]:
            print('reflection', stats(error(c, f, k, True)))
        holes.append(openings(c, k, f['hall' if k == 'hallGlass' else 'far'][0]))
    print('side lights, depth / height / width / opening height')
    for i in range(max(map(len, holes))):
        print(i+1, np.mean([a[i] for a in holes if i < len(a)], axis=0).round(3))
    lintel(cams)
    for pole in (5, 6, 7):
        c = lake_camera(f, 'hallGlass', pole)
        tip = local(deck(-.24-13.4*(pole-1), 5.9, 13.54))
        diff = roof.pixels(c, tip, sizes['hallGlass'])[0]-rail['close']['lamp'][0]
        print('lamp', pole, 'tip px', round(np.linalg.norm(diff), 2),
              'hall px', stats(error(c, f, 'hallGlass')))
        if pole == 6:
            describe(c, 'hallGlass', 90)


if __name__ == '__main__':
    north, _, g = roof.cameras()
    print('Original wall camera, 40421, actual and first trial',
          stats(error(north, actual, 'north')), stats(error(north, trial(original), 'north')))
    image = air['hall']
    uv = np.array([image[k] for k in ('upstream', 'hall', 'far')])+air['offset']
    print('A4 roof at 15.075 m', roof.hit(aerial(g), uv, air['image'], 1, 15.075)[:, [0, 2]].round(2))
    print('length, 34851, 34850, 35749, 35321, summer previous, summer current (mean/max px)')
    for end in (original, 135.10, 134.95, 134.50, 132.50, 130.85, 129.50):
        summary(trial(end))
    print('135.10 m trial')
    diagnose(trial(135.1), north, g)
    print('Exported model')
    summary(actual)
    diagnose(actual, north, g)
    roof_checks(aerial(g, actual["tail"][0]), actual["tail"][0])
