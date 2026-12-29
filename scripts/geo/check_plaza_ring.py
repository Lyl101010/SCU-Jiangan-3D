"""Measure the annular paving in the SCU aerial and in a plazaRing render.

Pass the original 740 x 462 teaching-block crop with --aerial. It is not
distributed. With --render pass a landscape image from the fixed plazaRing
camera, with no interface. No pixels or textures are exported.
"""
import argparse
import json
from pathlib import Path

import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter1d, map_coordinates

ROOT = Path(__file__).resolve().parents[2]


def lawn():
    """Match the signed polygon centroid used by knowledgePlaza."""
    layout = json.loads((ROOT / "public/data/layout.json").read_text())
    grass = next(a for a in layout["areas"] if a["id"] == "grass-circle")
    p = np.array(grass["plan"][0])
    q = np.roll(p, -1, axis=0)
    cross = p[:, 0] * q[:, 1] - p[:, 1] * q[:, 0]
    c = np.sum((p + q) * cross[:, None], axis=0) / (3 * cross.sum())
    return c, np.linalg.norm(p-c, axis=1).mean()


def survey(rgb):
    # Avoid the cars at the ends. Detect the curved lawn edge in each
    # column. The central shrub near (222, 2) is only an approximate pole.
    x = np.arange(130, 310)
    field = rgb[:75, x]
    green = ((field[:, :, 1] - field[:, :, 0] > 7) &
             (field[:, :, 1] - field[:, :, 2] > 25))
    if not green.any(axis=0).all():
        raise ValueError("Lawn edge missing")
    edge = 74 - np.argmax(green[::-1], axis=0)
    y = gaussian_filter1d(edge.astype(float), 2.4) + .5
    pole = np.array([222., 2.])
    spoke = np.array([x, y])-pole[:, None]

    def project(k):
        return pole[:, None, None] + spoke[:, None, :] * k[None, :, None]

    return project


def render(width, height, *, turf=False):
    # Rectify model pixels with the actual lens. Approximate the scale of
    # the source crop along the visible arc. The pole-to-edge image ratios
    # of an oblique photograph are not physical radius ratios.
    center, radius = lawn()
    eye, aim = np.array([-125., 74., 176.]), np.array([-24., 0., 97.])
    f = (aim-eye) / np.linalg.norm(aim-eye)
    r = np.cross(f, [0., 1., 0.])
    r /= np.linalg.norm(r)
    up = np.cross(r, f)
    angle = np.arctan2(eye[2]-center[1], eye[0]-center[0]) + (np.arange(180)-90)/112
    if turf:
        angle = np.arange(240)*np.pi/120.
    focal = height / 2 / np.tan(np.deg2rad(24))

    def project(k):
        # 1.37 and 1.62 on the photo straddle the pale course and
        # the far side of the roadway. Interpolate for local comparisons.
        d = np.interp(k, [1., 1.37, 1.62, 1.8], [0., 9.665, 15.5, 20.])
        if turf:
            d = k-radius  # physical radii in metres
        x = center[0]+(radius+d[:, None])*np.cos(angle)-eye[0]
        z = center[1]+(radius+d[:, None])*np.sin(angle)-eye[2]
        ray = np.stack([x, np.full_like(x, (.011 if turf else .055)-eye[1]), z], axis=-1)
        u = (ray@r)*focal/(ray@f) + width*.5 - .5
        v = height*.5 - .5 - (ray@up)*focal/(ray@f)
        if min(u.min(), v.min(), width-1-u.max(), height-1-v.max()) < 0:
            raise ValueError("Area outside render")
        return np.stack([u, v])

    return project


def correlation(a, b):
    return np.corrcoef(a.ravel(), b.ravel())[0, 1]


# Lags use the same projected arc columns and .01 radial steps as the
# original diagnostics. The crop is oblique and cannot fix slab dimensions.
ARC_LAGS = (1, 2, 3, 5, 8, 12)
RADIAL_LAGS = (2, 5, 7, 10, 13)
AERIAL = np.array([
    [.852, .526, .229, .009, -.087, -.225, .934, .770, .700, .667, .674],
    [.844, .522, .240, -.105, -.217, -.187, .932, .778, .701, .611, .565],
])


