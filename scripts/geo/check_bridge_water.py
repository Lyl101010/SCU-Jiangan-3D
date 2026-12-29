"""Summer lake diagnostics at the fitted SCU 1700 bridgePhoto lens.

Measure the south edge of the bridge in metres and the fine-scale pattern
on the adjacent water in image coordinates. The spectrum describes a
rendered image, not the physical frequency distribution of the real lake.
No source image, pixel mask or spectrum is needed by the web application.
"""
from argparse import ArgumentParser
from pathlib import Path

import numpy as np
from PIL import Image

from plaza_lens import PlazaLens


# Three lengths along the south promenade, measured from Knowledge Square.
# Reject areas beside the island, pier at the landing and cropped image edges.
SPANS = ((10, 29), (32, 52), (54, 77))
# Median RGB at offsets [0, .5), [.5, 1), ... [2.5, 3) m from the outside face.
EDGE = np.array([
    [[44, 65, 27], [46, 67, 28], [50, 73, 40], [64, 94, 93], [62, 103, 117], [60, 106, 123]],
    [[43, 65, 30], [48, 70, 33], [50, 73, 41], [67, 102, 106], [66, 120, 148], [67, 129, 165]],
    [[40, 60, 34], [48, 70, 39], [49, 71, 42], [64, 99, 104], [71, 127, 163], [74, 137, 174]],
])
# Three south windows, then a control on the opposite side of the bridge.
BOXES = ((18, 548, 146, 644), (138, 576, 234, 664), (24, 459, 120, 523), (653, 451, 781, 483))
# Band-limited luma RMS, top 20 bins (%), second and fourth directional
# moments, maximum and RMS spatial correlation 3 to 12 pixels from zero.
PATTERN = np.array([
    [10.618, 7.770, .595, .014, .326, .089],
    [7.516, 7.919, .591, .017, .279, .084],
    [4.706, 6.019, .410, .161, .122, .040],
    [2.012, 10.054, .370, .265, .151, .050],
])


def windows():
    lens = PlazaLens("bridgePhoto", 1024, 682)
    yy, xx = np.mgrid[354:682, 0:431]
    # Lake plane from core/elevation.ts and bridge frame from model/axialPlan.ts.
    q = lens.point(np.stack([xx+.5, yy+.5], -1), -2.1)
    dx, dz = q[..., 0]+121.7, q[..., 2]-184.3
    distance = (dz-4*dx)/np.sqrt(17.)
    outward = (dx+4*dz)/np.sqrt(17.)-13.8
    result = []
    for a, b in SPANS:
        for lo in np.arange(0., 3., .5):
            keep = (distance > a) & (distance < b) & (outward >= lo) & (outward < lo+.5)
            if np.count_nonzero(keep) < 180:
                raise ValueError("Insufficient visible south edge")
            result.append((yy[keep], xx[keep]))
    return result


def spectrum(rgb):
    """Remove slowly varying sky colour, then inspect short, repeated ridges."""
    luma = rgb @ [.2126, .7152, .0722]
    m, n = luma.shape
    row, col = np.mgrid[:m, :n]
    u, v = col-n*.5, row-m*.5
    basis = np.stack([u, v, np.ones_like(luma), u*v, u*u, v*v], axis=-1)
    fit = np.linalg.lstsq(basis.reshape(-1, 6), luma.ravel(), rcond=None)[0]
    taper = np.outer(np.hanning(m), np.hanning(n))
    power = np.abs(np.fft.fft2((luma-basis@fit)*taper))**2
    x, y = np.meshgrid(np.fft.fftfreq(n), np.fft.fftfreq(m))
    radius = np.hypot(x, y)
    power *= (radius > .103) & (radius < .48)
    total = power.sum()
    if total < 1e-6:
        raise ValueError("No resolved waves")
    rms = np.sqrt(total/(m*n*np.sum(taper*taper)))
    share = np.sort(power.ravel())[-20:].sum()/total
    angle = np.arctan2(y, x)
    moments = [abs((np.exp(k*1j*angle)*power).sum())/total for k in (2, 4)]
    corr = np.fft.ifft2(power).real
    lag = np.hypot(x*n, y*m)
    band = corr[(lag > 3) & (lag < 12)]/corr[0, 0]
    return [rms, 100*share, *moments, np.max(np.abs(band)), np.sqrt(np.mean(band*band))]


def read(path, samples):
    with Image.open(path) as im:
        if im.size != (1024, 682):
            raise ValueError("Use bridgePhoto at 1024 × 682 without controls")
        image = np.asarray(im.convert('RGB'), dtype=float)
    edge = np.array([np.median(image[y, x], axis=0) for y, x in samples]).reshape(EDGE.shape)
    pattern = np.array([spectrum(image[y:b, x:a]) for x, y, a, b in BOXES])
    return edge, pattern


def check(path, gap, pattern):
    """Catch blue leakage, regular hatching and missing detail at this lens."""
    by_span = gap.mean(axis=(1, 2))
    near = pattern[:2].mean(axis=0)
    if gap.mean() >= 10 or by_span.max() >= 14:
        raise ValueError(f"{path}: out-of-range reflected colour at the bridge {by_span}")
    if not 6 < near[0] < 12:
        raise ValueError(f"{path}: missing or overemphasised near ripples {near[0]}")
    if near[1] >= 11 or near[3] >= .21 or near[5] >= .13:
        raise ValueError(f"{path}: visible repeating wave pattern {near}")


def main():
    parser = ArgumentParser(description=__doc__)
    parser.add_argument("frames", type=Path, nargs="+")
    parser.add_argument("--reference", type=Path, help="Local original SCU 1700")
    parser.add_argument("--details", action="store_true")
    parser.add_argument("--check", action="store_true", help="Require calibrated sunny summer bridge frames")
    args = parser.parse_args()
    samples = windows()
    if args.reference:
        edge, pattern = read(args.reference, samples)
        np.testing.assert_allclose(edge, EDGE, rtol=0, atol=.51)
        np.testing.assert_allclose(pattern, PATTERN, rtol=0, atol=.001)
    for path in args.frames:
        edge, pattern = read(path, samples)
        gap = np.abs(edge-EDGE)
        print(path.name, 'bank RGB MAE', round(gap.mean(), 2), 'by span', gap.mean(axis=(1, 2)).round(2))
        print('  near RMS / concentration % / direction 2,4 / repetition peak,RMS',
              pattern[:2].mean(axis=0).round(3))
        if args.details:
            for span, values in zip(SPANS, edge):
                print(span, values.round().astype(int).tolist())
            print(pattern.round(3))
        if args.check:
            check(path, gap, pattern)


if __name__ == "__main__":
    main()
