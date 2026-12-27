"""Back-project the open roof frame in SCU 17707 using the street camera.

All data here are scalar readings and hypotheses. The rendering check in
tests/eastEight.ts uses actual scene triangles rather than these equations.
"""
import json

import numpy as np

from check_east_project import WALLS, transfer
from fit_east_six import at_depth
from fit_east_towers import ROOT, TALL, solve

survey = json.loads((ROOT/'data/east-eight-roof.json').read_text())
assert (survey['building'], survey['edge']) == WALLS[-1]
assert np.array_equal(TALL, survey['size'])


def main():
    _, base = solve()
    _, scale = transfer(base, WALLS[-1])
    # The original front is the horizontal unit in the shared elevation.
    # Both height and distance from the wall are in physical model metres.
    def back(x, y, depth):
        return at_depth(base, (x, y), depth/scale) * [1, scale]

    def row(name, depth):
        return np.array([back(x, y, depth)[1] for x, y in survey[name]])

    def jamb(x, depth):
        # Sample just under the beam. The first left jamb is out of frame.
        return back(x, (x-225)*.826+9, depth)[0]

    print('Front length ratio', round(scale, 6))
    for shift in (-.25, 0, .25):
        near, far = .4+shift, -.08+shift
        top = row('edges', near)
        underside = row('lids', far)
        bays = [[jamb(l, near) if i else np.nan, jamb(r, far)]
                for i, (l, r) in enumerate(survey['openings'])]
        print('Near and far faces', round(near, 3), round(far, 3))
        print('Top and soffit, mean and spread',
              np.round([top.mean(), top.std(), underside.mean(), underside.std()], 3))
        print('Apertures in reference front units', np.round(bays, 2).tolist())

    # These bands stand in front of the perforated balcony divider.
    # Depth is uncertain in a single photograph. Report the two sides
    # separately to show their disagreement for each trial projection.
    for depth in (.9, 1.18, 1.45):
        rows = np.array([[back(x, y, depth)[1] for x, y in survey['cornice'][key]]
                         for key in ('top', 'base')])
        print('Cornice at', depth, 'm, left and right medians, spread, height',
              np.round([*np.median(rows[:, :7], axis=1),
                        *np.median(rows[:, 7:], axis=1),
                        *rows.std(axis=1), np.median(rows[0]-rows[1])], 3))

    # Horizontal caps above the six white balcony stacks and the centre
    # have very different silhouettes. Keep the latter at the roof edge.
    white = [i for i, (x, _) in enumerate(survey['lower']) if x < 305 or x > 350]
    centre = [i for i in range(len(survey['lower'])) if i not in white]
    print('Cap medians, white balcony front and centre at the rim',
          np.round([np.median(row('lower', 1.07)[white]),
                    np.median(row('lower', .0485)[centre])], 2))


if __name__ == '__main__':
    main()
