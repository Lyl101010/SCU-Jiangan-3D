"""Compare the library doorway across independent camera fits.

Pixel samples and scale are documented in docs/LIBRARY.md. The existing
1702 camera is a calibration check (it already used the sign). In 35705
and the four architect's photos, leave the portico out of the fit.
Evaluate the CHANGE in projected position for a 10 cm displacement, then
report the local derivative in pixels per metre. Nothing here moves the
building in layout.json or depends on a downloaded image.
"""

import numpy as np
from fit_forecourt import garden, geometry
from fit_plaza import (
    cams,
    deck,
    fit,
    front,
    gardenDims,
    library,
    marks,
    norm,
    pose,
    proj,
)
from scipy.optimize import least_squares

# Other reference points, in the same library frame as fit_plaza.marks.
more = {
    "curve0": (-37.18, 25.51, -34.105),
    "curve1": (-37.18, 25.51, -24.218),
    "tower": (-38.39, 27, -63.3),
    "towerleft": (-38.39, 27, -66.42),
    "rightWall": (26.11, 25.7, -19.065),
    "rightBack": (21.94, 23.86, -19.47),
    "middle": (-15.42, 28.16, -18.97),
    "brow": (-9.46, 26.44, -19.17),
    "lit": (23.03, 7.99, -0.16),
    "return": (8.62, 7.99, -0.16),
    "soffit": (8.62, 6.64, -0.16),
    "outer": (43.24, 8.01, -0.2),
    "eastRoof": (13.02, 10.38, -2.16),
    "under": (8.62, 1.5, -0.16),
    "outerBase": (43.24, 1.5, -0.2),
    "westPorch": (-44.69, 6.725, -3.685),
    "terrace": (-44.69, 5.635, -3.685),
}
allpts = {k: v[0] for k, v in marks.items()} | more
portal = [
    "crown",
    "porch",
    "entrance",
    "step",
    "sign",
    "lit",
    "return",
    "soffit",
    "outer",
    "eastRoof",
    "under",
    "outerBase",
    "westPorch",
    "terrace",
]
survey = {
    "35705": {k: v[1] for k, v in marks.items()}
    | {"return": (921, 386), "eastRoof": (936, 372), "westPorch": (655, 379), "under": (920, 416)},
    "1702": front
    | {
        "rod": (517, 113),
        "peak": (517, 141),
        "lip": (222, 186),
        "brow": (496, 215),
        "column": (626, 189),
        "middle": (431, 194),
        "crown": (403, 353),
        "porch": (402, 497),
        "entrance": (589, 425),
        "step": (589, 497),
        "return": (792, 409),
        "soffit": (792, 426),
        "under": (792, 497),
        "eastRoof": (809, 380),
        "rightWall": (849, 254),
    },
    "026": {
        "rod": (620, 312),
        "peak": (618, 340),
        "lip": (314, 419),
        "brow": (566, 430),
        "wave": (357, 444),
        "valley": (607, 460),
        "left": (351, 599),
        "right": (682, 447),
        "edge": (919, 454),
        "foot": (923, 620),
        "rightWall": (950, 449),
        "column": (708, 394),
        "middle": (508, 410),
        "crown": (420, 578),
        "porch": (418, 696),
        "entrance": (578, 632),
        "step": (577, 696),
        "sign": (671, 611),
        "lit": (1001, 620),
        "return": (785, 620),
        "under": (785, 698),
        "soffit": (785, 635),
        "eastRoof": (820, 593),
        "outer": (1221, 622),
        "westPorch": (209, 624),
    },
    "elev": {
        "rod": (396, 173),
        "peak": (396, 181),
        "lip": (279, 242),
        "brow": (402, 244),
        "wave": (303, 257),
        "valley": (423, 257),
        "left": (303, 343),
        "right": (453, 249),
        "edge": (557, 248),
        "foot": (557, 334),
        "rightWall": (566, 245),
        "curve0": (206, 249),
        "curve1": (266, 248),
        "middle": (369, 231),
        "column": (460, 220),
        "tower": (182, 239),
        "towerleft": (163, 239),
        "crown": (402, 349),
        "porch": (402, 410),
        "entrance": (465, 366),
        "step": (465, 402),
        "sign": (495, 351),
        "return": (550, 352),
        "under": (549, 392),
        "soffit": (549, 360),
        "eastRoof": (553, 337),
        "westPorch": (260, 389),
        "outer": (708, 351),
    },
    "Jiang": {
        "rod": (741, 13),
        "peak": (741, 31),
        "lip": (567, 62),
        "brow": (820, 135),
        "wave": (640, 110),
        "valley": (849, 167),
        "left": (639, 345),
        "right": (906, 177),
        "edge": (1080, 216),
        "rightWall": (1086, 216),
        "curve0": (373, 109),
        "curve1": (492, 89),
        "column": (908, 114),
        "tower": (144, 146),
        "towerleft": (135, 155),
        "crown": (989, 318),
        "porch": (985, 485),
        "entrance": (1069, 401),
        "step": (1068, 485),
        "sign": (1109, 380),
        "eastRoof": (1189, 360),
        "return": (1190, 394),
        "westPorch": (652, 374),
        "terrace": (652, 409),
    },
    "027": {
        "rod": (679, 172),
        "peak": (678, 218),
        "lip": (194, 491),
        "brow": (402, 412),
        "wave": (198, 511),
        "valley": (454, 440),
        "edge": (970, 205),
        "rightWall": (1095, 157),
        "rightBack": (991, 217),
        "middle": (383, 404),
        "column": (625, 259),
        "entrance": (39, 735),
        "step": (39, 837),
        "sign": (149, 688),
        "lit": (386, 612),
        "return": (190, 677),
        "under": (190, 839),
        "soffit": (190, 722),
        "outer": (1019, 542),
        "outerBase": (1015, 846),
    },
}


