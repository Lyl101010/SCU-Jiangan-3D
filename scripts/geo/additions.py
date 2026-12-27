"""Rebuild the estimated supplementary layer from reviewed local control points.
All positions are X east and Z south, in metres at the base map origin.
See docs/OSM.md for evidence, dated imagery, credits and limitations.
"""
from __future__ import annotations

from collections import Counter
import json

import shapely as sh
from shapely import affinity as af
from shapely.geometry import LineString, Polygon, box, shape

from extract import DATA, LON0, LAT0, XK, ZK, geojson


def local(feature):
    return af.affine_transform(shape(feature['geometry']),
                               [XK, 0, 0, -ZK, -LON0 * XK, LAT0 * ZK])


def at(geom, x, z, angle):
    return af.translate(af.rotate(geom, angle, origin=(0, 0)), x, z)


def rect(x, z, w, d, angle):
    return at(box(-w / 2, -d / 2, w / 2, d / 2), x, z, angle)


def residence(x, z, w, d, angle):
    # End stairs and short central bay are inferred, not surveyed.
    body = box(-w / 2, -d / 2, w / 2, d / 2)
    bays = [box(-w / 2, -d / 2 - 3, -w / 2 + 9, 1),
            box(w / 2 - 9, -d / 2 - 3, w / 2, 1), box(-6, 0, 6, d / 2 + 2)]
    return at(sh.union_all([body, *bays]), x, z, angle)


def quad(x, z, w, d, court_w, court_d, angle):
    outer = box(-w / 2, -d / 2, w / 2, d / 2)
    court = box(-court_w / 2, -court_d / 2, court_w / 2, court_d / 2)
    return at(outer.difference(court), x, z, angle)


data = json.loads((DATA / 'campus.geojson').read_text(encoding='utf-8'))
base = {f['id']: local(f) for f in data['features']}
boundary = base['w342761481']
ov = json.loads((DATA / 'overture.geojson').read_text(encoding='utf-8'))
extra = []
geoms = {}


def add(key, layer_name, geom, source, confidence, **attrs):
    fid = 'e-' + key
    assert fid not in geoms and geom.is_valid and not geom.is_empty, fid
    tags = dict(layerName=layer_name, source=source, confidence=confidence, **attrs)
    extra.append(dict(type='Feature', id=fid, properties=tags, geometry=geojson(geom)))
    geoms[fid] = geom


def building(key, geom, floors, kind='lab', name='', source='S2+SCU', **attrs):
    if name:
        attrs['name'] = name
    add(key, 'building', geom, source, 'estimated', kind=kind,
        floors=floors, floorSource='estimated', **attrs)


def road(key, coords, highway='footway', source='S2+SCU+OSM', **attrs):
    add(key, 'road', LineString(coords), source, 'estimated', highway=highway, **attrs)


def plaza(key, geom):
    add(key, 'plaza', geom, 'S2+SCU+OSM', 'estimated', place='square')


# Overture 2026-11-18.0, building partition 00465. Keep only footprints
# independently supported by an institutional plan or a 2026 image signature.
# Values are candidate key, visual floor count and an optional verified name.
review = {
    '346c64d9': ('north-workshop', 1, ''),
    '83d527b6': ('east-grove-w', 1, ''),
    '48b094ff': ('east-grove-e', 1, ''),
    '3591c8bb': ('nw-a', 1, ''),
    'de4d839b': ('nw-b', 1, ''),
    'f65a92ec': ('nw-c', 5, ''),
    # The enclosed OSM point names a shop. The SCU pin sits by another
    # frontage, so keep the building itself unnamed (EAST_SERVICES.md).
    'b49584d2': ('east-services', 2, ''),
    '25faa470': ('nw-research', 10, '多学科交叉研究创新大楼'),
    'eb78c545': ('engineering', 2, '卓越工程师教学训练中心'),
    'f4f7d775': ('nw-hall', 1, ''),
    'a29ad359': ('nw-annex', 2, ''),
    'e7d32fd4': ('west-services', 1, ''),
    'e7df32f4': ('east-annex', 2, ''),
    '5e108fe1': ('west-a', 1, ''),
    'b53abaf9': ('west-b', 1, ''),
}
crowns = {'nw-hall': 6.52, 'nw-a': 5.45, 'nw-b': 5.76, 'west-a': 4.75,
          'west-b': 4.75, 'west-services': 5.14}
