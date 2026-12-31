"""Wheel contact and shadow continuity in the roadBlue diagnostic.

Use the unchanged 1056 x 676 lens. Both images are rendered by Three.js.
The narrow band is road under the blue car between the tyres. The wider
one includes contact at both tyres. Compare against road in front of it
to catch missing shadows even if they vanish from both motion states.
"""
import argparse

import numpy as np

from check_drive_detail import read

SKIES = 'sunny,overcast,rain,night,golden,dawn,dusk,afternoon'


def check(prefix, sky):
    fixed, moving = (read(prefix, f'{sky}-{v}') for v in ('still', 'moving'))
    delta = abs(fixed-moving)
    middle = np.s_[427:435, 389:511]
    road = np.s_[455:466, 389:511]
    under = delta[middle].mean()
    full = delta[426:442, 285:634].mean()
    ratio = [image[middle].mean()/image[road].mean() for image in (fixed, moving)]
    print(sky, f'under {under:.2f} tyres {full:.2f} relative {ratio[0]:.2f} {ratio[1]:.2f}')
    if not (under < 9 and full < 7):
        raise ValueError(f'{sky} motion step on asphalt')
    if sky in ('sunny', 'night') and not (.15 < min(ratio) and max(ratio) < .81):
        raise ValueError(f'{sky} missing or crushed contact shadow')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('prefix')
    parser.add_argument('--weather', default=SKIES)
    args = parser.parse_args()
    for name in args.weather.split(','):
        check(args.prefix, name)