def pattern_profile(detail, ring, photo):
    arc = [correlation(detail[:, :-n], detail[:, n:]) for n in ARC_LAGS]
    radius = [correlation(detail[:-n], detail[n:]) for n in RADIAL_LAGS]
    error = np.abs(np.array(arc + radius) - AERIAL[ring])
    if photo:
        np.testing.assert_allclose(error, 0., atol=.001)
    print("  Arc profile", np.round(arc, 3), "radial", np.round(radius, 3))
    print("  Mean absolute difference along arc %.3f, radial %.3f" %
          (error[:len(arc)].mean(), error[len(arc):].mean()))


def assess(path, photo, pattern=False):
    with Image.open(path) as picture:
        if photo and picture.size != (740, 462):
            raise ValueError("Use the teaching-block crop")
        rgb = np.asarray(picture.convert("RGB"), dtype=float)
        place = survey(rgb) if photo else render(*picture.size)
    y = rgb @ [.213, .715, .072]

    def sample(ratios):
        return map_coordinates(y, place(ratios)[::-1], order=1)

    print(path.name)
    k = np.arange(.94, 1.761, .01)
    strips = sample(k)
    for lo in [0, 60, 120]:
        curve = np.median(strips[:, lo:lo+60], axis=1)
        peak = np.argmax(curve[32:52])+32
        print(f"  {lo:3d} to {lo+60:3d}  light line {k[peak]:.2f}  "
              f"Y inner {np.median(curve[24:35]):.1f}, peak {curve[peak]:.1f}, "
              f"outer {np.median(curve[52:64]):.1f}")

    def residual(data):
        return gaussian_filter1d(data, .7, axis=1)-gaussian_filter1d(data, 8, axis=1)

    # Same radial and tangential comparison in both halves. Blur removes
    # single-pixel grain. Subtract only slow variation along the arc.
    halves = []
    for lo, hi in [(1.14, 1.30), (1.44, 1.59)]:
        data = sample(np.arange(lo, hi, .01))[:, 22:-17]
        d = residual(data)
        radial = correlation(d[:-7], d[7:])
        tangent = correlation(d[:, :-8], d[:, 8:])
        rms = np.sqrt((d*d).mean())
        if pattern:
            pattern_profile(d, len(halves), photo)
        halves.append(d.mean(axis=0))
        print(f"  {lo}–{hi}  RMS {rms:.2f}  radial {radial:.3f}  arc {tangent:.3f}")
    print(f"  Inner vs outer {correlation(*halves):.3f}")


def kerb_colours(path, photo=False):
    """Sample the near, flat course without sampling the adjacent lanes."""
    with Image.open(path) as image:
        rgb = np.asarray(image.convert("RGB"), dtype=float)
        if photo:
            if image.size != (740, 462):
                raise ValueError("Use the teaching-block crop")
            # 2–6% beyond the visible grass radius in the oblique photograph.
            coords = survey(rgb)(np.arange(.94, 1.171, .01)[8:13])
        else:
            # Avoid the inner step, the outer edge and the central monument.
            offsets = np.arange(.40, 1.02, .10)
            coords = render(*image.size, turf=True)(lawn()[1] + offsets)[:, :, 65:121]
    return np.stack([map_coordinates(c, coords[::-1], order=1)
                     for c in rgb.transpose(2, 0, 1)], -1)


def kerb_comparison(series, check):
    """Measure colour drift while changing the actual rendering path."""
    for sky in ("sunny", "overcast", "rain", "night", "golden"):
        still, moving = [kerb_colours(f"{series}-{sky}-{mode}.png")
                          for mode in ("still", "moving")]
        error = np.mean(np.abs(still-moving))
        median = np.median([still, moving], axis=(1, 2))
        print(f"{sky}  kerb RGB {median[0].round(1)} / {median[1].round(1)}  "
              f"mean absolute change {error:.2f}")
        if check and error > 6.0:
            raise ValueError(f"{sky} colour jump on island kerb")
        if check and sky == "sunny" and np.max(np.abs(median-[64., 71., 71.])) > 12.:
            raise ValueError("Unexpected sunny kerb colour")


