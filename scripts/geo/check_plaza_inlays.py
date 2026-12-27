"""Compare pale double inlays with the nearby brown pavers of Knowledge Square.

The optional reference photographs stay outside the repository. No image
crops or textures are produced. Illumination and white balance differ, so use
relative lightness as a guide, not as a measurement of material albedo.
"""
import argparse
import json
from pathlib import Path

import numpy as np
from PIL import Image
from scipy.ndimage import map_coordinates

ROOT = Path(__file__).resolve().parents[2]
Y = np.array([.213, .715, .072])

# Endpoints read by hand in the campus aerial, the library front and
# the 35705 backlit view respectively. They indicate where to measure
# colour, not controls for changing the surveyed courses on the ground.
SHOTS = {
    (740, 462): [
        (57, 118, 153, 86), (34, 229, 165, 89), (113, 272, 178, 94),
        (132, 271, 250, 103), (216, 309, 258, 103), (221, 325, 321, 98),
        (312, 374, 324, 98), (322, 381, 383, 77), (399, 419, 387, 73),
        (403, 421, 460, 262)
    ],
    (1024, 682): [
        (333, 575, 693, 573), (332, 597, 697, 599),
        (748, 570, 1004, 568), (748, 599, 1004, 601)
    ],
    (1000, 667): [
        (731, 468, 959, 507), (731, 477, 959, 533),
        (649, 503, 959, 567), (649, 509, 959, 597),
        (574, 551, 937, 654), (574, 564, 796, 642)
    ]
}


def joints():
    """Project two short courses from the calibrated 1702 eye onto the inlay plane."""
    eye = np.array([-81.73, 2.15, 153.01])
    f = [-125.63, 14.81, 81.34]-eye
    f /= np.linalg.norm(f)
    right = np.cross(f, [0., 1., 0.])
    right /= np.linalg.norm(right)
    up = np.cross(right, f)
    focal = 341/np.tan(np.deg2rad(38.55/2))
    for name, x, start, end in [
        ("near", [491, 524, 556, 589, 623, 656, 690], 596.5, 598.),
        ("far", [367, 392, 418, 447, 469, 495, 519, 545, 567], 574., 572.)
    ]:
        u = np.array(x, float)
        v = start+(end-start)*(u-345)/(698-345)
        for shift in (0, -2, 2):
            rays = f+((u-511.5)[:, None]*right+(340.5-v-shift)[:, None]*up)/focal
            points = eye+rays*(.092-eye[1])/rays[:, 1, None]
            gaps = np.linalg.norm(np.diff(points, axis=0), axis=1)
            print(f"{name} with vertical shift {shift:+} px  {len(gaps)} gaps  "
                  f"median {np.median(gaps):.3f} m  mean {gaps.mean():.3f} m")


def inlays():
    layout = json.loads((ROOT / "public/data/layout.json").read_text())
    # Reorder the 20 stone strips by position in the bridge frame.
    deck = np.array([[1, .25], [-.25, 1]]) / np.sqrt(1.0625)
    origin = np.array([-121.7, 184.3])
    strips = []
    for area in layout["areas"]:
        if area["id"] != "zigzag":
            continue
        p = (np.array(area["plan"][0])-origin) @ deck
        # One end is clipped to the forecourt and has an extra corner.
        # Use both long edges, not the two vertices farthest along U.
        q = np.roll(p, -1, axis=0)
        rows = np.argsort(abs(q[:, 0]-p[:, 0]))[-2:]
        ends = np.stack([p[rows], q[rows]], axis=1)
        strips.append(np.mean([edge[edge[:, 0].argsort()] for edge in ends], axis=0))
    strips.sort(key=lambda row: row[0][1])
    pairs = np.array(strips).reshape(10, 2, 2, 2)
    separation = np.linalg.norm(pairs[:, 0] - pairs[:, 1], axis=-1)
    if np.max(abs(separation-.66)) > .05:
        raise ValueError("Recheck mapped stone pairs")
    return pairs.mean(1) @ deck.T + origin


def project(view, w, h):
    roll, shift = 0., (0., 0.)
    if view == "sun":
        eye, aim = [-77.6171, 22.4406, 197.8685], [-188.6231, 0., 129.5718]
        fov, roll, shift = 75.2297, np.deg2rad(1.7144), (-.0101938, .0591413)
    elif view == "front":
        eye, aim, fov = [-81.73, 2.15, 153.01], [-125.63, 14.81, 81.34], 38.55
    elif view == "home":
        if w/h < 1.5:
            raise ValueError("Use wide home, before adjusting the camera")
        eye, aim, fov = [-15., 66., 203.], [-204., 0., 91.], 55
    else:
        eye, aim, fov = [-125., 74., 176.], [-24., 0., 97.], 48
    f = np.subtract(aim, eye)
    f /= np.linalg.norm(f)
    right = np.cross(f, [0., 1., 0.])
    right /= np.linalg.norm(right)
    up = np.cross(right, f)
    right, up = right*np.cos(roll)+up*np.sin(roll), up*np.cos(roll)-right*np.sin(roll)
    focal = h*.5/np.tan(np.deg2rad(fov*.5))

    def convert(points):
        x, z = points[..., 0], points[..., 1]
        ray = np.stack([x, np.full_like(x, .092), z], axis=-1)-eye
        scale = focal/(ray@f)
        return np.stack([w*(.5+shift[0])+(ray@right)*scale-.5,
                         h*(.5+shift[1])-(ray@up)*scale-.5], axis=-1)
    return convert


