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

from streets import surface_spec, surface_line, sections, MARKET, SOUTH_GATE, LOW_LINKS
import extract


def check_additions():
    import additions as sup

    source = extract.DATA / 'additions.geojson'
    assert sup.serialize().encode('utf-8') == source.read_bytes(), 'Supplement differs from rebuild'
    extra = json.loads(source.read_text(encoding='utf-8'))['features']
    original = sup.data['features']
    tags = {f['id']: f['properties'] for f in original + extra}
    assert len(tags) == len(original) + len(extra)
    for f in extra:
        assert f['id'].startswith('e-')
        assert tags[f['id']]['source'] and tags[f['id']]['confidence'] in {'estimated', 'inferred'}
        g = sh.geometry.shape(f['geometry'])
        assert g.is_valid and not g.is_empty, f['id']
        if g.geom_type == 'Polygon':
            assert g.exterior.is_ccw and not any(r.is_ccw for r in g.interiors)
        if tags[f['id']]['layerName'] == 'building':
            assert tags[f['id']]['floorSource'] == 'estimated' and tags[f['id']]['floors'] >= 1
    assert {t['gersId'] for t in tags.values() if 'gersId' in t} == {
        f['id'] for f in sup.ov['features']
    }

    def group(items, layer):
        return {f['id']: sup.local(f) for f in items if f['properties']['layerName'] == layer}

    original_buildings = group(original, 'building')
    # The swimming centre estimate must stay entirely within the mapped site.
    swim = affinity.rotate(sh.box(467.9, -208.29, 546.5, -148.49), .938, use_radians=True)
    assert sup.base['w1174250744'].covers(swim)
    original_buildings['w1174250744'] = swim
    buildings = group(extra, 'building')
    assert len(buildings) == 24
    assert 16 < buildings['e-east-grove-w'].distance(buildings['e-east-grove-e']) < 16.2
    for key in ('e-east-grove-w', 'e-east-grove-e'):
        assert 102 < buildings[key].area < 115
        assert not tags[key].get('name')
    assert 'e-south-dorm-a' not in buildings
    for key in ('e-security-n', 'e-security-s'):
        assert sup.base[tags[key]['siteId']].covers(buildings[key])
    terrace = sup.geoms['e-south-terrace']
    assert terrace.disjoint(sup.base['w1007530147'])
    assert terrace.distance(buildings['e-south-canteen']) > 1
    assert terrace.covers(sup.rect(922.692, 270.103, 27, 12, -32))
    assert not buildings['e-art-center'].interiors
    assert 50 <= tags['e-art-center']['roofEstimate'] <= 62
    assert tags['e-nw-research']['floors'] >= tags['e-nw-research']['minFloors']
    assert tags['e-engineering']['designRidge'] == 15
    original_roads = group(original, 'road')
    roads = group(extra, 'road')
    assert len(roads) == 36
    streams = [
        line.buffer(2.65 if tags[key]['waterway'] == 'canal' else 1.8)
        for key, line in group(original, 'waterway').items()
        if tags[key]['waterway'] != 'river' and not tags[key].get('tunnel')
    ]
    water = sh.union_all([*group(original, 'water').values(),
                          *group(original, 'fountain').values(), *streams])
    added = sh.union_all(list(buildings.values()))
    originals = sh.union_all(list(original_buildings.values()))
    assert abs(sum(g.area for g in buildings.values()) - added.area) < 0.05
    assert sup.boundary.covers(added) and added.disjoint(originals) and added.disjoint(water)
    assert sup.base['w1007530147'].covers(buildings['e-pitt-n'].union(buildings['e-pitt-s']))
    assert buildings['e-east-services'].covers(sup.base['n8855606972'])
    assert tags['n8855606972']['name'] and not tags['e-east-services'].get('name')
    sports = sh.union_all([*group(extra, 'sport').values(), *group(original, 'sport').values()])
    all_obstacles = sh.union_all([added, originals, sports, water])
    for key, road in (original_roads | roads).items():
        width, _ = surface_spec(key, tags[key])
        road = surface_line(key, road)
        if key in (MARKET, SOUTH_GATE):
            segments = list(sections(key, road, width, False))
            assert len(segments) == (5 if key == MARKET else 6)
            for suffix, segment, w, walk, _ in segments:
                assert segment.distance(all_obstacles) >= w / 2, (key, suffix)
                if key == SOUTH_GATE and walk:
                    assert sup.boundary.covers(segment)
        if key == 'w484339172':
            for g in [buildings['e-north-workshop'], original_buildings['w599537883']]:
                assert road.distance(g) > width / 2 + 1
        if key == 'w599652562':
            assert road.distance(original_buildings['w599652564']) > width / 2
        obstacles = all_obstacles if key in roads else added
        assert road.distance(obstacles) >= width / 2, key
    # Door positions are estimates. Keep the six links on campus,
    # disjoint from unrelated footprints and joined to the existing ways.
    network = sh.union_all(list(roads.values()) + list(original_roads.values()))
    for key, points in LOW_LINKS.items():
        p, end = sh.Point(points[0]), sh.Point(points[-1])
        assert p.distance(buildings[key].exterior) < .05
        assert end.distance(network) < 1.5, key
        strip = sh.LineString(points).buffer(1.125)
        assert sup.boundary.covers(strip) and strip.disjoint(water)
        assert strip.disjoint(all_obstacles.difference(buildings[key]))
    # The disaster institute approach crosses the public street at East Gate.
    assert {key for key, g in roads.items() if g.difference(sup.boundary).length > 0.1} == {
        'e-reconstruction-main'
    }
    assert roads['e-south-bridge'].crosses(original_roads['w219872348'])
    assert roads['e-south-bridge'].crosses(original_roads['w539235898'])
    assert roads['e-south-bridge'].touches(roads['e-bridge-north'])
    assert roads['e-south-bridge'].touches(roads['e-bridge-south'])
    assert roads['e-lakeside'].distance(water) > 5
    print(f'Supplement: {len(buildings)} building masses, {added.area:.0f} m², '
          f'{len(roads)} road segments, {sum(g.length for g in roads.values()):.0f} m.')
    print('Offline supplement rebuild, provenance, topology and clearances checked.')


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
    check_additions()
