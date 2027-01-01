"""Read gallery bearings and compare repeated window sections.

Run with no images to back-project the recorded pixels in the campus
photo. With images, pass the original or complete 1920 x 600 sunny
researchPhoto captures. No source picture is downloaded or written.
"""
import argparse
from pathlib import Path
import numpy as np
from PIL import Image
from fit_research import camera, photo, point, preset, U, V


# Nominal planes in the model. One frontal photograph does not measure
# their depth. A positive offset is towards the viewer.
LAYERS = dict(recess=.26, guard=.26, soffitLamps=-1.64,
              back=-3.99, transoms=-3.99, doors=-3.99,
              right=-2.60, band=-2.60)


def surface(lens, samples, depth):
    rays = lens.direction(samples)
    origin = lens.eye - point(0., 0., 0.)
    distance = (depth-origin @ V)/(rays @ V)
    assert np.min(distance) > 0
    local = origin + rays*distance[:, None]
    return np.stack([local @ U, local[:, 1]], axis=-1)


def gallery():
    lens = camera(preset())
    marks = photo['gallery']
    count = 0
    for label, depth in LAYERS.items():
        pixels = np.asarray(marks[label])
        xy = surface(lens, pixels, depth)
        print(label, xy.round(2).tolist())
        count += len(pixels)
        # Round trip through the same off-centre, rolled camera.
        world = np.array([point(*p, depth) for p in xy])
        np.testing.assert_allclose(lens.project(world-lens.eye), pixels, atol=.001)
        if label in ('right', 'back'):
            line = xy[:-1] if label == 'back' else xy
            dx = np.diff(line[:, 0])
            print('bay width', dx.mean().round(3), 'm')
        # Sensitivity to a metre on either side of the assumed plane.
        offset = surface(lens, pixels, depth+1.)-xy
        print('change per m', np.abs(offset).max(axis=0).round(3))
    print('gallery marks', count)


def windows(data, rows):
    # First six complete groups. Each broad opening contributes its
    # two lights and each adjacent narrow one contributes one.
    strips = []
    for row in rows:
        for x, y in photo['bays'][row][:6]:
            for start, end in [(3, 8), (12, 17), (30, 35), (48, 53)]:
                strips.append(data[y-3:y+51, x+start:x+end].mean(axis=1))
    a = np.asarray(strips)
    # Compare against both nearby sides so a gentle lighting gradient
    # does not count as a bar. Partly open panes can alter individual
    # strips. The median avoids picking isolated bright or dark lights.
    score = np.median((a[:, :-6]+a[:, 6:])*.5-a[:, 3:-3], axis=0)
    result = []
    for left, right in [(0, 4), (10, 21), (26, 36)]:
        j = int(left+np.argmax(score[left:right]))
        result.append((j, round(float(score[j]), 1)))
    return len(strips), result


def light(path):
    with Image.open(path) as image:
        if image.size != (1920, 600):
            raise ValueError('Expected the complete 1920 x 600 banner')
        data = np.asarray(image.convert('RGB'), dtype=float) @ [.2126, .7152, .0722]
    print(path.name, 'strip count, (offset from reveal, local contrast)')
    for label, rows in [('top', [0]), ('middle', [1, 2, 3]), ('lower', [4, 5])]:
        n, result = windows(data, rows)
        print(label, n, result)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('files', type=Path, nargs='*')
    gallery()
    for path in parser.parse_args().files:
        light(path)
