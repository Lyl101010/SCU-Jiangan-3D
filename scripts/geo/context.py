"""Rebuild the optional surroundings of Jiang'an without contacting any API.

The small source snapshot is in data/geo/context. Only --import-sources
requires PyArrow and local copies of the matching upstream extracts.
"""
from __future__ import annotations
import argparse
from collections import Counter
import gzip
import json
from statistics import median
from xml.etree import ElementTree as ET

import shapely as sh
from shapely import affinity as af
from shapely.ops import split

from extract import DATA, ROOT, LON0, LAT0, XK, ZK, from_node, layer, tags

BBOX = (103.9718, 30.5428, 104.0262, 30.5772)
FRAME = sh.box(-2600, -1900, 2600, 1900)
SNAPSHOT = DATA / 'context' / 'source.json.gz'
OUTPUT = ROOT / 'public' / 'data' / 'context.json'
WIDTHS = {
    'primary': 13, 'secondary': 11, 'tertiary': 12.4, 'unclassified': 7,
    'service': 5, 'footway': 3.2, 'pedestrian': 5.2, 'path': 3,
    'living_street': 6.4, 'residential': 8.8, 'motorway': 13.5,
    'motorway_link': 7, 'secondary_link': 6, 'tertiary_link': 6, 'track': 4,
}
LAND = {'industrial', 'residential', 'retail', 'commercial', 'railway', 'farmland',
        'construction', 'brownfield', 'greenhouse_horticulture'}


def local(geometry):
    return af.affine_transform(geometry, [XK, 0, 0, -ZK, -LON0 * XK, LAT0 * ZK])


def encode(data):
    return (json.dumps(data, ensure_ascii=False, allow_nan=False, separators=(',', ':')) + '\n').encode()


def components(g, dim=2):
    if g.is_empty:
        return
    if hasattr(g, 'geoms'):
        for child in g.geoms:
            yield from components(child, dim)
    elif sh.get_dimensions(g) == dim:
        yield g


def as_points(coords, digits=0):
    def number(x):
        n = round(x, digits)
        return int(n) if n == int(n) else n
    return [[number(x), number(z)] for x, z in coords]


def polygon_data(g, digits):
    return [as_points(r.coords[:-1], digits) for r in (g.exterior, *g.interiors)]


def campus_data():
    layers = {}
    for name in ('campus', 'additions'):
        doc = json.loads((DATA / (name + '.geojson')).read_bytes())
        for f in doc['features']:
            props = f['properties']
            geom = local(sh.geometry.shape(f['geometry']))
            layers.setdefault(props['layerName'], {})[f['id']] = (geom, props)
    return layers