for f in ov['features']:
    key, floors, name = review[f['id'][:8]]
    footprint = local(f)
    if key == 'north-workshop':
        footprint = af.translate(footprint, xoff=2.2)
    if key == 'nw-hall':
        # Its detected roof overhangs the approximate campus boundary by < 2 m.
        footprint = footprint.intersection(boundary.buffer(-0.5))
    if key == 'nw-annex':
        # Simplify a narrow notch and a small sliver in the northern parapet.
        footprint = af.translate(footprint.simplify(2.4, preserve_topology=True), yoff=-2.5)
    label = {'name': name} if name else {}
    if key in crowns:
        label.update(roofEstimate=crowns[key])
    if key == 'north-workshop':
        label.update(roofEstimate=11.2)
    if key in ('east-grove-w', 'east-grove-e'):
        label.update(roofEstimate=4.25 if key.endswith('-w') else 4.55)
    if key == 'nw-research':
        label.update(minFloors=10, roofEstimate=46.2)
    if key == 'nw-annex':
        label.update(roofEstimate=9.4)
    if key == 'nw-c':
        label.update(roofEstimate=21.0)
    if key == 'engineering':
        label.update(designRidge=15.0)
    kind = 'shop' if key in {'east-services', 'west-services', 'west-a', 'west-b'} else 'lab'
    add(key, 'building', footprint, 'Overture+S2+SCU', 'inferred',
        gersId=f['id'], floors=floors, floorSource='estimated', kind=kind, **label)


# Southern grounds. The OSM college polygon is a parcel, not a roof.
# The two occupied wings have separate opening notices. Model them separately.
building('pitt-n', quad(889, 101, 70, 47, 35, 15, -39), 6,
         kind='college', name='匹兹堡学院大楼北楼', source='S2+SCUPI+OSM')
building('pitt-s', quad(938.34, 158, 77, 69, 41, 17, -39), 6,
         kind='college', name='匹兹堡学院大楼南楼', source='S2+SCUPI+OSM')
# The blue roof south of the white forecourt casts a shadow in winter.
building('south-canteen', rect(937, 293, 58, 34, -32), 3,
         kind='canteen', name='江安南区食堂', source='S2+SCU+HQ')
# These are schematic massing elements. The project ID suffix is not a dorm
# number and is deliberately excluded from public place names.
for tag, x, z, w, angle in [
    ('b', 861, 327, 71, -18), ('c', 995, 350, 76, -38)
]:
    building('south-dorm-' + tag, residence(x, z, w, 17, angle), 15,
             kind='dorm', name='江安南区学生宿舍')
building('south-dorm-d', LineString([(1036, 322), (1081, 287), (1048, 245)]).buffer(
    8.5, cap_style='flat', join_style='mitre'), 15,
    kind='dorm', name='江安南区学生宿舍')
# Southern pedestrian bridge and approaches. Its elevation is resolved in 3D.
road('south-bridge', [(716, 65), (761, 124)], bridge='yes', layer='1',
     name='南区过街天桥', source='S2+SCU')
road('bridge-north', [(647.73, 108.45), (693, 74), (716, 65)])
road('bridge-south', [(761, 124), (783, 142), (811, 124), (834, 111)])
road('south-spine', [(783, 142), (836, 204), (866, 225), (872, 247), (888, 285),
                     (910, 328), (925, 368), (941, 408)], 'service')
road('south-walk', [(834, 111), (872, 172.6), (909, 212), (940, 215),
                    (988, 294), (1009, 314)], 'pedestrian')
