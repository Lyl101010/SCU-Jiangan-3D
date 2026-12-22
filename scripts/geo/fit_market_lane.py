"""Estimate the view down the west market from the SCU campus panorama.

江安 → 生活之旅 → 美食广场, looking towards the first dining hall.
Screen coordinates on 1610 x 1080, inner image 1288 x 864. Only point
measurements are needed. All three views have the same optical centre.
The fit is an aid to modelling. It is not stereo or a building survey.
"""
from math import atan, cos, degrees, sin, tan

import numpy as np
from scipy.optimize import least_squares

CX, CY = 805., 540.

# Pairs of screen positions of the same features in two zoom settings.
# Sampled across the common field. No descriptors or image patches.
MATCHES = {
    (0, 1): [
        (1163.64, 579.45, 1377.7, 580.97),
        (481.66, 637.27, 181.08, 679.14),
        (903.03, 350.67, 952.27, 168.97),
        (794.41, 642.13, 753.83, 686.51),
        (600.81, 335.54, 393.85, 120.65),
        (962.96, 550.93, 1046.69, 530.14),
        (661.42, 515.02, 513.49, 459.63),
        (507.56, 469.85, 219.8, 371.32),
        (640.52, 670.54, 478.92, 737.16),
        (1074.8, 483.14, 1240.17, 414.2),
        (1052.69, 639.92, 1192.18, 682.01),
        (741.48, 424.97, 660.08, 297.41),
        (941.68, 675.13, 1005.76, 741.5),
        (566.44, 565.75, 337.62, 550.62),
        (862.47, 566.84, 873.85, 555.85),
        (601.88, 436.77, 399.77, 313.2),
        (706.93, 599.23, 597.72, 611.67),
        (1196.33, 663.95, 1422.11, 720.48)
    ],
    (0, 2): [
        (1072.62, 545.93, 1401.27, 516.47),
        (575.31, 625.46, 179.17, 703.56),
        (741.48, 424.97, 602.63, 200.72),
        (848.84, 634.39, 866.65, 726.12),
        (927.93, 414.34, 1067.89, 185.84),
        (593.63, 468.12, 216.91, 301.92),
        (710.38, 584.87, 523.81, 604.35),
        (983.75, 638.21, 1187.13, 734.44),
        (1091.13, 646.52, 1434.77, 753.41),
        (841.02, 535.12, 849.76, 483.49),
        (696.84, 501.11, 488.34, 393.23),
        (613.74, 551.35, 273.59, 518.59),
        (932.88, 572.75, 1071.28, 577.47),
        (653.97, 412.77, 375.1, 161.82),
        (775.27, 621.81, 685.72, 695.36),
        (649.36, 627.11, 369.48, 708.57),
        (999.63, 547.96, 1231.61, 519.35),
        (768.43, 551.12, 669.56, 521.62)
    ],
    (1, 2): [
        (1096.87, 678.56, 1213.36, 733.97),
        (430.42, 242.13, 281.0, 123.19),
        (602.42, 690.15, 522.06, 749.92),
        (922.12, 239.84, 969.17, 120.53),
        (1255.37, 429.28, 1434.96, 385.24),
        (361.55, 535.63, 185.16, 534.06),
        (814.35, 504.81, 817.79, 491.33),
        (665.02, 305.83, 608.87, 213.15),
        (559.75, 475.69, 461.82, 450.41),
        (895.14, 683.12, 930.69, 740.23)
    ]
}

# u,v parallel and perpendicular to the local street. Reference points
# from the market model, carried only as loose position priors. The
# measurements are (screen x, screen y, assumed height in the model).
POSTS = [
    ((-15.87,-8.74), [(554,665,.102),(570,561,3.61),(592,409,7.82),(610,311,11.76)]),
    ((-10.12,-8.49), [(711,651,.102),(719,579,3.61),(724,492,7.82),(733,422,11.76)]),
    ((-5.16,-8.83), [(745,649,.102),(747,578,3.81),(749,529,7.89)]),
    ((3.12,-8.85), [(782,641,.102),(783,579,3.81),(785,530,7.93)]),
    ((8.92,-8.94), [(801,641,.102),(803,595,3.81)]),
    ((19.52,-6.45), [(884,638,.102),(885,606,3.62),(885,590,5.05)]),
    ((19.52,4.16), [(985,639,.102),(984,606,3.62),(982,590,5.05)]),
    ((13.03,7.33), [(1027,643,.102),(1022,595,3.92),(1008,534,7.82)]),
    ((-.9,8.14), [(1096,647,.102),(1087,583,4.13),(1075,535,7.82)]),
    ((-7.19,9.41), [(1164,661,.102),(1154,593,3.78),(1143,482,7.82)]),
    ((-11.8,8.9), [(1346,687,.102),(1329,562,3.75),(1271,405,7.82)])
]


def camera(focal, heading, pitch):
    """From a ray (u,v,height) to homogeneous screen coordinates."""
    c, s = cos(heading), sin(heading)
    right = np.array([-s, c, 0])
    down = np.array([sin(pitch)*c, sin(pitch)*s, -cos(pitch)])
    forward = np.array([cos(pitch)*c, cos(pitch)*s, sin(pitch)])
    return np.array([focal*right + CX*forward, focal*down + CY*forward, forward])


