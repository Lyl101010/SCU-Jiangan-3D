"""Estimate the sun and field of view for the SCU summer lake study.

Run without arguments from any working directory. Optional --photo verifies
only selected EXIF measurements from the locally inspected campus photo.
Do not commit the photograph. The original camera's time is unverified.
"""
import argparse
from datetime import datetime, timedelta, timezone
from hashlib import sha256
import json
from math import asin, atan, atan2, cos, degrees, hypot, radians, sin
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
PHOTO = json.loads((ROOT/'data/library-grove-study.json').read_text())['summer']['exposure']
# WGS84 origin and axes from scripts/geo/extract.py
LONGITUDE, LATITUDE = 103.999, 30.560


def direction(stamp):
    """Geometric solar position, neglect refraction and local terrain.
    Low-order solar longitude and mean sidereal time, following the
    approximations at https://aa.usno.navy.mil/faq/sun_approx and
    https://aa.usno.navy.mil/faq/GAST . Treat UTC as UT1 here.
    """
    if stamp.utcoffset() is None:
        raise ValueError('The local time needs an explicit UTC offset')
    epoch = datetime(2000, 1, 1, 12, tzinfo=timezone.utc)
    days = (stamp - epoch).total_seconds() / 86400
    g = radians((357.529 + .98560028 * days) % 360)
    solar = radians((280.459 + .98564736 * days + 1.915*sin(g) + .020*sin(2*g)) % 360)
    tilt = radians(23.439 - .00000036 * days)
    ra = atan2(cos(tilt)*sin(solar), cos(solar))
    dec = asin(sin(tilt)*sin(solar))
    sidereal = (280.46061837 + 360.98564736629 * days) % 360
    h = radians(sidereal + LONGITUDE) - ra
    lat = radians(LATITUDE)
    east = -cos(dec) * sin(h)
    up = cos(lat)*cos(dec)*cos(h) + sin(lat)*sin(dec)
    south = sin(lat)*cos(dec)*cos(h) - cos(lat)*sin(dec)
    assert abs(hypot(east, up, south)-1) < 1e-10
    return east, up, south


def verify(path):
    from PIL import Image
    assert sha256(path.read_bytes()).hexdigest() == PHOTO['sha256'], 'Wrong file or a different encoding'
    with Image.open(path) as im:
        exif = im.getexif().get_ifd(34665)
        dt = datetime.strptime(exif[36867] + exif[36881], '%Y:%m:%d %H:%M:%S%z')
        assert dt.isoformat() == PHOTO['dateTimeOriginal']
        for tag, key in [(41989, 'focalLength35mm'), (34855, 'iso'), (33434, 'seconds'), (33437, 'fNumber')]:
            assert abs(float(exif[tag])-PHOTO[key]) < 1e-7
    print('Selected EXIF fields and file digest agree.')


def report():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--photo', type=Path)
    args = parser.parse_args()
    if args.photo:
        verify(args.photo)
    stamp = datetime.fromisoformat(PHOTO['dateTimeOriginal'])
    print('Assuming a rectilinear, uncropped 36 x 24 mm frame, vertical FOV',
          round(degrees(2*atan(12/PHOTO['focalLength35mm'])), 3))
    for delta in [-10, 0, 10]:
        t = stamp + timedelta(minutes=delta)
        x, y, z = direction(t)
        bearing = degrees(atan2(x, -z)) % 360
        print(t.isoformat(), 'bearing/elevation', round(bearing, 3), round(degrees(asin(y)), 3),
              'shadow in m for 1 m upright (east, south)', round(-x/y, 3), round(-z/y, 3))
        if not delta:
            print('unit (east, up, south)', tuple(round(v, 7) for v in (x, y, z)))


if __name__ == '__main__':
    report()