road('south-loop', [(792, 269), (795, 305), (819, 364), (921, 334),
                    (966, 318), (1010, 289), (1041, 258)], 'service')
road('south-east', [(941, 408), (973, 389), (1033, 340), (1103, 285)], 'pedestrian')
road('south-court', [(795, 305), (801, 292), (806, 272), (833, 243), (866, 225)])
road('south-front', [(836, 204), (872, 172.6), (877.25, 154.66),
                     (882.99, 147.44), (934.28, 105.9)],
     'pedestrian', source='S2+SCUPI+OSM')
plaza('south-forecourt', rect(869, 185, 43, 31, -39))
add('south-terrace', 'plaza', rect(919.5, 265, 60, 30, -32).difference(
    base['w1007530147'].buffer(.6, join_style='mitre')),
    'S2+SCU+OSM+HQ', 'estimated', place='square')
add('south-court-sport', 'sport', rect(1071, 341, 63, 29, -38),
    'S2', 'estimated', leisure='pitch')

# East gate and independent college site. Three recorded buildings already
# correspond to the college's published total. Do not fill the phase-II fields.
# University plan and oblique roof imagery show attached wings and a
# central volume, with a projecting hall on the east side.
arts = at(Polygon([(-36, -30), (46, -30), (46, -13), (69, -13), (69, 18),
                   (46, 18), (46, 42), (40, 46), (-21, 43), (-21, -18),
                   (-36, -18)]), 576, -245, -37)
building('art-center', arts, 14, kind='college', roofEstimate=56.0, name='多学科交叉融合平台及艺术教育中心')
plaza('art-apron', at(Polygon([(-40, -45), (51, -45), (51, -18), (73, -18),
                              (73, 23), (51, 23), (51, 51), (-25, 51),
                              (-25, -11), (-40, -11)]), 576, -245, -37))
road('art-lane', [(576.62, -315.8), (608.02, -325.47), (659.97, -258.19),
                  (660.21, -239.59), (583.54, -181.82), (562, -190)])
road('art-west', [(562, -190), (509.24, -260.48)])
road('art-walk', [(562, -190), (584, -155), (548, -129), (529.86, -52.23)])
add('east-basketball', 'sport', rect(587, -104, 61, 31, -37),
    'SCU+S2', 'estimated', leisure='pitch', sport='basketball')
road('east-approach', [(529.86, -52.23), (580, -60), (628, -99), (637, -125)])
road('east-spur', [(647.73, 108.45), (697, 71), (721, 29), (637, -125)], 'service')
road('reconstruction-main', [(587.45, -372.29), (626, -326), (673, -367),
                             (707, -392), (739, -419), (771, -444)], 'service')
road('reconstruction-loop', [(626, -326), (679, -258), (798, -350),
                             (819, -376), (771, -444)])
road('reconstruction-court', [(707, -392), (735, -355), (756, -333), (754, -316)])
plaza('reconstruction-plaza', rect(733, -356, 22, 24, -38))

# North and west service roads, with approximate connections to the OSM graph.
road('north-lab', [(-808.3, -455), (-819, -455), (-880, -446),
                   (-932, -442), (-971, -435)], 'service')
road('north-quad', [(-971, -435), (-988, -427), (-974, -345),
                    (-913, -355), (-811, -377), (-789, -359)], 'service')
road('north-lab-walk', [(-880, -446), (-880, -410), (-871, -382), (-852, -369)])
road('north-works', [(-718, -455), (-659, -465), (-589, -484), (-553, -438)])
road('nx-court', [(-442, -479), (-455, -489), (-531, -471), (-541, -530),
                  (-546, -570), (-550, -591)], 'service')
road('west-lab', [(-1043.16, -224.77), (-1074, -211), (-1148, -205),
                  (-1132, -136), (-1113.04, -56.95)], 'service')
