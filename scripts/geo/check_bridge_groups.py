"""Approximate crowd distribution near the library end of Long Bridge.

Sparse visual observations on SCU 1700 and 35705 only. Each mark is an
estimated ground contact of a distinct visible figure (walkers AND riders).
No photographs or person identifiers are needed to repeat the projection.
Neither sample describes normal or peak attendance.
"""
import numpy as np

from plaza_lens import PlazaLens

# South, then north. Coordinates in source pixels, from top left.
DAY = (
    [
        (346, 608), (384, 618), (395, 625), (421, 607), (301, 527), (309, 523),
        (316, 541), (321, 541), (332, 536), (338, 511), (391, 511), (415, 529),
        (282, 495), (294, 495), (251, 476), (276, 463), (237, 432), (222, 404),
        (242, 394), (201, 389), (263, 395),
    ],
    [
        (695, 564), (656, 585), (613, 565), (553, 527), (558, 511), (580, 513),
        (488, 489), (495, 483), (442, 467), (449, 460), (493, 468), (506, 464),
        (516, 462), (523, 454), (552, 475), (423, 445), (459, 448), (486, 446),
        (412, 403), (396, 418), (386, 402), (348, 391), (358, 384),
    ],
)
SUNSET = (
    [
        (257, 535.5), (265.5, 514), (271, 511.5), (286.5, 507), (238, 489),
        (244, 488), (187.5, 449.5), (193, 448.5), (217.5, 426.5), (253.5, 450),
        (245, 436.5), (140, 385), (150, 386), (155, 385), (171, 385),
    ],
    [
        (399, 448), (365, 432.5), (355, 426), (315, 433.5), (310, 434),
        (305, 411), (290.5, 410), (274.5, 414), (269.5, 413), (261.5, 403),
        (267, 402), (277, 402), (280, 398.5), (287, 399.5), (250.5, 390.5),
        (245, 389),
    ],
)


def count(lens, marks, side):
    q = lens.point(np.asarray(marks), .18)
    dx, dz = q[:, 0]+121.7, q[:, 2]-184.3
    west = (dz-4*dx)/np.sqrt(17.)
    across = side*(dx+4*dz)/np.sqrt(17.)
    inside = (across >= 3.2) & (across <= 13.8) & (west >= 0.) & (west <= 100.)
    if not inside.all():
        raise ValueError('Revisit the camera, deck edges and manual sample')
    return np.histogram(west, [0., 30., 60., 100.])[0]


if __name__ == '__main__':
    for photo, camera, sample in [
        (1700, PlazaLens('bridgePhoto', 1024, 682), DAY),
        (35705, PlazaLens('sun', 1000, 667), SUNSET),
    ]:
        print('SCU', photo, '0-30 m, 30-60 m, 60-100 m, total')
        for name, sign, marks in zip(['south', 'north'], [1, -1], sample):
            result = count(camera, marks, sign)
            print(name, *result, result.sum())
