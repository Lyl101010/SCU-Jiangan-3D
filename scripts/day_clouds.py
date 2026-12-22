"""Generate a linear RGB sky data map. Not part of the site build.

Use Pillow from scripts/requirements.txt and a C++17 compiler. No external
image, network, rendering API or GPU is used. See docs/DAYLIGHT.md.
"""
import argparse
from hashlib import sha256
import os
from pathlib import Path
import subprocess
from tempfile import TemporaryDirectory
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
DEFAULT = ROOT/'public/data/cumulus.webp'


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--out', type=Path, default=DEFAULT)
    parser.add_argument('--size', type=int, default=1104)
    args = parser.parse_args()
    if not 128 <= args.size <= 4096:
        parser.error('Use a side length in the range 128 to 4096.')
    if args.out.resolve() == DEFAULT and args.size != 1104:
        parser.error('Use --out for diagnostic sizes. The site expects 1104 pixels.')
    with TemporaryDirectory() as location:
        binary = Path(location)/'clouds'
        subprocess.run([os.environ.get('CXX','c++'), '-O3', '-std=c++17',
                        ROOT/'scripts/clouds.cpp','-o',binary], check=True)
        pixels = subprocess.check_output([binary,str(args.size)])
    if len(pixels) != 3*args.size**2:
        raise SystemExit('Incomplete hemisphere')
    image = Image.frombytes('RGB',(args.size,args.size),pixels)
    image.save(args.out,format='WEBP',quality=85,method=6)
    data = args.out.read_bytes()
    print(args.out,len(data),sha256(data).hexdigest())


if __name__=='__main__':
    main()
