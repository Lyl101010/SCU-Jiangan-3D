"""Check the whitewashed trunks under Qiming's two rows of lights.

node tests/grove-view.mjs lamps wingBollard avenue night
python scripts/geo/check_ginkgo_lamps.py lamps
"""
from argparse import ArgumentParser
import numpy as np
from check_avenue import ROOT, read

# The fourth specimen switches to a card during a gesture. The first
# three remain fully modelled. Only the first one also has a bark sample.
PATCHES = [(189, 378, 270, 510), (480, 353, 518, 416),
           (578, 344, 613, 387), (642, 342, 665, 363), (192, 285, 273, 344)]


def check(tag, season):
    a, b, screen = (read(ROOT / f"{tag}-wingBollard-{mode}-{season}.png")
                    for mode in ("full", "fast", "screen"))
    changes = []
    for i, (x, y, r, h) in enumerate(PATCHES):
        crop = np.s_[y:h, x:r]
        mask = (a[crop][:, :, 3] > 220) & (b[crop][:, :, 3] > 220)
        rgb = np.stack([frame[crop][mask, :3] for frame in [a, screen]])
        assert rgb.shape[1] > 48, (i, rgb.shape)
        # An encoded-RGB luma proxy, not radiance or lux.
        levels = rgb @ np.array([.2126, .7152, .0722])
        med = np.median(levels, axis=1)
        delta = np.abs(np.diff(med))[0]
        changes.append(delta)
        print(season, i + 1, rgb.shape[1], med.round(1).tolist(),
              "delta", round(float(delta), 1))
        assert delta < (19 if i == 3 else 9)
        if i < 4:
            assert med.min() > 49 and med.max() < 154
        else:
            assert 6 < med.min() and med.max() < 60
    return np.max(changes)


if __name__ == "__main__":
    parser = ArgumentParser()
    parser.add_argument("tag")
    args = parser.parse_args()
    maximum = max(check(args.tag, season) for season in ("summer", "autumn"))
    print("Maximum change", round(float(maximum), 1))
