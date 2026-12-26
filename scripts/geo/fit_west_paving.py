"""Measure West 6–7 paving, in the frame of mapped way 484351210.
No image is bundled. With the optional Freeman Joe 3072 x 2304 file,
measure the strongest spatial frequencies of two small ground patches.
See docs/WEST_LANE.md for interpretation and photo licence.
"""
import sys
from pathlib import Path
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, map_coordinates, maximum_filter
from fit_west_lane import fit, ground, mapdata, pixels, study

camera = fit()
road = next(w for w in mapdata['ways'] if w['id'] == 'w484351210')
a, b = np.array(road['path'])[:2]
along = (b-a)/np.linalg.norm(b-a)
cross = along[::-1]*[-1, 1]


def local(uv, height=.075):
    xz = ground(camera, uv, height)[:, ::2]-a
    return np.c_[xz@cross, xz@along]


def patch(photo, x, y, w, h):
    ppm = 77
    u, v = np.meshgrid(np.arange(int(ppm*w))/ppm-w/2, h/2-np.arange(int(ppm*h))/ppm)
    p = a+np.c_[(x+u).ravel(), (y+v).ravel()]@np.array([cross, along])
    coords = pixels(camera, np.c_[p[:, 0], np.full(len(p), .075), p[:, 1]])
    coords = (coords+.5)*photo.shape[1]/study['size'][0]-.5
    rect = np.stack([map_coordinates(channel, coords[:, ::-1].T, order=1).reshape(u.shape)
                     for channel in photo.transpose(2, 0, 1)], axis=-1)
    light = rect@[.21, .72, .07]
    return light-gaussian_filter(light, 4), ppm


def peaks(rect, ppm, axis):
    signal = rect if axis is None else abs(np.gradient(rect, axis=axis))
    signal = (signal-signal.mean())*np.outer(*map(np.hanning, signal.shape))
    n = 1536
    power = abs(np.fft.fftshift(np.fft.fft2(signal, (n, n))))**2
    v, u = np.mgrid[-n//2:n//2, -n//2:n//2]*ppm/n
    dist = np.hypot(u, v)
    # Keep one of each pair of opposite frequencies. The image rows
    # point back towards the viewer while the road parameter increases north.
    keep = np.where(abs(u) > abs(v), u > 0, v > 0)
    indices = np.nonzero((power == maximum_filter(power, 9)) & (dist > 1.7) & (dist < 12) & keep)
    for k in np.argsort(-power[indices])[:5]:
        loc = tuple(t[k] for t in indices)
        yield u[loc], v[loc]


if __name__ == '__main__':
    print('Origin, transverse and longitudinal axes', a, cross, along)
    print('Curb points (m)', local(study['lane']).round(2))
    for i, corners in enumerate(study['seats']):
        pts = local(corners, .55)
        print('Bed', i+1, 'centre', pts.mean(axis=0).round(2), 'lengths',
              np.linalg.norm(pts-np.roll(pts, 1, axis=0), axis=1).round(2))
    drains = study['drainage']
    for corners in drains['grates']:
        p = local(corners)
        print('Grate centre', p.mean(axis=0).round(3), 'edges',
              np.linalg.norm(p-np.roll(p, 1, axis=0), axis=1).round(3))
    for edges in drains['lids']:
        p = local(edges)
        print('Lid centre', p.mean(axis=0).round(3), 'diameters',
              np.linalg.norm(p[1::2]-p[::2], axis=1).round(3))
    print('Lawn covers', local(drains['lawn'], .124).round(2).tolist())
    kerb = local(drains['apron'], .184)
    print('South kerb run, joints', np.polyfit(*kerb.T, 1).round(3),
          np.linalg.norm(np.diff(kerb, axis=0), axis=1).round(3))
    if len(sys.argv) > 1:
        rgb = np.asarray(Image.open(Path(sys.argv[1])).convert('RGB'))
        assert rgb.shape == (2304, 3072, 3)
        for area in [(1, 11.5, 7.42, 9), (9.5, 8.9, 8.2, 2.25), (.15, 22.51, 5.85, 6.2)]:
            rect, ppm = patch(rgb, *area)
            for axis in (0, 1, None):
                print(area[:2], axis, 'cycles/m', np.array(list(peaks(rect, ppm, axis))).round(2).tolist())
