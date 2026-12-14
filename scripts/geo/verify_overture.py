"""Optional live audit of the Overture Maps excerpt. Requires pyarrow==26.0.1.
The monthly source is rotated upstream. The checked-in excerpt is sufficient
for all normal builds and offline tests. This script never alters project data.
"""
import hashlib
import json
import tempfile
from urllib.request import Request, urlopen

import pyarrow.compute as pc
import pyarrow.parquet as pq
import shapely as sh

from extract import DATA

# The STAC bbox for item 00465 intersects Jiang'an. These ranges are the file
# metadata and row groups 11 and 14 (zero-based), for this exact release only.
URL = (
    'https://overturemaps-us-west-2.s3.us-west-2.amazonaws.com/'
    'release/2026-11-18.0/theme=buildings/type=building/'
    'part-00465-0c231cb6-3345-5259-ace1-acf4ab13cce3-c000.zstd.parquet'
)
RANGES = [
    (503542603, 504220284, '415420c717bcac72a098e484c3ddeaea37c1adf3c70e03884c8dc63bae281788'),
    (44923269, 48704907, '8a8882ea863febf99f38cffb1620159307f772c65d49735247d7ac45a393f345'),
    (56684418, 61144303, '0919eac17d0c9cc15b895dc27ca24b160805ddfc500788743326848a90ffcd92')
]


def audit():
    data = json.loads((DATA / 'overture.geojson').read_text(encoding='utf-8'))
    features = {f['id']: f for f in data['features']}
    with tempfile.TemporaryFile() as sparse_file:
        sparse_file.write(b'PAR1')
        for first, end, digest in RANGES:
            request = Request(URL, headers={'Range': f'bytes={first}-{end - 1}'})
            with urlopen(request, timeout=45) as res:
                if res.status != 206:
                    raise RuntimeError('Expected a partial HTTP response. Stopping before bulk transfer.')
                chunk = res.read(end - first + 1)
                if len(chunk) != end - first or hashlib.sha256(chunk).hexdigest() != digest:
                    raise ValueError('The upstream object has changed. Review the new release separately.')
                sparse_file.seek(first)
                sparse_file.write(chunk)
        sparse_file.flush()
        source = pq.ParquetFile(sparse_file).read_row_groups([11, 14],
            columns=['id', 'bbox', 'sources', 'geometry'])
    for key, cmp, bound in (
        ('xmin', pc.less, 104.012), ('xmax', pc.greater, 103.985),
        ('ymin', pc.less, 30.568), ('ymax', pc.greater, 30.552)
    ):
        source = source.filter(cmp(pc.struct_field(source['bbox'], key), bound))
    assert source.num_rows == 1503
    for row in source.to_pylist():
        if row['id'] not in features:
            continue
        feature = features.pop(row['id'])
        for key, value in feature['properties'].items():
            assert row['sources'][0][key] == value, row['id']
        geom = sh.orient_polygons(sh.from_wkb(row['geometry']))
        assert geom.geom_type == 'Polygon' and not geom.interiors
        coords = [[round(x, 8), round(y, 8)] for x, y in geom.exterior.coords]
        assert feature['geometry'] == {'type': 'Polygon', 'coordinates': [coords]}, row['id']
    assert not features, features.keys()
    print(f"Checked {len(data['features'])} Overture geometries and provenance records in "
          f"{sum(b-a for a,b,_ in RANGES)} downloaded bytes.")


if __name__ == '__main__':
    audit()