def import_sources(osm, parquet, layers):
    """Drop personal data, unused tags, tiny sheds and off-frame objects."""
    import pyarrow.compute as pc
    import pyarrow.parquet as pq

    root = ET.parse(osm).getroot()
    bounds = root.find('bounds')
    assert tuple(float(bounds.get(k)) for k in ('minlon','minlat','maxlon','maxlat')) == BBOX
    coords = {n.get('id'): from_node(n) for n in root.findall('node')}
    site = layers['boundary']['w342761481'][0]
    vectors = []
    buildings = []
    for way in root.findall('way'):
        t = tags(way)
        category = layer(t)
        fid = 'w' + way.get('id')
        if category == 'road' and t.get('highway') in WIDTHS:
            if t.get('tunnel') and fid not in layers['road']:
                continue
            kind = t['highway']
        elif category == 'waterway' and t.get('waterway') in {'stream','drain','canal'} and not t.get('tunnel'):
            kind = t['waterway']
        elif category in {'green', 'water', 'sport'}:
            kind = t.get('natural') or t.get('leisure') or t.get('landuse')
        elif t.get('landuse') in LAND or t.get('amenity') in {'school','university','college'}:
            kind = t.get('landuse', 'school')
            category = 'land'
        else:
            continue
        pts = [coords[n.get('ref')] for n in way.findall('nd')]
        if category in {'road', 'waterway'}:
            g = sh.LineString(pts)
        else:
            if pts[0] != pts[-1]:
                continue
            g = sh.Polygon(pts)
            pts = pts[:-1]
        if site.covers(g) or not FRAME.intersects(g):
            continue
        vectors.append([fid, int(way.get('version')), category, kind, as_points(pts, 2)])

    table = pq.ParquetFile(parquet).read_row_groups([11, 14],
        columns=['id', 'bbox', 'sources', 'geometry', 'class', 'height', 'num_floors'])
    for key, cmp, limit in (
        ('xmin', pc.less, BBOX[2]), ('xmax', pc.greater, BBOX[0]),
        ('ymin', pc.less, BBOX[3]), ('ymax', pc.greater, BBOX[1])
    ):
        table = table.filter(cmp(pc.struct_field(table['bbox'], key), limit))
    assert table.num_rows == 6818, 'Review the release, partition and row groups'
    for obj in table.to_pylist():
        g = local(sh.from_wkb(obj['geometry']))
        if g.area < 75 or site.intersects(g) or not FRAME.covers(g):
            continue
        record = obj['sources'][0]
        assert record['dataset'] in {'OpenStreetMap', 'doi:10.5281/zenodo.8174931'}
        assert g.geom_type == 'Polygon'
        buildings.append([obj['id'], record['record_id'], obj['class'], obj['height'],
                          obj['num_floors'], polygon_data(g, 2)])
    return {
        'attribution': ('© OpenStreetMap contributors, ODbL 1.0. Overture Maps 2026-11-18.0. '
                        'Qian Shi et al. 2023, doi:10.5281/zenodo.8174931, CC BY 4.0.'),
        'license': 'https://opendatacommons.org/licenses/odbl/1-0/',
        'bbox': BBOX,
        'local': {'lon0': LON0, 'lat0': LAT0, 'xk': XK, 'zk': ZK},
        'vectorsSchema': ['osmWay', 'version', 'layer', 'kind', 'points'],
        'buildingsSchema': ['gersId', 'osmSourceOrNullForEastAsianBuildings',
                            'class', 'height', 'numFloors', 'rings'],
        'renderedHeight': 'estimated unless explicit public height',
        'vectors': sorted(vectors),
        'buildings': sorted(buildings),
    }


def decompose(g):
    """Divide courtyard footprints into wings. Do not fill holes in single-ring layers."""
    if not g.interiors:
        yield g
        return
    p = sh.Polygon(g.interiors[0]).representative_point()
    cut = sh.LineString([(-3000, p.y), (3000, p.y)])
    for part in components(split(g, cut)):
        assert len(part.interiors) < len(g.interiors)
        yield from decompose(part)