def xp(e, aim, fov, w, h):
    return [list(library(*e)), list(library(*aim)), fov, w, h]


cams.update(
    {
        "026": xp([-15, 1.65, 77], [-2, 26, 0], 39, 1249, 740),
        "elev": xp([-71, 24, 116], [0, 16, -23], 42, 800, 600),
        "Jiang": xp([-85, 1.7, 55], [-17, 9, -20], 38, 1287, 699),
        "027": xp([49, 2, 27], [4, 15, -18], 53, 1215, 932),
    }
)


def observations(photo, entry):
    keys = [k for k in survey[photo] if (k in portal) == entry]
    pts = np.array([library(*allpts[k]) for k in keys])
    return keys, pts, np.array([survey[photo][k] for k in keys])


def upper(photo):
    if photo == "35705":
        return fit(photo, omit_entry=True)
    p = pose(photo)
    if photo == "1702":
        return p
    _, pts, xy = observations(photo, False)

    def cost(q):
        diff = (proj(q, pts, photo) - xy).ravel()
        # Soft, deliberately weak constraints on eye height, roll and lens.
        # The last two cropped photos do not support a physical camera.
        return np.r_[
            diff, (q[1] - p[1]) * (0.6 if photo == "elev" else 4), q[6] * 132, (q[3] - p[3]) * 0.14
        ]

    out = least_squares(cost, p, loss="soft_l1", f_scale=4, x_scale="jac")
    assert out.success
    return out.x


# front and rear corners identifiable in chengdu-photo.jpg
bedmarks = [
    {
        "A": [316, 461],
        "B": [313, 474],
        "C": [368, 461],
        "d": [378, 483],
        "f": [310, 484],
        "base": [359, 467],
        "head": [359, 435],
    },
    {"A": [303, 502], "B": [299, 520], "C": [366, 501], "d": [376, 535], "f": [292, 535]},
    {"A": [284, 560], "B": [276, 590], "C": [358, 560], "base": [345, 577], "head": [345, 524]},
]


def beds(offset):
    xyz = []
    xy = []
    for j, bed in enumerate(bedmarks):
        dim = list(gardenDims)
        # The fifth bed turns the other way at the crossing.
        i = j + offset
        site = -1 if i < 4 else 0
        dim[4 if site < 0 else 3] = garden["stations"][i]
        pts = geometry(dim, site, True)
        for k, pix in bed.items():
            xyz.append(deck(*pts[k]))
            xy.append(pix)
    return np.array(xyz), np.array(xy)


def elevated(offset):
    # Assume these are three consecutive pairs. Check other alignments to
    # see how much the sign error depends on matching repetitive features.
    photo = "elev"
    control, obs = beds(offset)
    _, pts, xy = observations(photo, False)

    def cost(q):
        return np.r_[(proj(q, pts, photo) - xy).ravel(), (proj(q, control, photo) - obs).ravel()]

    sol = least_squares(cost, upper(photo), loss="soft_l1", f_scale=3, x_scale="jac")
    assert sol.success
    d = proj(sol.x, control, photo) - obs
    print(
        "elev offset",
        offset,
        "beds mean and max",
        norm(d, axis=1).mean().round(2),
        norm(d, axis=1).max().round(2),
    )
    return sol.x


def report(photo, p):
    _, wall, sample = observations(photo, False)
    names, door, reading = observations(photo, True)
    diff = proj(p, wall, photo) - sample
    check = proj(p, door, photo) - reading
    sign = check[names.index("sign")]
    u, y, v = allpts["sign"]
    images = proj(
        p, np.array([library(u + du, y, v + dv) for du, dv in [(0, 0), (0.1, 0), (0, 0.1)]]), photo
    )
    print(
        photo,
        "eye",
        p[:3].round(2),
        "vertical FOV",
        round(p[3], 1),
        "mean px upper",
        len(wall),
        norm(diff, axis=1).mean().round(2),
        "entry",
        len(door),
        norm(check, axis=1).mean().round(2),
        "sign dx dy",
        sign.round(2),
        "dx per metre (across, depth)",
        ((images[1:, 0] - images[0, 0]) * 10).round(2),
    )


if __name__ == "__main__":
    for name in survey:
        report(name, upper(name))
    for i in range(3):
        report("elev", elevated(i))
