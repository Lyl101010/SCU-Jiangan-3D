"""Compare the repeating stone courses below the hall in three fixed views.

Accept a local photo or the same-size render. No warping or image export.
The scale relies on the model, the camera and the assumed lake elevation.
At the far bank weak or aliased peaks are NOT reliable dimensions.
"""
from argparse import ArgumentParser
from pathlib import Path

import numpy as np
from PIL import Image

# Project the outer wall face 0.222 m from each shore segment, at campus
# y=0.084 and y=-2.10. These are fixed to c217877, not re-fitted per trial.
# Each item gives x intervals (exclusive right), coping and waterline ends.
VIEWS = {
    'hallGlass': ((1000, 667), [
        ([(2, 168), (75, 168), (204, 227)],
         (-13.19, 470.15, 250.78, 459.13), (-16.06, 508.14, 249.83, 484.99)),
        ([(258, 295)],
         (250.78, 459.13, 331.44, 456.2), (249.83, 484.99, 330.87, 478.84))]),
    'hallBank': ((1382, 913), [
        ([(436, 535), (556, 590)],
         (394.44, 474.86, 661.13, 477.44), (394.37, 489.54, 661.06, 495.99)),
        ([(799, 864)],
         (726.66, 477.93, 873.66, 479.45), (726.6, 497.08, 873.61, 500.96)),
        ([(885, 939)],
         (873.66, 479.45, 947.13, 480.3), (873.61, 500.96, 947.08, 503.18))]),
    'hall': ((1024, 682), [
        ([(521, 568)],
         (458.73, 446.73, 649.19, 451.21), (458.69, 458.63, 649.31, 466.71)),
        ([(655, 666)],
         (649.19, 451.21, 700.11, 452), (649.31, 466.71, 700.27, 468.13)),
        ([(751, 797)],
         (700.11, 452, 810.32, 454.86), (700.27, 468.13, 810.61, 473.28)),
        ([(816, 860)],
         (810.32, 454.86, 865.36, 456.54), (810.61, 473.28, 865.73, 476.29))]),
}


def height(x, ends):
    a, b, c, d = ends
    return b + (d-b)*(x-a)/(c-a)


def courses(rgb, interval, upper, lower):
    x = np.arange(*interval)
    top, water = height(x, upper), height(x, lower)
    rows = np.arange(len(rgb))[:, None]
    depth = (rows-top)/(water-top)*2.184
    region = (depth > .032) & (depth < 1.88)
    strip = rgb[:, x]
    light = strip @ np.array([.213, .715, .072])
    means = (light*region).sum(0)/region.sum(0)
    signal = (light-means)[region]
    spread = ((light-means)**2*region).sum(0)/region.sum(0)
    # Estimate course spacing after removing vertical streaks. Compare
    # colours and column deviations as separate quantities.
    freq = np.arange(2.5, 6.5, .01)
    response = 2*abs(np.exp(2j*np.pi*freq[:, None]*depth[region]) @ signal)/len(signal)
    return [*strip[region].mean(0), means.std(), np.sqrt(spread.mean()),
            1/freq[response.argmax()], response.max()]


if __name__ == '__main__':
    cli = ArgumentParser(description=__doc__)
    cli.add_argument('view', choices=VIEWS)
    cli.add_argument('images', nargs='+', type=Path)
    args = cli.parse_args()
    size, spans = VIEWS[args.view]
    for source in args.images:
        with Image.open(source) as image:
            if image.size != size:
                cli.error(f'{source} expected {size}, got {image.size}')
            pixels = np.asarray(image.convert('RGB'), dtype=float)
        print(source.name, 'x range, RGB, horizontal/vertical SD, pitch (m), amplitude')
        for ranges, cap, base in spans:
            for limits in ranges:
                result = courses(pixels, limits, cap, base)
                print(limits, *[round(float(v), 3 if j == 5 else 1)
                                for j, v in enumerate(result)])
