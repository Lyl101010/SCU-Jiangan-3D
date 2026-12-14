"""Generate the Jiang'an OSM base vectors from a small, reproducible OSM XML extract."""
from __future__ import annotations

import argparse
import copy
import gzip
import json
import math
from collections import Counter
from pathlib import Path
from urllib.request import Request, urlopen
from xml.etree import ElementTree as ET

import shapely as sh
from shapely import affinity

ROOT = Path(__file__).resolve().parents[2]
DATA = ROOT / 'data' / 'geo'
SOURCE = DATA / 'source.osm.gz'
BBOX = '103.9859,30.5528,104.0119,30.5677'
URL = f'https://api.openstreetmap.org/api/0.6/map?bbox={BBOX}'
CAMPUS = '342761481'
CREDIT = '© OpenStreetMap contributors, ODbL 1.0, https://www.openstreetmap.org/copyright'
LON0, LAT0 = 103.999, 30.560
F = 1 / 298.257223563
E2 = 2 * F - F**2
K = 1 - E2 * math.sin(math.radians(LAT0))**2
XK = math.pi / 180 * 6378137 * math.cos(math.radians(LAT0)) / math.sqrt(K)
ZK = math.pi / 180 * 6378137 * (1 - E2) / K**1.5


def from_node(n):
    return (float(n.get('lon')) - LON0) * XK, (LAT0 - float(n.get('lat'))) * ZK


def geojson(geom):
    # Flip Z to north and orient the output rings according to RFC 7946.
    geo = affinity.affine_transform(geom, [1 / XK, 0, 0, -1 / ZK, LON0, LAT0])
    geo = sh.orient_polygons(geo)
    def convert(obj):
        if isinstance(obj, (tuple, list)):
            return [convert(i) for i in obj]
        return round(obj, 8)
    return {'type': geo.geom_type, 'coordinates': convert(sh.geometry.mapping(geo)['coordinates'])}


def tags(obj):
    return {el.get('k'): el.get('v') for el in obj.findall('tag')}


def layer(t):
    if 'building' in t and t['building'] != 'no':
        return 'building'
    if 'building:part' in t:
        return 'part'
    if t.get('place') == 'square' or t.get('area') == 'yes' and 'highway' in t:
        return 'plaza'
    if 'highway' in t:
        return 'road'
    if t.get('natural') == 'water':
        return 'water'
    if t.get('waterway') == 'dam':
        return 'dam'
    if 'waterway' in t:
        return 'waterway'
    if t.get('man_made') == 'bridge':
        return 'bridge'
    if t.get('natural') in {'wood', 'wetland', 'scrub'} or t.get('landuse') in {'grass', 'forest'} or t.get('leisure') == 'park':
        return 'green'
    if t.get('leisure') in {'pitch', 'sports_centre', 'track', 'swimming_pool'}:
        return 'sport'
    if t.get('amenity') in {'fountain', 'parking'}:
        return t['amenity']
    if t.get('amenity') in {'kindergarten', 'college'} or t.get('area') == 'yes' and 'name' in t:
        return 'site'


def dim_only(geom, dim):
    """Drop tangencies produced when clipping to the neighbourhood."""
    parts = [g for g in sh.get_parts(geom) if sh.get_dimensions(g) == dim and not g.is_empty]
    if not parts:
        return None
    return sh.union_all(parts) if len(parts) > 1 else parts[0]