def transfer(p):
    # The width of the street cannot constrain the focal length here.
    # Use only direction correspondences and fix the arbitrary yaw origin.
    rotations = [camera(*cam) for cam in p.reshape(-1, 3)]
    diff = []
    for (i, j), pairs in MATCHES.items():
        change = rotations[j] @ np.linalg.inv(rotations[i])
        rays = np.array(pairs)
        points = rays[:, :2] @ change[:, :2].T + change[:, 2]
        diff.extend((points[:, :2]/points[:, 2:] - rays[:, 2:]).ravel())
    return np.r_[diff, p[1]*100]


def project(p, point):
    x, y, w = camera(*p[:3]) @ (point - p[3:6])
    return np.array([x/w, y/w])


def intersect(p, x, y, height=.102):
    ray = np.linalg.solve(camera(*p[:3]), [x, y, 1])
    return p[3:5] + (height-p[5])/ray[2]*ray[:2]


def error(p, wide):
    f, heading, pitch, u, v, h = p[:6]
    # Allow the effective height to vary. The cross-street photo has
    # different pitch, floor assumptions and panorama stitching.
    out = [(f-wide[0])/6, (heading+.32)/.03, (pitch-wide[2])/.04,
           (u+23.14)/.7, (v-.696)/.6, (h-2.141)/.14]
    for i, (prior, marks) in enumerate(POSTS):
        post = p[6+i*2:8+i*2]
        out.extend((post-prior)/[2.7, 1.65])
        for x, y, z in marks:
            scale = 3.7 if z < .3 else 7.5
            out.extend((project(p, [*post, z]) - [x, y])/scale)
    return np.array(out)


def shot(cam):
    f, heading, pitch, u, v, h = cam
    axes = np.array([[cos(.605), sin(.605)], [-sin(.605), cos(.605)]])
    x, z = np.array([-739.53, 423.75]) + axes @ [u, v]
    a, b = 30 * (axes @ [cos(heading), sin(heading)])
    return np.array([x, h, z, x+a, h+30*tan(pitch), z+b, 2*degrees(atan(432/f))])


def solve():
    start = [370,0,.22,650,.05,.17,910,.05,.17]
    angles = least_squares(transfer, start, loss='soft_l1', f_scale=.6).x
    wide, zoom, close = angles.reshape(-1, 3)
    start = [wide[0],-.32,wide[2],-23.14,.696,2.141,
             *(v for coord, _ in POSTS for v in coord)]
    p = least_squares(error, start, args=(wide,), loss='soft_l1').x
    return angles, p


if __name__ == '__main__':
    angles, p = solve()
    wide, zoom, close = angles.reshape(-1, 3)
    residual = np.linalg.norm(transfer(angles)[:-1].reshape(-1, 2), axis=1)
    print('Matched rays', len(residual), 'mean / max px', np.round([residual.mean(), residual.max()], 2))
    print('focal, relative yaw, pitch', np.round(angles.reshape(-1, 3), 5))
    assert residual.mean() < 1.2 and residual.max() < 4
    distance = []
    for i, (ref, marks) in enumerate(POSTS):
        point = p[6+i*2:8+i*2]
        distance.extend(np.linalg.norm(project(p, [*point, z])-[x, y]) for x,y,z in marks)
        print('Prior', ref, 'local estimate', point.round(2))
    print('Free post fit', len(distance), 'mean / max px', np.round([np.mean(distance), max(distance)], 2))
    assert np.mean(distance) < 10 and max(distance) < 36
    print('Wide eye, aim, vertical FOV', shot(p[:6]).round(3))
    print('Zoom eye, aim, vertical FOV', shot([*(p[:3]+zoom-wide), *p[3:6]]).round(3))
    tight = np.array([*(p[:3]+close-wide), *p[3:6]])
    print('Close eye, aim, vertical FOV', shot(tight).round(3))
    # The high magnification separates the pole bases from the ground band.
    # Fit the effective lamp height with the two bases visible. The near
    # base is partly covered by the panorama controls, so test both heights.
    for x, y, tx, ty in [(922,765,918,609),(1159,770,1152,603),(646,759,644,737)]:
        foot = intersect(tight, x, y)
        high = least_squares(lambda a: project(tight, [*foot, a[0]])-[tx, ty], [3.8]).x[0]
        print('Street fixture', (x, y), foot.round(2), 'top', round(high, 2))
    for height in [3.58, 3.72, 4.69]:
        uv = intersect(p, 918, 348, height)
        print('Near lamp', height, uv.round(2), 'predicted foot', project(p, [*uv,.102]).round(1))
    for pixel in [(690,790),(1125,800),(1395,807)]:
        print('Joint in close view', pixel, intersect(tight,*pixel).round(2))
    print('Floor intersection estimates, metres in the model')
    for x,y,z in [(340,696,.102),(407,690,.102),(530,677,.102),
                  (918,348,4.69),(920,400,4.07),(874,650,.102),(970,651,.102),
                  (768,662,.102),(982,664,.102),(1054,664,.102)]:
        print((x,y,z), intersect(p,x,y,z).round(2))
