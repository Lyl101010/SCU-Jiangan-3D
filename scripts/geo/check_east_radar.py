"""East Garden historical radar comparison. No change to the scene or its heights.

Sources, attribution, geometry and limitations are in docs/FOOTPRINT_EVIDENCE.md.
This compares relative VV amplitudes. It does not recover heights or dates of work.
"""
import argparse
from datetime import datetime
from hashlib import sha256
from itertools import product
import json
from pathlib import Path
from urllib.request import urlopen
from xml.etree import ElementTree as ET

import numpy as np
from pyproj import Transformer
import rasterio as rio
from rasterio.windows import Window
from scipy.interpolate import CubicHermiteSpline, interp1d
import shapely as sh

from extract import LAT0, LON0, ROOT, XK, ZK

GEO = Transformer.from_crs(4979, 4978, always_xy=True)
DEM = 'https://copernicus-dem-30m.s3.amazonaws.com'
S1 = 'https://sentinel-s1-l1c.s3.eu-central-1.amazonaws.com/GRD'
TOWERS = ('w923118807', 'w923118700', 'w956998276', 'w956998275', 'w956998274')
# Relative orbit, ESA scene ID, SHA-256 of annotation bytes followed by
# the VV window (168 x 168, little-endian uint16, row-major).
SCENES = [
    (128, 'S1A_IW_GRDH_1SDV_20190801T110842_20190801T110907_028375_0334DE_A854',
     'd80e08f8c1946515de06466a410edcb68cb3d7703480a19b20015cc62e85b29d'),
    (62, 'S1A_IW_GRDH_1SDV_20190808T230436_20190808T230501_028484_033836_D2E2',
     'f1d7024949edbc4ddb561c22fc5c2a010abf9c8ca0d837ec1e5f7b643d2f6716'),
    (128, 'S1A_IW_GRDH_1SDV_20191105T110845_20191105T110910_029775_0364EE_1C25',
     'f561de9445818416191f9cbaebcddcc09a7ce46438028f7b2c1f6f6855c7b261'),
    (62, 'S1A_IW_GRDH_1SDV_20191112T230438_20191112T230503_029884_0368B9_9ED2',
     '2af5c9495acf74b4a267f84fc37bb515366fd6145196a07cb5dca7aadbbcfe04'),
    (128, 'S1A_IW_GRDH_1SDV_20200104T110843_20200104T110908_030650_03833D_D203',
     '03019bc62c2f150381fe34eba7498c685087c7eb638d10b4321ca904f857da50'),
    (62, 'S1A_IW_GRDH_1SDV_20200111T230436_20200111T230501_030759_0386F9_48C4',
     '8c327491ea36b73e0844f0e721a4fcfad1415b0a7a060f06fa07621b54877f89'),
    (128, 'S1A_IW_GRDH_1SDV_20200304T110842_20200304T110907_031525_03A1B2_ACA6',
     '915ad7ba494764fe55a4e5817e2efb18585e7b51681b50456cda46355f5c0601'),
    (62, 'S1A_IW_GRDH_1SDV_20200311T230435_20200311T230500_031634_03A563_FB7B',
     '9b459816ddcf03b84b9a159204260d4adc156456b02367c7307c2e75275fa67f'),
    (62, 'S1A_IW_GRDH_1SDV_20200603T230438_20200603T230503_032859_03CE59_B429',
     '62aece2ec9722d0b069a8253aa8567e494a1a42ab403fe71c1d2991bc4902eed'),
    (128, 'S1A_IW_GRDH_1SDV_20200608T110846_20200608T110911_032925_03D05D_07E8',
     'acca477fd98cca4f2c602ea023800611081864686833dd5d30f3a662f252036a'),
    (62, 'S1A_IW_GRDH_1SDV_20200802T230442_20200802T230507_033734_03E8EF_0F05',
     'e54169bf97b1bdabeebf3028915a0e54a8e16070b86223227ea2b73ef27c1fd3'),
    (128, 'S1A_IW_GRDH_1SDV_20200807T110849_20200807T110914_033800_03EB2C_C1D1',
     'c3e08b7e6a3056dc518c2d515811312df3f77963882c909f26de4979357aeb04'),
    (62, 'S1A_IW_GRDH_1SDV_20200907T230444_20200907T230509_034259_03FB3E_4417',
     '79cf14012aa4d449f497e51cb618c87ec2ff99ec174e887aa7481939a56ebd9c'),
    (128, 'S1A_IW_GRDH_1SDV_20200912T110851_20200912T110916_034325_03FD9C_9350',
     '3087985db51448e5cb5d25a880435098a08056a646a9803436cddfcfdf00cac6'),
    (62, 'S1A_IW_GRDH_1SDV_20201106T230445_20201106T230510_035134_0419C4_0A1E',
     'e57a601d4ffed375689776abdc951d75cc653961636619ca2324bc1b0270c539'),
    (128, 'S1A_IW_GRDH_1SDV_20201111T110852_20201111T110917_035200_041C25_BD97',
     '9cfb85fd6ae1cf51e37f676799267b775c872ff027bd0944e327dc94f6eec177'),
    (128, 'S1A_IW_GRDH_1SDV_20210203T110848_20210203T110913_036425_0446A2_E029',
     '9f28636cb1ddff39c947ad8fd96cc7b5576b9abaebfcb95932905ebbe3264e45'),
    (62, 'S1A_IW_GRDH_1SDV_20210210T230441_20210210T230506_036534_044A58_D133',
     'f0bf40554e1fd7cbafd6e743a5afd76e081c9dd4de5ceaeb08436a15d32240e2'),
    (128, 'S1A_IW_GRDH_1SDV_20210603T110851_20210603T110916_038175_04816B_304E',
     'dee72b206c8dadddc6d1442b3e4b16edcb046c3b0bfaf7fc0e887378c1815a90'),
    (62, 'S1A_IW_GRDH_1SDV_20210610T230444_20210610T230509_038284_04848D_5277',
     '6a5dddf0137ea3df30e2cf93917dbee9f7de32187988080dd4675ffb99a14f95'),
    (62, 'S1A_IW_GRDH_1SDV_20210902T230449_20210902T230514_039509_04AB31_409B',
     'c4f57176787cbc437a4735506028b38b417190d8dd5c42d93d03608f079fa057'),
    (128, 'S1A_IW_GRDH_1SDV_20210907T110857_20210907T110922_039575_04AD91_F4AF',
     '4842a6953e0cacfff884170821806968420cfc0421fd2a12d01b1e1b804031e0'),
    (128, 'S1A_IW_GRDH_1SDV_20220902T110903_20220902T110928_044825_055A7C_A02B',
     '71e0c2f5953f9d9d56a7339829e5fac5a3ebc42206958530319ad38be71f8f97'),
    (62, 'S1A_IW_GRDH_1SDV_20220909T230455_20220909T230520_044934_055E17_CCBE',
     '5532f0a23f92ecf7dbbab6966cf92579e7b01d5f984aeaf9ababb77cfdd83381'),
]