def export(root):
    node_xml = {n.get('id'): n for n in root.findall('node')}
    nodes = {i: from_node(n) for i, n in node_xml.items()}
    ways = {w.get('id'): w for w in root.findall('way')}
    selected = set()
    features = []
    model = {}

    def coords(w):
        return [nodes[n.get('ref')] for n in w.findall('nd')]

    site = sh.Polygon(coords(ways[CAMPUS]))
    assert site.is_valid and 1.5e6 < site.area < 3e6
    # Small contextual edge. No imported building from neighbouring compounds.
    edge = site.buffer(48, quad_segs=3)
    bank = site.buffer(90, quad_segs=3)

    def add(obj, name, geom):
        if geom is None or geom.is_empty:
            return
        key = obj.tag[0] + obj.get('id')
        assert geom.is_valid, (key, sh.is_valid_reason(geom))
        t = tags(obj)
        t.update(layerName=name, osmVersion=int(obj.get('version')), osmUpdated=obj.get('timestamp'))
        if not site.intersects(geom):
            t['outside'] = True
        features.append({'type': 'Feature', 'id': key, 'properties': t, 'geometry': geojson(geom)})
        selected.add(key)
        model[key] = geom

    add(ways[CAMPUS], 'boundary', site)
    outers = set()
    for rel in root.findall('relation'):
        t = tags(rel)
        if t.get('type') != 'multipolygon' or not layer(t):
            continue
        members = rel.findall('member')
        rings = {'outer': [], 'inner': []}
        for member in members:
            w = ways[member.get('ref')]
            poly = coords(w)
            if poly[0] != poly[-1]:
                raise ValueError(f"Inspect new multipart ring {w.get('id')} before updating data")
            rings[member.get('role') or 'outer'].append(sh.Polygon(poly))
        geom = sh.union_all(rings['outer']).difference(sh.union_all(rings['inner']))
        if site.intersects(geom):
            add(rel, layer(t), geom)
            outers.update(m.get('ref') for m in members if m.get('role') != 'inner')
            selected.update('w' + m.get('ref') for m in members)

    for wid, way in ways.items():
        if wid == CAMPUS or wid in outers:
            continue
        t = tags(way)
        name = layer(t)
        if not name:
            continue
        pts = coords(way)
        if name in {'road', 'waterway'}:
            geom = sh.LineString(pts)
            if name == 'road' and not site.intersects(geom) and t['highway'] not in {'primary','secondary','tertiary','residential'}:
                continue
            clip = edge if name == 'road' else bank
            if not clip.covers(geom):
                geom = dim_only(geom.intersection(clip), 1)
            if geom is None or geom.length < 1:
                continue
        else:
            if pts[0] != pts[-1]:
                continue
            geom = sh.Polygon(pts)
            if name == 'water':
                if not bank.covers(geom):
                    geom = dim_only(geom.intersection(bank), 2)
                if geom is None or geom.area < 1:
                    continue
            elif site.intersection(geom).area < 0.5 * geom.area:
                continue
        add(way, name, geom)

    for nid, node in node_xml.items():
        t = tags(node)
        if not t or not (t.get('name') or t.get('barrier') == 'gate'):
            continue
        geom = sh.Point(nodes[nid])
        if site.covers(geom):
            add(node, 'gate' if t.get('barrier') == 'gate' else 'poi', geom)

    features.sort(key=lambda f: f['id'])
    assert len(features) == len(model)
    counts = Counter(f['properties']['layerName'] for f in features)
    buildings = [f for f in features if f['properties']['layerName'] == 'building']
    roads = [f for f in features if f['properties']['layerName'] == 'road']
    area = sh.union_all([model[f['id']] for f in buildings]).area
    stats = {
        'campusAreaM2': round(site.area), 'buildingUnionM2': round(area),
        'namedBuildingFeatures': sum('name' in f['properties'] for f in buildings),
        'buildingPolygons': sum(len(sh.get_parts(model[f['id']])) for f in buildings),
        'buildingLevelsTagged': sum('building:levels' in f['properties'] for f in buildings),
        'buildingHeightsTagged': sum('height' in f['properties'] for f in buildings),
        'campusRoadLengthM': round(sum(site.intersection(model[f['id']]).length for f in roads)),
        'counts': dict(sorted(counts.items())),
    }
    out = {
        'type': 'FeatureCollection', 'attribution': CREDIT,
        'license': 'https://opendatacommons.org/licenses/odbl/1-0/',
        'source': URL, 'local': {'lon0': LON0, 'lat0': LAT0, 'xk': XK, 'zk': ZK},
        'stats': stats, 'features': features
    }
    payload = json.dumps(out, ensure_ascii=False, separators=(',', ':')) + '\n'
    (DATA / 'campus.geojson').write_text(payload, encoding='utf8')
    print(json.dumps(stats, indent=2))

    # Keep the minimal reproducible extract. Discard usernames, user IDs,
    # changesets and unrelated nearby features; preserve the OSM identifiers.
    for key in list(selected):
        if key.startswith('w'):
            selected.update('n' + n.get('ref') for n in ways[key[1:]].findall('nd'))
    source = ET.Element('osm', {'version':'0.6', 'generator':'SCU-Jiangan-3D', 'copyright': CREDIT})
    for row in root:
        if row.tag[0] + row.get('id', '') not in selected:
            continue
        item = copy.deepcopy(row)
        for k in ('uid', 'user', 'changeset', 'visible'):
            item.attrib.pop(k, None)
        item.tail = None
        item.text = None
        for child in item:
            child.tail = None
        source.append(item)
    return gzip.compress(ET.tostring(source, encoding='utf-8'), mtime=0)


if __name__ == '__main__':
    cli = argparse.ArgumentParser(description=__doc__)
    inputs = cli.add_mutually_exclusive_group()
    inputs.add_argument('--import-xml', type=Path, help='replace source with a filtered local OSM XML export')
    inputs.add_argument('--refresh', action='store_true', help='make one live API request and replace source')
    args = cli.parse_args()
    if args.refresh:
        req = Request(URL, headers={'User-Agent':'SCU-Jiangan-3D/1 (public campus mapping)'})
        with urlopen(req, timeout=90) as response:
            raw = response.read()
    elif args.import_xml:
        raw = args.import_xml.read_bytes()
    else:
        raw = gzip.decompress(SOURCE.read_bytes())
    archive = export(ET.fromstring(raw))
    if args.refresh or args.import_xml:
        SOURCE.write_bytes(archive)