def grass_comparison(series, check):
    """Avoid the curb and central ornaments. Compare identical ground points."""
    grid = render(900, 600, turf=True)(np.arange(7., 26., .25))[::-1]

    def read(label):
        with Image.open(f"{series}-{label}.png") as picture:
            if picture.size != (900, 600):
                raise ValueError("Use the plazaRing diagnostic at 900 x 600")
            rgb = np.asarray(picture.convert("RGB"), float)
            return np.stack([map_coordinates(channel, grid, order=1)
                             for channel in rgb.transpose(2, 0, 1)], axis=-1)

    for sky in ("sunny", "overcast", "rain", "night"):
        a, b = [read(f"{sky}-{mode}") for mode in ("still", "moving")]
        error = np.mean(np.abs(a-b))
        light = [.213, .715, .072]
        first, second = a@light, b@light
        shape = correlation(first, second)
        print(f"{sky}  lawn RGB change {error:.2f}  contrast {first.std():.2f} / "
              f"{second.std():.2f}  correlation {shape:.3f}")
        if check and not (error < 3 and shape > .85 and first.std() > .6):
            raise ValueError(f"{sky} grass loses colour or texture when moving")


def comparison(series, check):
    """Compare both LODs on the two sides of the stone circle."""
    coords = render(900, 600)
    sides = coords(np.r_[1.14:1.30:.004, 1.44:1.59:.004])
    line = coords(np.arange(1.325, 1.43, .005))[:, :, 25:-24]

    def read(label, grid):
        with Image.open(f"{series}-{label}.png") as picture:
            if picture.size != (900, 600):
                raise ValueError("Use the plazaRing diagnostic at 900 x 600")
            values = np.asarray(picture.convert("RGB"), float) @ [.213, .715, .072]
            return map_coordinates(values, grid[::-1], order=1)

    for sky in ("sunny", "overcast", "rain", "night"):
        a, b = [read(f"{sky}-{mode}", sides) for mode in ("still", "moving")]
        error = np.mean(np.abs(a-b))
        print(f"{sky}  still {np.median(a):.2f}  moving {np.median(b):.2f}  change {error:.2f}")
        if check and not error < 3:
            raise ValueError(f"{sky} road contrast changes when moving")

    for mode in ("still", "moving"):
        normal = read("sunny-"+mode, line)
        for case in ("near", "slide"):
            shot = read(f"sunny-{mode}-{case}", line)
            difference = np.mean(np.abs(normal-shot))
            low = np.percentile(shot.max(axis=0), 5)
            print(f"{mode}  {case}  change {difference:.2f}  5th percentile peak {low:.2f}")
            if check and (low < 120 or (case == "near" and difference > 1)):
                raise ValueError(f"Discontinuous {mode} line with {case}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--aerial", type=Path)
    parser.add_argument("--render", type=Path, nargs="*")
    parser.add_argument("--series", type=Path, help="Output prefix of tests/plazaRing.mjs with --stress")
    parser.add_argument("--kerb", type=Path, help="Check five skies on the dark rim of the lawn")
    parser.add_argument("--lawn", type=Path, help="Compare all four skies across the grass island")
    parser.add_argument("--check", action="store_true", help="Fail on contrast jumps or line loss in a series")
    parser.add_argument('--pattern', action='store_true', help='Report the radial and arc profiles')
    args = parser.parse_args()
    if args.check and not (args.series or args.lawn or args.kerb):
        parser.error("Use --check with --series, --lawn or --kerb")
    if not (args.aerial or args.render or args.series or args.lawn or args.kerb):
        parser.error("Supply --aerial, --render, --series, --lawn or --kerb")
    if args.kerb:
        kerb_comparison(args.kerb, args.check)
    if args.lawn:
        grass_comparison(args.lawn, args.check)
    if args.series:
        comparison(args.series, args.check)
    if args.aerial:
        assess(args.aerial, True, args.pattern)
        if args.pattern:
            area = kerb_colours(args.aerial, True)
            reference = np.median(area, axis=1).mean(axis=0)
            np.testing.assert_allclose(reference, [64., 71., 71.], rtol=0, atol=.51)
            print("  Kerb RGB", np.round(reference, 2))
    for name in args.render or []:
        assess(name, False, args.pattern)
