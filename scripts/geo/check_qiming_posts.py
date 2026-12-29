"""Check the Qiming post shadows using rendered paving without the cabinets.

Run npm test for the current geometry, then tests/plazaRing.mjs with
--view=qimingEnd --detail --side-step. The input is a path prefix such as
artifacts/post. A second, optional prefix refers to the same run before
adding the post shadows. No calibration photograph or network access.
"""
import argparse
import json
from pathlib import Path

import numpy as np
from PIL import Image
from scipy.ndimage import map_coordinates

from plaza_lens import PlazaLens, VIEWS


def targets(model):
    # Independent projection in world space. The first two posts meet the
    # wall before a full cross section would hit the paving.
    spots = np.array([p["centre"] for p in model["feet"][2:]])
    light = np.array(model["light"])
    down = -light[[0, 2]]/light[1]
    normal = np.array([-down[1], down[0]])/np.linalg.norm(down)
    lateral = np.linspace(-.18, .18, 37)
    heights = np.linspace(.32, 1.31, 47)
    delta = down*heights[:, None, None] + normal*lateral[:, None]
    # Two circles clear of the square footing itself.
    angles = np.arange(64)*np.pi/32
    rings = np.stack([np.cos(angles), np.sin(angles)], axis=1)
    around = rings*np.array([.124, .312])[:, None, None]
    return tuple(np.insert(spots[:, None, None, :]+grid, 1, model["floor"], axis=-1)
                 for grid in (delta, around))


def sample(prefix, name, target):
    path = Path(str(prefix)+"-"+name+".png")
    with Image.open(path) as image:
        if image.size != (1024, 682):
            raise ValueError(f"Expected 1024 x 682 for {path}")
        y = np.array(image.convert("RGB")) @ [.2126, .7152, .0722]
    camera = PlazaLens("posts", 1024, 682)
    if name.endswith("-slide"):
        camera.eye[0] += .18
    for points in target:
        screen = camera.project(points-camera.eye)
        ij = np.moveaxis(screen[..., ::-1]-.5, -1, 0)
        values = map_coordinates(y, ij, order=1, cval=np.nan)
        if not np.isfinite(values).all():
            raise ValueError(f"Test points out of view for {path}")
        yield values


def inspect(args, name, target):
    section, rings = sample(args.prefix, name, target)
    profile = section.mean(1)
    centre = profile[:, 17:20].mean(1)
    sides = np.hstack([profile[:, 2:8], profile[:, -8:-2]]).mean(1)
    contrast = sides-centre
    offset = profile.argmin(1)-18
    sunny = name.startswith("sunny-")
    if sunny:
        print(name, "difference", contrast.round(1), "darkest point (cm)", offset)
        if args.check:
            assert contrast.min() > 10, name
            assert np.abs(offset).max() <= 5, name

    if not args.baseline:
        return
    original, plain = sample(args.baseline, name, target)
    dark = (original-section).mean(1)
    contact = (plain-rings).mean(2)
    change = dark[:, 17:20].mean(1)
    error = np.abs(dark.argmax(1)-18).max()
    flank = np.abs(dark[:, [2, 3, 4, 32, 33, 34]]).max()
    print(name, "contact", contact.mean(0).round(1), "shadow", change.round(1),
          "max offset (cm)" if sunny else "other sky", error if sunny else "-")
    if args.check:
        assert contact[:, 0].min() > 7 and np.abs(contact[:, 1]).max() < 4, name
        if sunny:
            assert change.min() > 10 and error <= 2 and flank < 2., name
        else:
            assert np.abs(dark).max() < 1., name


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("prefix", type=Path)
    parser.add_argument("--baseline", type=Path)
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    file = Path(__file__).resolve().parents[2]/"artifacts/qiming-posts.json"
    model = json.loads(file.read_text())
    view = model["view"]
    VIEWS["posts"] = view["eye"], view["aim"], view["fov"]
    target = targets(model)
    for mode in ("still", "moving"):
        for step in ("", "-slide"):
            inspect(args, f"sunny-{mode}{step}", target)
        if args.baseline:
            for sky in ("overcast", "rain", "night", "dawn", "afternoon", "golden", "dusk"):
                inspect(args, sky+"-"+mode, target)


if __name__ == "__main__":
    main()