road('west-spur', [(-1113.04, -56.95), (-1037, -72), (-963, -87), (-921, -96)])
road('east-dorm', [(163.26, -450.71), (132, -443), (94, -418),
                   (73, -403), (60, -432), (33, -441), (10, -473),
                   (-9, -526), (-12, -567), (9, -595)], 'service')
road('east-dorm-cross', [(-9, -526), (16, -511), (38, -512), (63, -531),
                         (70, -568), (88, -569)])
road('east-dorm-walk', [(73, -403), (61, -464), (59, -486), (83, -503)])
road('east-dorm-lane', [(61, -464), (83, -481), (127.22, -502.34)])

# OSM separates the lake and river but omits the greenway shown by
# the campus GIS. Its path is estimated within the strip of dry land.
road('lakeside', [(-403.88, 245.99), (-411, 221), (-416, 196), (-421, 176),
                  (-431, 147), (-444, 115), (-451, 95), (-456, 72),
                  (-459, 49), (-458, 27), (-454, 4), (-453, -21),
                  (-465, -50), (-483, -75), (-496, -112), (-496, -136),
                  (-482, -166), (-461, -194), (-434, -218), (-411, -232),
                  (-391, -240), (-368, -235), (-337, -219), (-311, -215),
                  (-276, -233), (-250, -250), (-219.16, -277.48)],
     name='环湖绿道', source='SCU-GIS+OSM')
road('lakeside-west', [(-496, -112), (-517, -121), (-539, -119),
                       (-554, -102), (-576, -92), (-595, -100.72)],
     source='SCU-GIS+OSM')
road('lakeside-north', [(-434, -218), (-445, -231), (-455, -244)],
     source='SCU-GIS+OSM')

# Two low blocks inside the mapped parcel, plus campus pedestrian links.
building('security-n', rect(-945.78, -37.06, 35.5, 7.7, -12.36), 2, kind='shop', name='保卫处', source='OSM+SCU-GIS+SCU', siteId='w1054316581')
building('security-s', rect(-942.74, -23.18, 35.5, 7.7, -12.36), 2, kind='shop', name='保卫处', source='OSM+SCU-GIS+SCU', siteId='w1054316581')
road('security-walk', [[-909.48, -37.72], [-924.72, -34.4], [-944.26, -30.12], [-955.01, -27.77]], source='OSM+SCU-GIS')
road('wen-west', [[304.05, -330.17], [324.9, -302.54], [328.53, -292.75], [324.16, -276.94], [299.81, -256.08], [278.25, -239.83], [273.06, -233.42], [265.07, -227.4]], source='OSM+SCU-GIS+S2')
road('wen-middle', [[394.67, -278.09], [374.5, -304.85], [368.68, -314.24], [356.64, -330.21]], source='OSM+SCU-GIS+S2')
road('wen-east', [[403.21, -410.54], [424.92, -381.67], [435.35, -371.99], [444.16, -363.61], [461.02, -341.25], [467.77, -332.29]], source='OSM+SCU-GIS+S2')
road('wen-court', [[401.83, -336.71], [431.38, -358.98], [444.16, -363.61], [467.43, -379.26], [484.2, -391.9], [498.58, -402.73], [517.91, -416.69]], source='OSM+SCU-GIS+S2')

def serialize():
    out = {
        'type': 'FeatureCollection',
        'attribution': ('© OpenStreetMap contributors. Overture Maps 2026-11-18.0. '
                        'Qian Shi et al. 2023, doi:10.5281/zenodo.8174931, CC BY 4.0. '
                        'Contains modified Copernicus Sentinel data 2026.'),
        'license': 'https://opendatacommons.org/licenses/odbl/1-0/',
        'local': data['local'],
        'features': sorted(extra, key=lambda f: f['id']),
    }
    return json.dumps(out, ensure_ascii=False, separators=(',', ':')) + '\n'


if __name__ == '__main__':
    (DATA / 'additions.geojson').write_text(serialize(), encoding='utf-8')
    print(Counter(f['properties']['layerName'] for f in extra))
