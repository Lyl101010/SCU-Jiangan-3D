"""Describe the daylight colour gradient on the Mingyuan link.

Supply one or more model screenshots in the mingyuanPhoto framing.
--plaza uses the other fitted orientation. --study reads a local reference
with the original viewport. Returns only numbers; never writes image data.
No reference image is bundled or needed to measure the generated frames.
"""
from argparse import ArgumentParser
from pathlib import Path
from PIL import Image
import numpy as np
from fit_skyway import study, centre, focal, camera, eye


def summarise(path, index, reference):
    rgb = np.asarray(Image.open(path).convert('RGB'))
    height, width, _ = rgb.shape
    if reference:
        if (width, height) != (1610, 1080):
            raise ValueError('Expected the original study viewport')
    elif abs(width / height - 970 / 650) > .013:
        raise ValueError('Match the framing of the two SCU views')
    view = camera(study['views'][index])
    print(Path(path).name)
    # Sample the same vertical strips within each panel, including the
    # window behind the front one. Adjacent subpixel samples can share a
    # colour. Only use the median to compare broad trends, not materials.
    for label, a, b, y0, y1, z in [
        ('west', -18.28, -12, 5.62, 7.57, -6.56),
        ('middle', -12, -7.13, 5.62, 7.57, -6.56),
        ('east', -7.13, -3.21, 5.62, 7.57, -6.56),
        ('hall', .4, 7.48, 4.5, 5.88, -.09)
    ]:
        u, y = np.meshgrid(np.arange(a, b, .031), np.arange(y0, y1, .031))
        points = np.column_stack([u.ravel(), y.ravel(), np.full(u.size, z)])
        if label != 'hall':
            gaps = np.abs(((points[:, 0] + 18.45) / 1.76 + .5) % 1 - .5)
            points = points[(gaps > .117) & (np.abs(points[:, 1] - 6.54) > .13)]
        p = (points - eye) @ view
        xy = p[:, :2] / p[:, 2:]
        pixels = centre + focal * xy if reference else np.array([width, height]) / 2 + height / 864 * focal * xy
        x, y = np.floor(pixels).astype(int).T
        if not np.all((x >= 0) & (x < width) & (y >= 0) & (y < height)):
            raise ValueError('Region outside the supplied view')
        values = rgb[y, x].astype(float)
        med = np.median(values, axis=0)
        print(label, 'RGB', *med.round().astype(int), 'G-B', int(np.median(values[:, 1] - values[:, 2])))


if __name__ == '__main__':
    parser = ArgumentParser(description=__doc__)
    parser.add_argument('screens', nargs='*')
    parser.add_argument('--study', type=Path)
    parser.add_argument('--plaza', action='store_true')
    args = parser.parse_args()
    if not args.screens and not args.study:
        parser.error('supply a screenshot')
    if args.study:
        summarise(args.study, int(args.plaza), True)
    for image in args.screens:
        summarise(image, int(args.plaza), False)
