"""Estimated exposed channel within the original river outline.

Leave the mapped boundary, islands, tributary and deck cuts untouched.
The corresponding inner ring is used by maps, grass slopes and navigation.
See docs/RIVER.md for the evidence and limitations of the offsets.
"""
from math import dist
import shapely as sh
import numpy as np

# Vertex numbers are local to the 2020-05-31 ring AFTER the centimetre
# snap in prepare.py. Keep a zero-width end at the northern tributary and
# near the south road. Vary the rest with the observed vegetation band.
controls = [
    (0,0),(2,0),(3,5.7),(5,7.6),(9,8.2),(12,7.9),(14,8.4),
    (17,10.1),(19,10.8),(21,12.1),(23,13.3),(24,13.2),(26,12),
    (30,9.7),(34,8.8),(38,9.4),(42,8.5),(45,7),(47,5.5),(49,0),
    (69,0),(71,6.7),(73,8.8),(77,9.2),(83,8.5),(89,9.1),(93,10.1),
    (95,10.9),(97,10.6),(99,8.5),(105,7.7),(108,5.8),(111,0),(112,0)
]


def river_channel(areas):
    [area] = [a for a in areas if a['id']=='w291753949']
    [ring] = area['plan']
    r = sh.Polygon(ring)
    assert not r.exterior.is_ccw and len(ring)==113
    for i,pt in [(0,(-183.9,402.9)),(23,(-592.26,-59.39)),(52,(-368.1,-493.4)),
                 (86,(-907.2,-165.5)),(95,(-594.83,-5.88))]:
        assert dist(ring[i],pt)<.1,'review river vertex order and offsets'
    p = np.array(ring)
    edge = np.roll(p,-1,axis=0)-p
    norm = edge[:,::-1]*[1,-1]/np.linalg.norm(edge,axis=1)[:,None]
    # A miter, so consecutive edges share every vertex, even at a corner.
    bisector = np.roll(norm,1,axis=0)+norm
    miter = bisector/np.sum(bisector*norm,axis=1)[:,None]
    width = np.interp(np.arange(len(ring)),*np.array(controls).T)
    wet = np.round(p+width[:,None]*miter,2)
    channel = sh.Polygon(wet)
    assert channel.is_valid and r.covers(channel)
    assert sh.get_num_geometries(channel.buffer(-5))==1
    vector = np.roll(wet,-1,axis=0)-wet
    assert np.all(np.sum(vector*edge,axis=1)>.76*np.sum(edge**2,axis=1))
    cuts = []
    for i in range(len(p)-1):
        if not (width[i] or width[i+1]):
            continue
        quad = sh.Polygon([p[i],p[i+1],wet[i+1],wet[i]])
        assert quad.is_valid and quad.equals(quad.convex_hull)
        cuts.append(quad)
    # No overlapping sections, lost area, extra islands or new land
    # outside the river. Narrow end triangles retain the old earth wall.
    assert abs(sum(s.area for s in cuts)+channel.area-r.area)<.001
    assert sh.coverage_is_valid([*cuts,channel])
    assert sh.coverage_union_all([*cuts,channel]).symmetric_difference(r).area<.001
    area['channel'] = wet.tolist()
    print('River, mapped',round(r.area,1),'m², visible',round(channel.area,1),
          'm², bank profiles',len(cuts))
    return channel


def garden_sites(source, canopy, river, channel, paths):
    """Keep hand-placed roots in the graded band, clear of the roadway."""
    import json
    garden = json.loads(source.read_text())
    slots = np.array([t[:2] for t in canopy], dtype=float)
    for tree in garden['trees']:
        p = sh.Point(tree[:2])
        assert river.contains(p) and channel.distance(p)>4.5, tree
        assert paths.distance(p)>1.3, tree
        assert np.min(np.linalg.norm(slots-tree[:2], axis=1))>=4, tree
        slots = np.vstack((slots, tree[:2]))
        canopy.append(tree)
    for row in garden['lamps']+garden['benches']+garden['markers']:
        p = sh.Point(row[:2])
        assert river.contains(p) and channel.distance(p)>3.7, row
        assert paths.distance(p)>.65, row
        assert np.min(np.linalg.norm(slots-row[:2], axis=1))>1.6, row
    print('Jiang’an river trees, lamps, benches',*(len(garden[k]) for k in ('trees','lamps','benches')))
    return garden


def garden_shadows(garden, sun, ground, pools, spots, shade):
    for x,z,yaw,r,d,h in garden['beds']:
        for t in (-.56,.0,.56):
            a=x+t*r*np.cos(yaw)
            b=z-t*r*np.sin(yaw)
            shade(ground,a,b,d,d,121)
            shade(sun,a-.69*h,b-.14*h,d+.14,d,113)
    for x,z,_ in garden['lamps']:
        shade(pools,x,z,3.54,3.54,165)
        shade(spots,x,z,1.67,1.67,107)
        shade(ground,x,z,.48,.48,88)
    for x,z,yaw in garden['benches']:
        for d in (-.51,0,.51):
            a=x+d*np.cos(yaw)
            b=z-d*np.sin(yaw)
            shade(ground,a,b,.46,.4,137)
            shade(sun,a-.37,b-.077,.61,.48,81)
