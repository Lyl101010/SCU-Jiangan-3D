"""Run deterministic checks against the primary OpenStreetMap snapshot."""
import gzip
import json
import math
import tempfile
from itertools import combinations
from pathlib import Path
from xml.etree import ElementTree as ET

import shapely as sh
from pyproj import Geod
from shapely import affinity

import extract


def main():
    source = extract.DATA / 'campus.geojson'
    layer = json.loads(source.read_text(encoding='utf-8'))
    local = layer['local']
    xk, zk = local['xk'], local['zk']
    lon0, lat0 = local['lon0'], local['lat0']
    to_scene = [xk, 0, 0, -zk, -lon0 * xk, lat0 * zk]
    xml = ET.fromstring(gzip.decompress(extract.SOURCE.read_bytes()))
    assert all(not {'uid', 'user', 'changeset'}.intersection(el.attrib) for el in xml)
    with tempfile.TemporaryDirectory() as temp:
        # Compare without altering the checked-in data.
        directory = extract.DATA
        try:
            extract.DATA = Path(temp)
            extract.export(xml)
        finally:
            extract.DATA = directory
        assert (Path(temp) / source.name).read_bytes() == source.read_bytes(), 'Offline rebuild differs'
    features = {f['id']: f for f in layer['features']}
    assert len(features) == len(layer['features'])
    scene = {}
    for fid, f in features.items():
        geom = sh.geometry.shape(f['geometry'])
        assert geom.is_valid and not geom.is_empty, fid
        if sh.get_dimensions(geom) == 2:
            for piece in sh.get_parts(geom):
                assert piece.exterior.is_ccw and not any(ring.is_ccw for ring in piece.interiors), fid
        scene[fid] = affinity.affine_transform(geom, to_scene)

    def subset(key):
        return {fid: scene[fid] for fid, f in features.items() if f['properties']['layerName'] == key}

    boundary = scene['w342761481']
    assert math.isclose(boundary.area, layer['stats']['campusAreaM2'], abs_tol=1)
    assert len(scene['r9454822'].interiors) == 2
    assert len(scene['r9454823'].interiors) == 2
    assert len(scene['r12537516'].interiors) == 1
    assert len(scene['r12871433'].geoms) == 3
    assert len(scene['r12871433'].geoms) + len(subset('building')) - 1 == layer['stats']['buildingPolygons']
    assert scene['n8825322620'].distance(boundary.exterior) < 0.01
    assert scene['n8825322618'].distance(boundary.exterior) < 0.01
    assert scene['n8825322620'].y > scene['w599647565'].centroid.y
    assert scene['n8825322618'].x > scene['w599647565'].centroid.x

    # Estimate planar error independently of the scene projection. This checks
    # the transformation, not the real-world accuracy of OSM contributors.
    geod = Geod(ellps='WGS84')
    coords = features['w342761481']['geometry']['coordinates'][0][:-1]
    max_error = max(
        abs(geod.inv(*a, *b)[2] - math.hypot((a[0] - b[0]) * xk, (b[1] - a[1]) * zk))
        for a, b in combinations(coords, 2)
    )
    print(f'Boundary chord maximum length error: {max_error:.3f} m')
    assert max_error < 0.15

    water = sh.union_all(list(subset('water').values()))
    roads = subset('road')
    buildings = subset('building')
    footprint = sh.union_all(list(buildings.values()))
    assert abs(sum(g.area for g in buildings.values()) - footprint.area) < 0.05
    assert water.intersection(footprint).area < 0.05
    assert all(boundary.contains(g.centroid) for g in buildings.values())
    for rid, line in roads.items():
        tags = features[rid]['properties']
        if tags.get('bridge') or tags.get('tunnel'):
            continue
        assert line.intersection(water).length < 1, rid
    known = {('w604500132', 'w599571305'), ('w604500132', 'w599589115')}
    clashes = {
        (rid, bid): round(line.intersection(b).length, 2)
        for rid, line in roads.items() for bid, b in buildings.items()
        if line.intersects(b) and line.intersection(b).length > 0.1
    }
    print('Known road/footprint intersections (m):', clashes)
    assert set(clashes) == known
    print('OSM extract, local coordinates, ring orientation, overlaps and known source issues checked.')


if __name__ == '__main__':
    main()
