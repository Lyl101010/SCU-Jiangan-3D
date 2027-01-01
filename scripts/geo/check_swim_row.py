"""Compare only coarse left-edge foliage coverage in the two pool views.

Measure locally supplied originals or isolated RGBA test renders. The
colour threshold may miss highlights, dark leaves and JPEG edges. Counts
are not estimates of forest density, tree count, species or precise sizes.
"""
import argparse

from PIL import Image
import numpy as np

from fit_aquatic import references


def profile(key, path):
    dims = tuple(references[key]['viewport'])
    with Image.open(path) as f:
        scale = f.width/f.height
        if abs(scale - dims[0]/dims[1]) > .008:
            raise ValueError('Use the uncropped view for '+key)
        im = np.array(f.convert('RGBA').resize(dims, Image.Resampling.LANCZOS), float)

    # Narrow the lower windows to keep the corner and portico out.
    bins = list(range(0, 721, 40)) if key == 'summer' else list(range(155, 376, 20))
    cover, edge, colours = [], [], []
    count = 0
    for y, end in zip(bins, bins[1:]):
        limit = (213 if y < 440 else 125 if y < 600 else 80) if key == 'summer' else 87
        patch = im[y:end, :limit]
        r, g, b, alpha = patch.transpose(2, 0, 1)
        mask = (alpha > 150) & (g-r > 4) & (g-b > 5) & (g < 171) & (r < 148)
        cover.append(round(100*mask.mean()))
        edge.append(round(np.percentile(np.where(mask)[1], 90)) if mask.any() else 0)
        colours.append(patch[:, :, :3][mask])
        count += mask.size
    pixels = np.vstack(colours)
    colour = np.median(pixels, 0).round().astype(int).tolist() if len(pixels) else []
    print(path, key, 'green pixels', len(pixels), '/', count, 'median RGB', colour)
    print('y0   ', *bins[:-1])
    print('pct  ', *cover)
    print('x90  ', *edge)
    return np.array(cover)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('key', choices=['summer', 'opening'])
    parser.add_argument('images', nargs='+')
    args = parser.parse_args()
    base = profile(args.key, args.images[0])
    for image in args.images[1:]:
        diff = profile(args.key, image) - base
        print('mean absolute difference (rounded percentage points)', round(abs(diff).mean(), 1))
