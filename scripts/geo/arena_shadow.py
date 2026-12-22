def arena_shadow(spec, ambient, sun, pixels):
    """Do not darken an entire line of paving under a free roof edge.

    Local u/y/v for roof details, world X/Y/Z for the exposed end pier.
    Use the same fixed light projection as wall_shade. The runtime shadow
    map supplies moving shadows and finer details at short range.
    """
    import math

    angle = spec['yaw']
    c, s = math.cos(angle), math.sin(angle)
    x0, z0 = spec['centre']

    def world(u, v):
        return [x0+u*c+v*s, z0+v*c-u*s]

    def translate(ring, h):
        return [[x-1.03*h, z-.21*h] for x, z in ring]

    def sides(base, top):
        for i in range(len(base)):
            sun.polygon(pixels([base[i-1], base[i], top[i], top[i-1]]), fill=50)

    def solid(ring, height):
        ambient.line(pixels([*ring, ring[0]]), fill=51, width=5, joint='curve')
        high = translate(ring, height)
        sides(ring, high)
        sun.polygon(pixels(high), fill=50)

    rx, rz = spec['radii']
    angles = [i*math.pi/72 for i in range(144)]
    hall = [world(rx*math.sin(a), rz*math.cos(a)) for a in angles]
    solid(hall, 14.98)
    sides(translate(hall, 18.27), translate(hall, 19.98))
    solid([world(*pt) for pt in spec['annex']], 18.27)
    stair = spec['stair']
    solid([world(stair[a], stair[b]) for a, b in [
        ('west', 'front'), ('east', 'front'), ('east', 'rear'), ('west', 'rear')]],
        stair['first']+7*stair['rise'])
    for u, v, w, d in spec['supports']:
        solid([world(u+du*w/2, v+dv*d/2) for du, dv in
               [(-1, -1), (-1, 1), (1, 1), (1, -1)]], 20.)

    def pier(which):
        x, _, a, b, w = spec['pier'][which]
        return [[x, a], [x, b], [x+w, b], [x+w, a]]

    foot = pier('base')
    ambient.line(pixels([*foot, foot[0]]), fill=51, width=3, joint='curve')
    sides(foot, translate(pier('head'), spec['pier']['head'][1]))

    def wing(depth):
        return [translate([world(u, v)], h-depth)[0] for u, h, v in spec['tips']]

    roof = wing(0.)
    sun.polygon(pixels(roof), fill=50)
    sides(roof, wing(spec['depth']))
