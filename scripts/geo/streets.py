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
    if key == 'w604464169':
        return 6, False
    return (11 if key in WIDE else WIDTHS.get(role, 8.8)), side