def read_window(path, url, win, fetch):
    if fetch and not path.exists():
        with rio.open(url) as src:
            if win.col_off < 0 or win.row_off < 0 or win.width * win.height > 168**2:
                raise ValueError(f'Unexpected window: {win}')
            np.save(path, src.read(1, window=win))
    data = np.load(path, allow_pickle=False)
    if data.shape != (win.height, win.width):
        raise ValueError(f'{path}: incomplete window')
    return data


def elevation(cache, fetch):
    tiles = []
    for east, col, digest in (
        (103, 3587, '83361aecfcea14a4bfb45398564c43ce5cc2f1fc1914ff596f07ac6bafd05224'),
        (104, 1, 'fca2b22d65fc8e11994b47ea25077aefe82a2f0992e5ebce1acef08c31323359'),
    ):
        tag = f'Copernicus_DSM_COG_10_N30_00_E{east}_00_DEM'
        a = read_window(cache / f'{tag}.npy', f'{DEM}/{tag}/{tag}.tif', Window(col, 1562, 13, 11), fetch)
        if sha256(a.astype('<f4').tobytes()).hexdigest() != digest:
            raise ValueError('GLO-30 crop changed')
        tiles.append(a)
    geoid = read_window(cache / 'us_nga_egm08_25.npy', 'https://cdn.proj.org/us_nga_egm08_25.tif',
                        Window(6815, 1425, 3, 3), fetch)
    if sha256(geoid.astype('<f4').tobytes()).hexdigest() != '87bd6838b2df6b3e9a32f2153d459a9bf2d0ceb82c64ccdb7f34ae5b3be6582e':
        raise ValueError('EGM2008 crop changed')
    terrain, offset = np.median(tiles), np.median(geoid)
    print('DSM and geoid medians, ellipsoid reference (m)', np.round([terrain, offset, terrain + offset], 2))
    return round(float(terrain + offset))