def convert(snapshot, layers):
    site = layers['boundary']['w342761481'][0]
    def union(*keys):
        return sh.union_all([g for key in keys for g, _ in layers[key].values()])

    base_water = union('water', 'fountain')
    occupied = union('building', 'bridge', 'green', 'plaza', 'parking', 'sport')
    existing = sh.union_all([site, occupied, base_water])
    roads = []
    road_surfaces = []
    campus_drives = []
    for fid, (g, t) in layers['road'].items():
        width = WIDTHS[t['highway']]
        road_surfaces.append(g.buffer(width / 2, quad_segs=3))
        if fid != 'e-south-bridge':
            campus_drives.append(g.buffer(width / 2, cap_style='flat', quad_segs=3))
    nearby = sh.union_all(campus_drives)
    zones, land, wet, woods = [], [], [], []
    edge = site.buffer(.7)
    for fid, _, category, kind, pts in snapshot['vectors']:
        if category == 'road':
            line = sh.LineString(pts).intersection(FRAME).difference(edge)
            if fid in layers['road']:
                # Retain the continuations of roads cut by the 48 m campus fringe.
                line = line.difference(layers['road'][fid][0].buffer(.04))
            # Remove parallel pavements inside the main layer's asphalt too.
            # Flat caps keep long arterial roads continuous across the join.
            if nearby.intersects(line):
                line = line.difference(nearby)
            width = WIDTHS[kind]
            if fid not in layers['road'] and kind == 'residential':
                width = 6.4
            for g in components(line, 1):
                if g.length < 2:
                    continue
                path = as_points(g.simplify(.7).coords, 1)
                groups = [path]
                if path[0] == path[-1]:
                    mid = len(path) // 2
                    groups = [path[:mid + 1], path[mid:]]
                for way in groups:
                    way = [p for i,p in enumerate(way) if not i or p != way[i-1]]
                    if len(way) < 2:
                        continue
                    roads.append([width, way])
                    road_surfaces.append(sh.LineString(way).buffer(width / 2, quad_segs=3))
        elif category == 'waterway':
            radius = {'stream': 1.8, 'drain': 1.25, 'canal': 2.65}[kind]
            wet.append(sh.LineString(pts).simplify(.45).buffer(radius, quad_segs=2))
        else:
            g = sh.make_valid(sh.Polygon(pts))
            if category == 'water':
                wet.append(g.simplify(.45))
            elif category == 'green':
                woods.append(g)
            elif category in {'land', 'sport'}:
                zones.append(g)
                land.append((fid, 'sport' if category == 'sport' else kind))
    water = []
    margin = sh.union_all([site, base_water, union('building')]).buffer(.08)
    for g in components(sh.union_all(wet).intersection(FRAME).difference(margin)):
        for part in components(sh.set_precision(g, .1)):
            if part.area > 15:
                water.append(polygon_data(part, 1))

    water_geom = sh.union_all([sh.Polygon(p[0], p[1:]) for p in water])
    hard = sh.union_all([existing, water_geom])
    road_tree = sh.STRtree(road_surfaces)
    vegetation = []
    greens = sh.union_all(woods).intersection(FRAME).simplify(1.3).difference(hard.buffer(2))
    for g in components(greens):
        intersecting = road_tree.query(g, predicate='dwithin', distance=3)
        clearance = sh.union_all(road_tree.geometries[intersecting]).buffer(2.4, quad_segs=2)
        for piece in components(sh.set_precision(g.difference(clearance), 1)):
            for part in decompose(piece):
                if part.area > 180:
                    vegetation.append(as_points(part.exterior.coords[:-1], 1))

    forbidden = sh.union_all([hard, *[sh.Polygon(p) for p in vegetation]]).buffer(1)
    sh.prepare(forbidden)
    zone_tree = sh.STRtree(zones)
    candidates = []
    shapes = []
    densities = {}
    rejected = Counter()
    for gers, osm, kind, height, floors, rings in snapshot['buildings']:
        g = sh.Polygon(rings[0], rings[1:])
        if not g.is_valid or forbidden.intersects(g) or kind == 'roof':
            rejected['excluded'] += 1
            continue
        distance = g.distance(site)
        if g.area < (80 if distance < 180 else 110 if distance < 650 else 155):
            rejected['small'] += 1
            continue
        center = g.centroid
        hits = zone_tree.query(center, predicate='within')
        idx = min(hits, key=lambda i: zones[i].area) if len(hits) else None
        zone_id, use = land[idx] if idx is not None else (None, None)
        if use in {'sport', 'farmland', 'greenhouse_horticulture', 'construction', 'brownfield'} and not osm:
            rejected['landuse'] += 1
            continue
        box = g.minimum_rotated_rectangle
        half = box.length / 2
        narrow = (half - max(0, half**2 - 4 * box.area)**.5) / 2
        if narrow < 5:
            rejected['thin'] += 1
            continue
        if use == 'residential':
            densities.setdefault(zone_id, []).append(narrow)
        short = g.simplify(1.0 if distance < 260 else 1.7)
        near = road_tree.query(short, predicate='dwithin', distance=1)
        if len(near):
            crop = sh.union_all(road_tree.geometries[near]).buffer(1, quad_segs=2)
            short = max(components(short.difference(crop)), key=lambda p: p.area, default=None)
            if not short or short.area < .78 * g.area:
                rejected['road'] += 1
                continue
        # Grid snapping keeps the context small. Handle collapsed spikes before export.
        simplified = sh.set_precision(short, 1)
        for part in components(simplified):
            if part.area < .7 * g.area or forbidden.intersects(part):
                continue
            # Evaluate subsequent intersections at full precision. Keeping the
            # metre grid on GEOS operations hides small oblique overlaps.
            shapes.append(sh.set_precision(part, 0))
            candidates.append((osm, kind, height, floors, zone_id, use, narrow))

    # The OSM source wins over automatically detected roofs, then the larger plan.
    tree = sh.STRtree(shapes)
    keep = set()
    buildings = []
    quality = Counter()
    for i in sorted(range(len(shapes)), key=lambda j: (not candidates[j][0], -shapes[j].area)):
        g = shapes[i]
        if any(j in keep and g.intersection(shapes[j]).area > .001
               for j in tree.query(g, predicate='intersects')):
            rejected['overlap'] += 1
            continue
        keep.add(i)
        osm, kind, height, floors, zone_id, use, narrow = candidates[i]
        quality['osm' if osm else 'machine'] += 1
        quality['taggedHeight' if height else 'taggedFloors' if floors else 'estimated'] += 1
        h = estimate_height(g, kind, height, floors, use, narrow, densities.get(zone_id))
        for wing in decompose(g):
            buildings.append([h, as_points(wing.exterior.coords[:-1], 1)])
    print('Building sources and heights:', dict(quality))
    print('Exclusions:', dict(rejected))
    return dict(buildings=buildings, roads=roads, water=water, woods=vegetation)