def corresponding(view, w, h):
    """Measure each rendered strip at the same columns as its reference.
    A few metres between model and camera can put a far end behind the eye.
    Two points on the front part still determine each projected line."""
    if (w, h) != ((1000, 667) if view == "sun" else (1024, 682)):
        raise ValueError("Use the original image aspect and size")
    select = [2, 3, 4, 5, 6, 7] if view == "sun" else [2, 3, 2, 3]
    pairs = inlays()[select]
    transform = project(view, w, h)
    starts = transform(pairs[:, 0])
    stops = transform(pairs.mean(axis=1))
    du, dv = (stops-starts).T
    x = np.array(SHOTS[w, h])[:, ::2]
    y = starts[:, 1, None]+(x-starts[:, 0, None])*(dv/du)[:, None]
    return np.stack([x, y], axis=-1)


def sample(path, view):
    with Image.open(path) as image:
        w, h = image.size
        rgb = np.asarray(image.convert("RGB"), float)
    if view in ("source", "front", "sun"):
        strips = (np.array(SHOTS[w, h], float).reshape(-1, 2, 2)
                  if view == "source" else corresponding(view, w, h))
        convert = np.asarray
        d = np.arange(-12., 12.01, .1)
        core, left, right, n = 4., 8., 11.5, 14
        t = np.linspace(.21, .78, 120)
    else:
        strips, convert = inlays(), project(view, w, h)
        d = np.arange(-2., 2.01, .025)
        core, left, right, n = .45, 1.15, 1.82, 14
        t = np.linspace(.44, .91, 120) if view == "ring" else np.linspace(.12, .88, 120)
    records, samples = [], []
    for a, b in strips:
        normal = (a-b)[::-1]*[1., -1.]/np.linalg.norm(b-a)
        middle = a+(b-a)*t[:, None]
        xy = convert(middle[:, None, :]+d[:, None]*normal)
        valid = np.all((xy > 1) & (xy < [w-2, h-2]), axis=(1, 2))
        if valid.sum() < 9:
            continue
        rc = xy[valid, :, ::-1].transpose(2, 0, 1)
        frame = np.stack([map_coordinates(channel, rc, order=1)
                          for channel in rgb.transpose(2, 0, 1)], axis=-1)
        # Tangential median rejects moving people and isolated dark blocks.
        line = np.median(frame, axis=0)
        field = np.median(line[(abs(d) > left) & (abs(d) < right)], axis=0)
        centre = line[abs(d) < core]
        high = np.median(centre[np.argsort(centre@Y)[-n:]], axis=0)
        records.append([field@Y, high@Y, ((high-field)@Y)/max(field@Y, 1.), *field, *high])
        samples.append(frame[:, (abs(d) < core) | ((abs(d) > left) & (abs(d) < right))])
    if len(records) < min(8, len(strips)):
        raise ValueError("Too few visible strip pairs")
    bg, top, ratio, *channels = np.median(records, axis=0)
    print(f"{path.name} {len(records)} lines  pavers {bg:.1f}  inlays {top:.1f}  contrast {100*ratio:.1f}%")
    if view in ("sun", "front", "source"):
        print("  RGB medians", np.round(channels[:3], 1), "/", np.round(channels[3:], 1))
    return np.concatenate(samples), ratio


def compare(prefix, check):
    skies = ["sunny", "overcast", "rain", "night"]
    if Path(f"{prefix}-golden-still.png").exists():
        skies.append("golden")
    for weather in skies:
        (a, contrast), (b, _) = [sample(Path(f"{prefix}-{weather}-{mode}.png"), "ring")
                                  for mode in ("still", "moving")]
        error = np.mean(abs(a-b))
        print(f"{weather} mean channel change {error:.2f}")
        if check and not error < 4:
            raise ValueError(f"{weather} paving shifts while moving")
        if check and weather == "sunny" and not .3 < contrast < .6:
            raise ValueError("Check sunny stone contrast against photographs")


def compare_lens(prefix, view, check):
    sky = "golden" if view == "sun" else "sunny"
    lo, hi = (.19, .41) if view == "sun" else (.32, .65)
    (a, r), (b, t) = [sample(Path(f"{prefix}-{sky}-{mode}.png"), view)
                       for mode in ("still", "moving")]
    error = np.mean(abs(a-b))
    print(f"{sky} {view} mean channel change {error:.2f}")
    if check and not (lo < r < hi and lo < t < hi and error < 4):
        raise ValueError(f"Check contrast at the {view} viewpoint")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--joints", action="store_true", help="Project both rows of joints in 1702")
    parser.add_argument("--source", type=Path, nargs="+", help="Original photos at their recorded sizes")
    parser.add_argument("--sun", type=Path, help="Bare 1000 x 667 SCU 35705 viewpoint")
    parser.add_argument("--front", type=Path, help="Bare 1024 x 682 SCU 1702 viewpoint")
    parser.add_argument("--home", type=Path, help="Bare home at aspect ratio ≥1.5")
    parser.add_argument("--ring", type=Path, help="Bare plazaRing at its normal lens")
    parser.add_argument("--series", type=Path, help="Prefix from tests/plazaRing.mjs")
    parser.add_argument("--backlight", type=Path, help="Prefix from plazaRing.mjs golden --view=sun")
    parser.add_argument("--library", type=Path, help="Prefix from plazaRing.mjs sunny --view=library")
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    comparisons = args.series or args.backlight or args.library
    if args.check and not comparisons:
        parser.error("Use --check with --series, --backlight or --library")
    if not any((args.source, args.home, args.ring, comparisons, args.joints, args.sun, args.front)):
        parser.error("Specify a photo, render or series")
    if args.joints:
        joints()
    for path in args.source or ():
        sample(path, "source")
    for view in ("ring", "home", "sun", "front"):
        if getattr(args, view):
            sample(getattr(args, view), view)
    if args.series:
        compare(args.series, args.check)
    if args.backlight:
        compare_lens(args.backlight, "sun", args.check)
    if args.library:
        compare_lens(args.library, "front", args.check)
