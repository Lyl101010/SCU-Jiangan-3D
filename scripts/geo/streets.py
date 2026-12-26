"""Illustrative public surfaces shared by layout generation and checks."""

WIDTHS = {'primary': 13, 'secondary': 11, 'tertiary': 12.4, 'unclassified': 7,
          'service': 5, 'footway': 3.2, 'pedestrian': 5.2, 'path': 3,
          'living_street': 6.4}
WIDE = {'w484339152','w484339161','w484339153','w604437738','w604437739'}


def surface_spec(key, tags):
    role = tags['highway']
    side = role in ('footway','path','steps','pedestrian','cycleway')
    if key == 'w1490039901' and tags.get('motor_vehicle') == 'no' and tags.get('foot') == 'yes':
        return 5, True
    if key == 'w599652562':
        return 5.6, False
    if key == 'w484339172':
        return 5.4, False
    if key == 'w604464169':
        return 6, False
    return (11 if key in WIDE else WIDTHS.get(role, 8.8)), side


def surface_line(key, line):
    """Keep the archived centre line intact. Only the local depiction
    bends around two large arch roofs near the river (WEST_HALLS.md)."""
    if key != 'w484339172':
        return line
    a, b, *rest = list(line.coords)
    assert abs(a[0]+470.97) < .10 and abs(b[1]+489.41) < .10
    return type(line)([a, (-455.58, -578.11), (-435.60, -505.82), b, *rest])


# Rendering only. Retain the original lines and their traffic tags in the
# source archive. The short pedestrian axes indicate open pavement, not
# verified routes across the buildings. See docs/MARKET.md.
MARKET = 'w604500132'
SOUTH_GATE = 'w953475813'


def sections(key, line, width, side):
    """Yield (suffix, line, width, pedestrian, already paved)."""
    if key == MARKET:
        points = list(line.coords)
        a, centre, b = points[4:7]
        assert len(points) == 8 and abs(a[0]+771.18) < .05 and abs(centre[1]-423.75) < .05 and abs(b[0]+713.07) < .05
        # Keep the main road endpoints. Leave a gap at BOTH shared walls.
        yield '', type(line)(points[:5]), 7.2, False, False
        yield '-court-n', type(line)([a, (-752.14, 406.21)]), 4.8, True, False
        yield '-brick', type(line)([(-743.57, 417.91), centre, (-732.54, 428.76)]), 3.2, True, True
        yield '-court-s', type(line)([(-725.88, 437.17), (-719.06, 446.68), b]), 3.4, True, False
        yield '-south', type(line)(points[6:]), 7.2, False, False
    elif key == SOUTH_GATE:
        a = line.coords[0]
        assert abs(a[0]-35.05) < .05 and abs(a[1]-447.79) < .05
        # Four approaches across the existing forecourt end just inside
        # the campus. They do not approach or cross the planter on axis.
        # The outer openings narrow at the card readers. As for the
        # inner pair, record the usable corridor, not the masonry span.
        for i, points in enumerate([
            [(28.06, 452.15), (23.72, 455.82), (24.93, 460.67)],
            [(30.23, 451.61), (27.34, 454.91), (28.55, 459.76)],
            [(40.73, 448.99), (44.84, 450.54), (46.05, 455.39)],
            [(42.90, 448.44), (48.46, 449.63), (49.67, 454.48)],
        ]):
            yield f'-pass-{i+1}', type(line)([a, *points]), 1.25, True, True

        def gate(u, v):
            return (37.42+.9701425*u+.2425356*v, 458.06+.9701425*v-.2425356*u)
        for s in (-1, 1):
            points = [gate(16.6*s, 7), gate(16.6*s, 15), gate(4*s, 26), gate(0, 31), gate(0, 35)]
            yield '-west' if s < 0 else '-east', type(line)(points), 4.5, False, False
    else:
        yield '', line, width, side, False


# Short paths from the service building door axes to gaps in the tree row.
# The first and last few centimetres are trimmed by the shared surface masks.
GROVE_LINKS = (
    [(393.92, 226.87), (389.45, 216.55), (384.2, 210.87)],
    [(416.74, 212.54), (409, 201.9), (404.19, 195.84)],
)

# Estimated apron links between the six low roofs and existing campus ways.
# Keep the north pair on the inside of the boundary. Its nearer road to
# the north is outside the campus. No off-site connections are inferred.
LOW_LINKS = {
    'e-nw-hall': [(-1108.24, -232.12), (-1110, -214.3), (-1109.37, -208.14)],
    'e-nw-a': [(-909.87, -479.83), (-909.21, -476.58), (-929.26, -472.53), (-927.15, -462.12), (-924.89, -452.32), (-922.23, -448.19), (-921.77, -442.76)],
    'e-nw-b': [(-905.19, -455.7), (-902.9, -443.5)],
    'e-west-a': [(-1059.18, 422.19), (-1064.2, 395.95)],
    'e-west-b': [(-1036.94, 418.72), (-1034.7, 399.7), (-1036.4, 391.2)],
    'e-west-services': [(-954.18, -64.97), (-958.8, -87.87)],
}