def grid(raw, height):
    """Project ECEF points into native GRD lines/samples and check against product control points."""
    root = ET.fromstring(raw)
    info = root.find('imageAnnotation/imageInformation')
    start = datetime.fromisoformat(info.findtext('productFirstLineUtcTime'))
    interval = float(info.findtext('azimuthTimeInterval'))
    spacing = float(info.findtext('rangePixelSpacing'))

    def time(s):
        return (datetime.fromisoformat(s) - start).total_seconds()

    states = root.findall('generalAnnotation/orbitList/orbit')
    position, velocity = [np.array([[float(s.findtext(k + '/' + a)) for a in 'xyz'] for s in states])
                          for k in ('position', 'velocity')]
    orbit = CubicHermiteSpline([time(s.findtext('time')) for s in states], position, velocity)
    rows = root.findall('coordinateConversion/coordinateConversionList/coordinateConversion')
    params = [[float(r.findtext('sr0')), *map(float, r.findtext('srgrCoefficients').split())] for r in rows]
    coefficients = interp1d([time(r.findtext('azimuthTime')) for r in rows], params,
                            axis=0, bounds_error=False, fill_value='extrapolate')

    def project(lon, lat, h):
        points = np.column_stack(GEO.transform(lon, lat, h))
        seconds = np.full(len(points), 12.5)
        # Closest approach in the Earth-fixed frame. Interpolate the product's
        # slant-to-ground range polynomials in slow time.
        for _ in range(4):
            delta, speed = orbit(seconds) - points, orbit(seconds, 1)
            seconds -= (speed * delta).sum(1) / (speed**2 + delta * orbit(seconds, 2)).sum(1)
        slant = np.linalg.norm(orbit(seconds) - points, axis=1)
        params = coefficients(seconds).T
        ground = np.polynomial.polynomial.polyval(slant - params[0], params[1:], tensor=False)
        return np.column_stack([seconds / interval, ground / spacing])

    fields = ('longitude', 'latitude', 'height', 'line', 'pixel')
    controls = np.array([[float(p.findtext(k)) for k in fields]
                         for p in root.findall('geolocationGrid/geolocationGridPointList/geolocationGridPoint')])
    residual = np.abs(project(*controls[:, :3].T) - controls[:, 3:]).max(axis=0)
    if np.max(residual) >= 1:
        raise ValueError(f'Check source geolocation, max line/sample discrepancy {residual}')
    # The linear map only spans the five towers, not the entire radar scene.
    x, z, h = np.array([[110, -520, 0], [210, -520, 0], [110, -420, 0], [110, -520, 50]]).T
    pixels = project(LON0 + x/XK, LAT0 - z/ZK, h + height)
    vectors = (pixels[1:] - pixels[0]) / np.array([[100], [100], [50]])
    samples = np.array(list(product((-170, 170), (-110, 110), (-5, 60))))
    u, v, dh = samples.T
    exact = project(LON0 + (u + 110)/XK, LAT0 + (520 - v)/ZK, dh + height)
    if np.max(np.abs(pixels[0] + samples @ vectors - exact)) > .1:
        raise ValueError('Local approximation differs from the product projection by more than 0.1 pixel')
    row, col = pixels[0].round().astype(int) - 84
    return Window(int(col), int(row), 168, 168), pixels[0] - [row, col], vectors, residual


