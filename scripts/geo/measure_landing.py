"""Compare the plaza end of the bridge in SCU 35705 and 1700.

Input photographs are optional, local and unmodified. Pass two unlabelled
views in their native dimensions. Patches include cast shadows and people.
The samples describe screen colours, not measured albedo or slab size.
"""
import argparse
from pathlib import Path
import numpy as np
from PIL import Image

from plaza_lens import PlazaLens

# u (east), v (south), half-width of patch, median sRGB reference,
# rounded to the nearest level. Outer patches also see railing shadows.
EVENING = [
    (11.1, 5.65, 1.88, (165, 136, 88)),
    (8.4, 6.5, 1.65, (165, 140, 91)),
    (5.6, 8.4, 1.25, (158, 129, 86)),
    (10.6, -6.6, 2.12, (163, 136, 95)),
    (9.8, -9.5, 1.85, (168, 141, 96)),
    (6.45, 21.5, 1.73, (147, 110, 63)),
    (3.05, 23.1, 2.15, (111, 78, 46)),
]
DAY = [
    (3.7, -14.9, 1.42, (197, 202, 206)),
    (4.38, -17.45, 1.63, (195, 202, 206)),
    (3.93, -20.1, 1.17, (194, 201, 205)),
]
# Broader regions centered on uncluttered parts of the landing. Exclude
# the lake, diagonal beds and tree rings. May still include a passing shadow.
PITCH = [(11, 6, 2.35), (10, 6.1, 2.05), (8.5, 7.4, 2.35),
         (6, 7.4, 2.34), (9, -6.8, 2.5), (10, -8.5, 2.2)]


def project(cam, u, v):
    xyz = np.stack((-121.7 + (4*u+v)/np.sqrt(17), np.full_like(u, .056),
                    184.3 + (4*v-u)/np.sqrt(17)), axis=-1)
    return cam.project(xyz-cam.eye)


def sample(image, cam, u, v, radius, n):
    # Regular samples per metre on the *ground*, bilinear in the photograph.
    from scipy.ndimage import map_coordinates
    offsets = np.arange(-n, n) * (radius/n)
    a, b = np.meshgrid(offsets + v, offsets + u)
    p = project(cam, b, a)
    x, y = p[..., 0]-.5, p[..., 1]-.5
    return np.stack([map_coordinates(ch, [y, x], order=1, cval=np.nan)
                     for ch in image.transpose(2, 0, 1)], axis=-1)


def pitch(image, cam):
    from scipy.ndimage import gaussian_filter
    # Search coarse spacings along either bridge axis. Keep the two
    # directions independent. A tilted or shadowed row can bias the peak.
    rate = 30
    freq = np.arange(-512, 512) * rate/1024
    y, x = np.meshgrid(freq, freq)
    peaks = []
    for u, v, extent in PITCH:
        n = round(rate*extent)
        values = sample(image, cam, u, v, n/rate, n) @ [.21, .72, .07]
        assert np.isfinite(values).all()
        window = np.hanning(2*n)
        contrast = np.clip(values-gaussian_filter(values, .085*rate), -9, 9)
        tapered = contrast * np.outer(window, window)
        spectrum = abs(np.fft.fftshift(np.fft.fft2(tapered, (1024, 1024))))
        pair = []
        for main, side in ((x, y), (y, x)):
            band = (main > 1.12) & (main < 2.94) & (abs(side) < .25)
            peak = np.unravel_index((spectrum*band).argmax(), spectrum.shape)
            pair.append(1 / main[peak])
        print(f"u {u:.2f} v {v:.2f} peaks {pair[0]:.3f} {pair[1]:.3f}")
        peaks.append(pair)
    print("median intervals in m", np.median(peaks, axis=0).round(3))


def coverage(current, previous, spec):
    name, w, h, _ = spec
    with Image.open(previous) as a, Image.open(current) as b:
        assert a.size == b.size == (w, h)
        diff = np.asarray(a.convert("RGB")) != np.asarray(b.convert("RGB"))
    rows, cols = np.nonzero(diff.any(axis=2))
    assert len(cols), "the two frames are identical"
    pt = PlazaLens(name, w, h).point(np.c_[cols + .5, rows + .5], .056)
    x, z = pt[:, 0]+121.7, pt[:, 2]-184.3
    u, v = (4*x-z)/np.sqrt(17), (x+4*z)/np.sqrt(17)
    print(name, "changed", len(u), "u/v limits",
          np.round([u.min(), u.max(), v.min(), v.max()], 4))
    # Allow two centimetres for pixel interpolation and geometry precision.
    assert np.all((u >= -.02) & (u <= 14.13) & (v >= -35.02) & (v <= 33.14))


def measure(path, spec, spacing, reference, summary):
    name, w, h, patches = spec
    with Image.open(path) as source:
        assert source.size == (w, h), (source.size, w, h)
        image = np.asarray(source.convert("RGB"), dtype=np.float32)
    camera = PlazaLens(name, w, h)
    errors = []
    for u, v, extent, expected in patches:
        rgb = sample(image, camera, u, v, extent, 20)
        obs = np.nanmedian(rgb, axis=(0, 1))
        if not summary:
            print(f"u {u} v {v} measured", obs.round(1), "reference", expected)
        errors.append(abs(obs - expected))
    print(path.name, "mean absolute RGB error by channel", np.mean(errors, axis=0).round(2),
          "overall", round(float(np.mean(errors)), 2))
    if reference:
        assert np.max(errors) <= .51
    if spacing and name == "sun":
        pitch(image, camera)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("evening", type=Path, help="1000x667 sun@golden or SCU 35705")
    parser.add_argument("day", type=Path, help="1024x682 bridgePhoto or SCU 1700")
    parser.add_argument("--pitch", action="store_true")
    parser.add_argument("--reference", action="store_true", help="check photo readings")
    parser.add_argument("--summary", action="store_true")
    parser.add_argument("--previous", type=Path, nargs=2, metavar=("SUN", "DAY"),
                        help="two earlier ground-only frames, identical camera and settings")
    args = parser.parse_args()
    for file, spec in ((args.evening, ("sun", 1000, 667, EVENING)),
                       (args.day, ("bridgePhoto", 1024, 682, DAY))):
        measure(file, spec, args.pitch, args.reference, args.summary)
        if args.previous:
            coverage(file, args.previous[int(spec[0] == "bridgePhoto")], spec)