def estimate_height(g, kind, height, floors, use, narrow, widths):
    if height:
        return height
    factory = kind in {'industrial', 'warehouse'} or use in {'industrial', 'railway'}
    if floors:
        return round(floors * (5.5 if factory and floors <= 2 else 3.1) + .9)
    area = g.area
    if factory:
        return 6 if area < 500 else 9 if area < 4000 else 12
    if area < 145 or narrow < 7:
        return 5
    if use == 'school' or kind == 'kindergarten':
        return 10 if area < 400 else 15 if area < 1100 else 19
    if use == 'residential' or kind == 'apartments':
        # The typical short side of roofs in a housing estate is a rough
        # proxy for compact towers versus walk-up slabs and small houses.
        block = median(widths) if widths else narrow
        if area < 235:
            return 10
        if block >= 17 and 14 <= narrow < 42 and area > 360:
            return 50 if block >= 21 else 39
        if area > 520 and 17 <= narrow <= 38:
            return 32
        if area > 320:
            return 20 if narrow < 15 else 24
        return 16
    if use in {'retail', 'commercial'}:
        return 12 if area < 600 else 21
    return 8 if area < 320 else 13 if area < 1200 else 16


def verify(result, layers):
    site = layers['boundary']['w342761481'][0]
    rings = [r for h, r in result['buildings']] + result['woods']
    buildings = [sh.Polygon(r) for h,r in result['buildings']]
    water = [sh.Polygon(p[0], p[1:]) for p in result['water']]
    woods = [sh.Polygon(r) for r in result['woods']]
    roads = [sh.LineString(p) for w,p in result['roads']]
    assert all(2 <= h <= 110 for h, r in result['buildings'])
    assert all(g.is_valid and FRAME.covers(g) for g in buildings + water + woods + roads)
    assert all(r[0] != r[-1] for r in rings + [p for w,p in result['roads']])
    assert all(g.disjoint(site) for g in buildings + water + woods)
    assert all(g.intersection(site).length <= .05 for g in roads)
    solids = sh.union_all(buildings)
    assert abs(solids.area - sum(g.area for g in buildings)) < .01
    assert solids.disjoint(sh.union_all(water + woods))
    strips = [g.buffer(w/2, quad_segs=3) for g, (w, _) in zip(roads, result['roads'])]
    strips += [g.buffer(WIDTHS[t['highway']]/2, quad_segs=3) for g, t in layers['road'].values()]
    sh.prepare(solids)
    assert all(solids.disjoint(g) for g in strips)
    raw = encode(result)
    assert len(raw) <= 550_000
    print('Layers:', {k:len(v) for k,v in result.items()})
    print('External footprint area:', round(solids.area), 'm². Outdoor roads:',
          round(sum(g.length for g in roads)), 'm. Water and green areas:',
          round(sum(g.area for g in water)), round(sum(g.area for g in woods)), 'm².')
    print('Runtime bytes:', len(raw), 'gzip:', len(gzip.compress(raw, mtime=0)))
    return raw


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    group = parser.add_mutually_exclusive_group()
    group.add_argument('--import-sources', nargs=2, metavar=('MAP_OSM', 'BUILDINGS_PARQUET'))
    group.add_argument('--check', action='store_true', help='Verify checked-in data byte for byte')
    args = parser.parse_args()
    layers = campus_data()
    if args.import_sources:
        source = import_sources(*args.import_sources, layers)
    else:
        source = json.loads(gzip.decompress(SNAPSHOT.read_bytes()))
    result = convert(source, layers)
    raw = verify(result, layers)
    if args.check:
        assert raw == OUTPUT.read_bytes(), 'The deployed data differs from the source snapshot'
        print('Identical to public/data/context.json.')
        return
    if args.import_sources:
        SNAPSHOT.parent.mkdir(exist_ok=True, parents=True)
        SNAPSHOT.write_bytes(gzip.compress(encode(source), mtime=0))
    OUTPUT.parent.mkdir(exist_ok=True, parents=True)
    OUTPUT.write_bytes(raw)


if __name__ == '__main__':
    main()