def scene(cache, fetch, tag, digest, height):
    date = tag.split('_')[4][:8]
    prefix = f'{S1}/{date[:4]}/{int(date[4:6])}/{int(date[6:])}/IW/DV/{tag}'
    xml = cache / f'{tag}.xml'
    if fetch and not xml.exists():
        with urlopen(f'{prefix}/annotation/iw-vv.xml', timeout=60) as response:
            xml.write_bytes(response.read())
    raw = xml.read_bytes()
    win, origin, axes, error = grid(raw, height)
    amplitude = read_window(cache / f'{tag}.npy', f'{prefix}/measurement/iw-vv.tiff', win, fetch)
    if sha256(raw + amplitude.astype('<u2').tobytes()).hexdigest() != digest:
        raise ValueError(f'{tag}: source or VV window changed')
    return amplitude, origin, axes, error


def neighbours(plans, records):
    # Estimate overlap from nearby buildings, including the background outside campus.
    blocks = [(np.array(b['plan'][0]), b['height']) for b in records if b['id'] not in TOWERS]
    context = json.loads((ROOT / 'public/data/context.json').read_bytes())
    blocks.extend((np.asarray(points), height) for height, points in context['buildings'])
    site = sh.union_all([sh.Polygon(p) for p in plans])
    return [(p, h) for p, h in blocks if sh.Polygon(p).distance(site) < 150]


def measure(plans, others, amplitude, origin, axes, cap, dz):
    """Cells reached by the upper half but not by the lower half or nearby buildings."""
    def prism(plan, height):
        a = (plan - [110, -520]) @ axes[:2] + origin + dz * axes[2]
        b = a + height * axes[2]
        faces = [sh.Polygon(a), sh.Polygon(b)]
        for i in range(len(a)):
            faces.append(sh.Polygon([a[i-1], a[i], b[i], b[i-1]]))
        return sh.union_all(faces)

    full = [prism(p, cap) for p in plans]
    extent = sh.union_all(full)
    obstacles = sh.union_all([g for p, h in others if extent.intersects(g := prism(p, h))])
    reference = np.median(amplitude)
    result = []
    for i, plan in enumerate(plans):
        part = full[i] - sh.union_all(full[:i] + full[i+1:]) - prism(plan, cap/2) - obstacles
        r0, c0, r1, c1 = part.bounds
        if min(r0, c0) < 0 or max(r1, c1) >= 168:
            raise ValueError('Tower outside study window')
        r, c = np.mgrid[int(r0):int(r1)+1, int(c0):int(c1)+1]
        keep = sh.contains_xy(part, r, c)
        values = amplitude[r[keep], c[keep]]
        if not len(values) or np.median(values) <= 0:
            raise ValueError('Insufficient upper mask samples')
        result.append([len(values), 20 * np.log10(np.median(values) / reference)])
    return np.array(result)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--cache', type=Path, default=ROOT / 'artifacts/east-radar')
    parser.add_argument('--fetch', action='store_true', help='Read missing public annotations and raster windows')
    args = parser.parse_args()
    if args.fetch:
        args.cache.mkdir(exist_ok=True, parents=True)
    records = json.loads((ROOT / 'public/data/layout.json').read_bytes())['buildings']
    plans = [np.array(next(b['plan'][0] for b in records if b['id'] == key)) for key in TOWERS]
    others = neighbours(plans, records)
    with rio.Env(GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR', GDAL_HTTP_TIMEOUT='45',
                 GDAL_HTTP_CONNECTTIMEOUT='12', GDAL_PAM_ENABLED='NO', GDAL_HTTP_MULTIRANGE='SERIAL'):
        height = elevation(args.cache, args.fetch)
        print('date, orbit, max control error, counts, median relative VV (dB), sensitivity min/max for East 4–8')
        for orbit, tag, digest in SCENES:
            a, origin, axes, error = scene(args.cache, args.fetch, tag, digest, height)
            study = np.array([measure(plans, others, a, origin, axes, cap, dz)
                              for cap, dz in product((45, 50, 55), (-5, 0, 5))])
            levels = study[:, :, 1]
            print(tag.split('_')[4][:8], orbit, error.round(3), study[4, :, 0].astype(int),
                  levels[4].round(1), levels.min(axis=0).round(1), levels.max(axis=0).round(1), flush=True)


if __name__ == '__main__':
    main()
