"""Width samples and lamp estimates from the already registered aerial.

Use the far and near edges along several *image columns*. The mapped
road is oblique, so take their separation along the local normal, not
the length of the back-projected segment. Compare alternative cameras.
A single panorama cannot resolve a survey-grade centreline.
"""
import json
import numpy as np
from scipy.optimize import least_squares
from shapely.geometry import LineString, Point

from fit_canal_display import align, reads, root
from fit_plaza_aerial import frame, image, principal, recover, ground, edge

road = 'w484339162'
# Far and near asphalt edges on the second of the two views in reads.
# The 494 by 136 window at (928,690) was enlarged three times for marking.
slices = np.array([
    [260, 129, 156], [284, 129, 155], [330, 126, 156], [365, 127, 156],
    [405, 126, 155], [434, 127, 156], [455, 126, 156], [475, 126, 156],
    [827, 168, 196], [856, 173, 202], [885, 178, 208], [915, 184, 211],
    [950, 191, 218], [977, 196, 224], [1000, 200, 228], [1136, 232, 257],
    [1170, 233, 261], [1198, 234, 263], [1265, 243, 271], [1299, 247, 276],
    [1326, 249, 279], [1356, 251, 280]
])
# Each pair holds the foot and light head. The first three are visible
# twice in the same panorama. Values below are at the original scale.
lamps = [
    [[1234, 491.5, 1240, 471], [1300, 496, 1307, 474.5],
     [1402.5, 515, 1410, 490.5]],
    [[1025.5, 731.5, 1027, 711.5], [1083, 731.5, 1085, 709.5],
     [1170, 740, 1173.5, 717], [1267, 758, 1268.5, 734.5],
     [1369, 770, 1371.5, 746.5]]
]


def backproject(q, uv):
    eye, axes = frame(q)
    rays = np.column_stack(((uv-principal)/q[6], np.ones(len(uv))))@axes
    return (eye-eye[1]*rays/rays[:, 1:2])[:, [0, 2]]


def axis():
    # The public layout rounds two bends. Keep the original reference
    # line for all width and lamp estimates.
    source = json.loads((root/'data/geo/campus.geojson').read_text())
    f = next(f for f in source['features'] if f['id']==road)
    c = source['local']
    return LineString([(round((lon-c['lon0'])*c['xk'], 2),
                        round((c['lat0']-lat)*c['zk'], 2))
                       for lon,lat in f['geometry']['coordinates']])


def cross_section(line, p):
    s = line.project(Point(p))
    c = np.array(line.interpolate(s).coords[0])
    dx, dz = np.array(line.interpolate(s+.001).coords[0])-c
    return s, c, np.array([dz, -dx])/.001


def offsets(line, p):
    s, c, normal = cross_section(line, p)
    return s, (p-c)@normal


def sample(q, line, delta=0):
    def mark(index, sign):
        xy = np.column_stack((slices[:, 0], slices[:, index]))/3
        pixels = xy+[928, 690+sign*delta]
        return backproject(q, align(reads[1][0], pixels))
    far, near = mark(1, -1), mark(2, 1)
    mid, widths = [], []
    for a, b in zip(far, near):
        centre = (a+b)/2
        s, c, normal = cross_section(line, centre)
        mid.append((s, (centre-c)@normal))
        widths.append((a-b)@normal)
    return np.array(mid), np.array(widths)


def poles(q, line):
    base, top = [], []
    for points, (matrix, _) in zip(lamps, reads):
        uv = align(matrix, np.reshape(points, (-1, 2)))
        base.append(uv[::2])
        top.append(uv[1::2])
    foot = base[1].copy()
    head = top[1].copy()
    foot[:3] = (foot[:3]+base[0])/2
    head[:3] = (head[:3]+top[0])/2
    xz = backproject(q, foot)
    ref = np.array([offsets(line, p) for p in xz])
    fit = least_squares(lambda t: (image(q, xz, t)-head).ravel(), np.full(5, 5.))
    return np.c_[ref, fit.x], np.linalg.norm(base[1][:3]-base[0], axis=1)


def examine():
    q, line = recover(), axis()
    mid, widths = sample(q, line)
    row, delta = poles(q, line)
    assert np.all(np.diff(mid[:, 0])>0) and min(widths)>0
    assert len(row)==5 and max(delta)<1.5
    print('Sections', len(widths), 'min/median/max m',
          np.round([min(widths), np.median(widths), max(widths)], 2))
    for mask in (mid[:, 0]<30, (mid[:, 0]>30)&(mid[:, 0]<65), mid[:, 0]>65):
        print('Group, median width and offset m', mask.sum(),
              round(np.median(widths[mask]), 2), round(np.median(mid[mask, 1]), 2))
    print('Paired base reading differences px', delta.round(2))
    print('Lamp station, side and vertical height m', row.round(2))
    print('Both edges adjusted by one pixel, median m',
          [float(np.median(sample(q, line, d)[1]).round(2)) for d in (-1, 1)])
    for i in range(3):
        other = recover(np.arange(len(ground))%3!=i, edge[np.arange(len(edge))//2%3!=i])
        m, w = sample(other, line)
        r, _ = poles(other, line)
        assert abs(np.median(widths)-np.median(w))<.2
        print('Held group', i, 'median width, max axis delta, median height m',
              np.round([np.median(w), max(abs(m[:, 1]-mid[:, 1])), np.median(r[:, 2])], 2))


if __name__=='__main__':
    examine()
