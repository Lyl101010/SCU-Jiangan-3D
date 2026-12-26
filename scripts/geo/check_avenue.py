"""Compare the registered avenue and its two rendering paths.

node tests/grove-view.mjs trees wingAutumn,wingFoyer avenue sunny
python scripts/geo/check_avenue.py trees [--photo path-to-private-35570.jpg]
Only summary numbers are printed. The input photograph is optional.
"""
from argparse import ArgumentParser
from pathlib import Path

import numpy as np
from PIL import Image

REGIONS = ((33, 95, 151, 338), (160, 113, 261, 345), (182, 347, 306, 491), (262, 242, 302, 361))
ROOT = Path(__file__).resolve().parents[2] / "artifacts"


def read(path):
    with Image.open(path) as image:
        assert image.size == (1024, 731), path
        return np.asarray(image.convert("RGBA"), dtype=float)


def patches(image, name):
    """Warm-sector hue proxy in encoded RGB. No white balance correction.

    Limit to pixels where red and green exceed blue, excluding the blue
    glazing and bright sky. Shaded branches can remain in the samples.
    """
    result = []
    edges = []
    for x0, y0, x1, y1 in REGIONS:
        light = image[y0:y1, x0:x1, :3] @ np.array([.2126, .7152, .0722])
        edges.append(np.abs(np.diff(light, axis=1)).mean())
        q = image[y0:y1, x0:x1, :3].reshape(-1, 3)
        q = q[(q[:, 1] > q[:, 2] * 1.02) & (q[:, 0] > q[:, 2] * 1.05)]
        assert len(q) >= .71 * (x1 - x0) * (y1 - y0), (name, x0, y0)
        hue = 60 * (q[:, 1] - q[:, 2]) / (q[:, 0] - q[:, 2])
        saturation = 1 - q[:, 2] / q[:, 0]
        result.append([*q.mean(0), np.median(hue), np.median(saturation)])
    meter = np.asarray(result)
    print(name, "RGB mean", meter[:, :3].round().astype(int).tolist(),
          "hue", meter[:, 3].round(1).tolist(), "saturation", meter[:, 4].round(2).tolist())
    print(name, "mean horizontal difference", np.round(edges, 1).tolist())
    if name == "rest":
        # A blurred 400-pixel side view scored 6.2 at the nearest patch.
        # Test small details as well as hue. Retain the original colour checks.
        assert min(edges) > 9.0 and max(edges) < 22.
    return meter


def trunks(image, name):
    """Paint samples from 35570. Edges overlap the background in the
    photo. Only the render exposes alpha for masking it out."""
    areas = [(20, 619, 45, 696), (75, 616, 92, 668), (116, 613, 130, 658)]
    values = []
    for x0, y0, x1, y1 in areas:
        box = image[y0:y1, x0:x1]
        c = box[box[:, :, 3] > 200, :3]
        assert len(c) > 240
        values.append([*np.median(c, axis=0), *np.percentile(c[:, 1], [10, 90])])
    colours = np.array(values)
    print(name, "low trunk RGB median and green p10/p90",
          colours.round().astype(int).tolist())
    if name == "rest":
        assert np.all((colours[:, 1] > 33) & (colours[:, 1] < 101))
        assert np.all(colours[:, 0] > colours[:, 2] + 18)
        assert np.all(colours[:, 4] - colours[:, 3] > 28)


def compare(tag, view, season):
    still, moving, screen = (read(ROOT / f"{tag}-{view}-{mode}-{season}.png")
                             for mode in ("full", "fast", "screen"))
    # The fast pass is also drawn once on transparent canvas to compare
    # silhouettes before the motion filter. The actual target has alpha 1.
    a, b = still[:, :, 3] > 200, moving[:, :, 3] > 200
    iou = (a & b).sum() / (a | b).sum()
    mask = a & b
    means = [image[mask, :3].mean(0) for image in (still, screen)]
    delta = np.abs(means[0] - means[1]).max()
    print(view, season, "overlap", round(float(iou), 4), "max channel shift", round(float(delta), 2))
    assert iou > .97 and delta < 5
    if view == "wingAutumn":
        if season == "autumn":
            trunks(still, "rest")
            x, y = patches(still, "rest"), patches(screen, "moving")
            assert np.max(np.abs(x[:, :3] - y[:, :3])) < 6
            for z in (x, y):
                assert np.all((z[:, 3] > 39) & (z[:, 3] < 61) & (z[:, 4] > .78))
        else:
            for image in (still, screen):
                q = image[:500, :335, :3][mask[:500, :335]]
                assert np.mean(q[:, 1] > q[:, 0] + 3) > .72
    return still


if __name__ == "__main__":
    parser = ArgumentParser()
    parser.add_argument("tag")
    parser.add_argument("--photo", type=Path)
    args = parser.parse_args()
    if args.photo:
        photo = read(args.photo)
        patches(photo, "photo")
        trunks(photo, "photo")
    for view in ("wingAutumn", "wingFoyer"):
        summer, fall = (compare(args.tag, view, season) for season in ("summer", "autumn"))
        if view == "wingAutumn":
            # No season tint on the painted feet of the visible row.
            assert np.abs(summer[575:, :260] - fall[575:, :260]).max() <= 1  # 8-bit rounding
