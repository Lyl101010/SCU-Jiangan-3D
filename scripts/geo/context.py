"""Rebuild the optional surroundings of Jiang'an without contacting any API.

The small source snapshot is in data/geo/context. Only --import-sources
requires PyArrow, Rasterio and local copies of the matching upstream extracts.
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
PROVENANCE = SNAPSHOT.with_name('provenance.json.gz')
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


def read_height_grid(path):
    """Retain a 71 × 45 window of WSF 3D, not the full global raster."""
    import rasterio
    from rasterio.windows import Window

    with rasterio.open(path) as raster:
        assert raster.crs.to_epsg() == 4326 and raster.scales[0] == .1
        assert (raster.width, raster.height) == (462862, 180001)
        window = Window(365108, 68687, 71, 45)
        t = raster.window_transform(window)
        assert raster.nodata == -32767 and t.a == -t.e
        assert t.c < BBOX[0] < BBOX[2] < t.c + 71 * t.a
        assert t.f + 45 * t.e < BBOX[1] < BBOX[3] < t.f
        return {
            'source': 'DLR/EOC WSF® 3D v02 Building Height, cropped',
            'license': 'https://creativecommons.org/licenses/by/4.0/',
            'west': t.c, 'north': t.f, 'step': t.a,
            'noData': -32767, 'metresPerUnit': .1,
            'values': raster.read(1, window=window).tolist()
        }


def cell_at(grid, point):
    lon, lat = LON0 + point.x / XK, LAT0 - point.y / ZK
    row = int((grid['north'] - lat) / grid['step'])
    col = int((lon - grid['west']) / grid['step'])
    return row, col


def grid_height(grid, point):
    row, col = cell_at(grid, point)
    value = grid['values'][row][col]
    return None if value == grid['noData'] else round(value * grid['metresPerUnit'], 1)


def compare_campus(grid):
    """Report large, isolated buildings and a few examples of mixed cells.
    Read the model for comparison only. Never alter campus heights.
    """
    scene = json.loads((OUTPUT.parent / 'layout.json').read_bytes())['buildings']
    models = [sh.Polygon(b['plan'][0], b['plan'][1:]) for b in scene]
    tree = sh.STRtree(models)
    dx, dz = grid['step'] * XK, grid['step'] * ZK
    best = {}
    for r, row in enumerate(grid['values']):
        for c, value in enumerate(row):
            if value == grid['noData']:
                continue
            x = (grid['west'] + grid['step'] * c - LON0) * XK
            z = (LAT0 - grid['north'] + grid['step'] * r) * ZK
            cell = sh.box(x, z, x + dx, z + dz)
            indices = tree.query(cell, predicate='intersects')
            cover = [(models[i].intersection(cell).area, int(i)) for i in indices]
            if not cover or not sum(a for a, _ in cover):
                continue
            largest, i = max(cover)
            share = largest / cell.area
            purity = largest / sum(a for a, _ in cover)
            if i not in best or best[i][0] < share:
                best[i] = (share, purity, r, c, value * grid['metresPerUnit'])
    print('ID, name, row, column, share of cell, share of roofs, WSF metres, model metres')
    examples = {'w599647565', 'w604461376', 'w923118700', 'e-pitt-n'}
    for idx, (share, purity, row, col, h) in sorted(best.items(), key=lambda pair: -pair[1][0]):
        b = scene[idx]
        if (share >= .5 and purity >= .95) or b['id'] in examples:
            print(b['id'], b['name'], row, col, f'{share:.1%}', f'{purity:.1%}',
                  f'{h:.1f}', b['height'], sep=', ')


def import_sources(osm, parquet, raster, layers):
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
        assert bool(record['record_id']) == (record['dataset'] == 'OpenStreetMap')
        assert g.geom_type == 'Polygon'
        buildings.append([obj['id'], record['record_id'], obj['class'], obj['height'],
                          obj['num_floors'], polygon_data(g, 2)])
    return {
        'attribution': ('© OpenStreetMap contributors, ODbL 1.0. Overture Maps 2026-11-18.0. '
                        'Qian Shi et al. 2023, doi:10.5281/zenodo.8174931, CC BY 4.0. '
                        '© DLR/EOC WSF® 3D v02 Building Height, CC BY 4.0, cropped.'),
        'heightGrid': read_height_grid(raster),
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
    roads, road_sources = [], []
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
                    road_sources.append(fid)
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
    for index, (_, osm, kind, height, floors, rings) in enumerate(snapshot['buildings']):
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
            candidates.append((osm, kind, height, floors, zone_id, use, narrow, index))

    # The OSM source wins over automatically detected roofs, then the larger plan.
    tree = sh.STRtree(shapes)
    keep = set()
    buildings, building_sources = [], []
    levels, roofs = {}, {}
    gate = json.loads((DATA/'context'/'gate.json').read_bytes())
    corrections = {gid:(old,new) for gid,old,new in gate['heights']}
    study = json.loads((DATA/'context'/'west.json').read_bytes())
    west = {entry['id']: entry['old'] for entry in study['estimates']}
    assert len(west) == 3 and not west.keys() & corrections.keys()
    quality = Counter()
    grid = snapshot['heightGrid']
    for i in sorted(range(len(shapes)), key=lambda j: (not candidates[j][0], -shapes[j].area)):
        g = shapes[i]
        if any(j in keep and g.intersection(shapes[j]).area > .001
               for j in tree.query(g, predicate='intersects')):
            rejected['overlap'] += 1
            continue
        keep.add(i)
        osm, kind, height, floors, zone_id, use, narrow, index = candidates[i]
        quality['osm' if osm else 'machine'] += 1
        h = estimate_height(g, kind, height, floors, use, narrow, densities.get(zone_id))
        basis = 'height' if height else 'levels' if floors else 'estimate'
        # The TanDEM-X input predates most recent construction. A 90 m cell
        # can adjust the district estimate, never override an explicit tag.
        sample = grid_height(grid, g.centroid)
        if basis == 'estimate' and h >= 8 and sample and sample >= 4.5:
            bounded = max(h / 2, min(2 * h, sample))
            h = round(.65 * h + .35 * bounded)
            basis = 'estimate+WSF'
        # Both panorama directions bound the tops of four untagged
        # blocks. Never key on their current order in an export.
        gid = snapshot['buildings'][index][0]
        if gid in corrections:
            old,new = corrections.pop(gid)
            assert h == old and basis == 'estimate+WSF' and not (height or floors)
            assert not g.interiors and 12 <= new < h
            h = new
            basis += '+photo'
        elif gid in west:
            # Apparent height of three slabs under the western roofline.
            # Keep these flat. Only the separate gate study implies a hip.
            assert h == west[gid] and basis == 'estimate+WSF' and not (height or floors)
            assert not g.interiors and h < study['height'] <= 66
            del west[gid]
            h = study['height']
            basis += '+west'
        quality[basis] += 1
        for wing in decompose(g):
            ring = as_points(wing.exterior.coords[:-1], 1)
            if g.interiors:
                # Start split rings at their western edge. Starting on a cut
                # can yield a collinear Earcut triangle after quantisation.
                start = ring.index(min(ring))
                ring = ring[start:] + ring[:start]
            if floors:
                assert 1 <= floors <= 40
                levels[len(buildings)] = floors
            if basis.endswith('+photo'):
                # A short, dark hipped roof seen above the gate. Inset
                # contours are schematic. Preserve the published outline.
                base = sh.Polygon(ring)
                inset = base.buffer(-4.55, join_style='mitre')
                peaks = [as_points(p.exterior.coords[:-1],2)
                         for p in components(inset) if p.area>3.]
                assert peaks and sh.Polygon(ring,peaks).is_valid
                assert all(base.contains(sh.Polygon(p)) for p in peaks)
                roofs[len(buildings)] = [2.15,peaks]
            buildings.append([h, ring])
            building_sources.append([index, basis])
    assert not west and not corrections and len(roofs)==len(gate['heights'])
    print('Recorded levels:',len(levels),'sloped rooftops:',len(roofs))
    print('Building sources and heights:', dict(quality))
    print('Exclusions:', dict(rejected))
    provenance = {
        'buildingsSchema': ['indexInSourceBuildings', 'heightBasis'],
        'buildings': building_sources,
        'roads': road_sources,
        'roadWidths': 'estimated',
        'water': 'OSM water polygons and estimated open channel widths',
        'woods': 'OSM green areas, including parks, clipped to exclude waterways and roads'
    }
    return dict(buildings=buildings, roads=roads, water=water, woods=vegetation,
                levels=levels,roofs=roofs), provenance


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
    assert all(g.is_simple and g.intersection(site).length <= .05 for g in roads)
    assert all(p[0] != p[-1] for poly in result['water'] for p in poly)
    base = sh.union_all([g for k in ('building', 'water', 'fountain', 'bridge', 'green',
                                    'plaza', 'parking', 'sport') for g,t in layers[k].values()])
    sh.prepare(base)
    assert all(base.disjoint(g) for g in buildings + water + woods)
    channels = sh.union_all(water)
    assert abs(channels.area - sum(g.area for g in water)) < .01
    assert all(channels.disjoint(g) for g in woods)
    # The two largest polygons extend the north and south ends of Jiang'an River.
    river = sh.union_all([g for g, _ in layers['water'].values()])
    assert all(g.distance(river) < .15 for g in sorted(water, key=lambda p: -p.area)[:2])
    solids = sh.union_all(buildings)
    assert abs(solids.area - sum(g.area for g in buildings)) < .01
    assert solids.disjoint(sh.union_all(water + woods))
    strips = [g.buffer(w/2, quad_segs=3) for g, (w, _) in zip(roads, result['roads'])]
    strips += [g.buffer(WIDTHS[t['highway']]/2, quad_segs=3) for g, t in layers['road'].values()]
    street_edge = sh.union_all([
        g.buffer(WIDTHS[t['highway']] / 2, cap_style='flat', quad_segs=3)
        for fid, (g, t) in layers['road'].items() if fid != 'e-south-bridge'
    ])
    # Allow sub-metre joins from rounding, not parallel duplicates.
    assert max(g.intersection(street_edge).length for g in roads) < 1
    obstacles = sh.union_all([solids, *woods])
    sh.prepare(obstacles)
    assert all(obstacles.disjoint(g) for g in strips)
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
    group.add_argument('--import-sources', nargs=3, metavar=('MAP_OSM', 'BUILDINGS_PARQUET', 'WSF_TIF'))
    group.add_argument('--compare-campus', action='store_true', help='Read-only WSF and model comparison')
    group.add_argument('--check', action='store_true', help='Verify checked-in data byte for byte')
    args = parser.parse_args()
    if not args.import_sources:
        source = json.loads(gzip.decompress(SNAPSHOT.read_bytes()))
        if args.compare_campus:
            compare_campus(source['heightGrid'])
            return
    layers = campus_data()
    if args.import_sources:
        source = import_sources(*args.import_sources, layers)
    assert tuple(source['bbox']) == BBOX
    assert source['local'] == {'lon0': LON0, 'lat0': LAT0, 'xk': XK, 'zk': ZK}
    assert len(set(b[0] for b in source['buildings'])) == len(source['buildings'])
    result, provenance = convert(source, layers)
    raw = verify(result, layers)
    assert len(provenance['buildings']) == len(result['buildings'])
    assert len(provenance['roads']) == len(result['roads'])
    lineage = encode(provenance)
    if args.check:
        assert raw == OUTPUT.read_bytes(), 'The deployed data differs from the source snapshot'
        assert lineage == gzip.decompress(PROVENANCE.read_bytes()), 'Source lookup table differs'
        print('Identical to public/data/context.json and its source lookup table.')
        return
    if args.import_sources:
        SNAPSHOT.parent.mkdir(exist_ok=True, parents=True)
        SNAPSHOT.write_bytes(gzip.compress(encode(source), mtime=0))
    PROVENANCE.write_bytes(gzip.compress(lineage, mtime=0))
    OUTPUT.parent.mkdir(exist_ok=True, parents=True)
    OUTPUT.write_bytes(raw)


if __name__ == '__main__':
    main()
