"""Turn 24 selected glyphs into integer profiles for a physical campus sign.

Optional tool only. Uses the SC Bold face of Noto Sans CJK 2.004
(SIL OFL 1.1, public/licenses/font.txt), fontTools and Shapely.
No font or image is fetched. The application only reads the profiles.
"""
import argparse
import json
from math import hypot
from pathlib import Path

from fontTools.pens.basePen import BasePen
from fontTools.ttLib import TTFont
from shapely.geometry import Polygon
from shapely.geometry.polygon import orient

OUTPUT = Path(__file__).resolve().parents[2]/'data/art-letters.json'
LETTERS = 'COLLEGEofARTS四川大学艺术学院SICHUANUNIVERSITY'


class Recorder(BasePen):
    def __init__(self, glyphs):
        super().__init__(glyphs)
        self.rings = []

    def _moveTo(self, point):
        self.chain = [point]

    def _lineTo(self, point):
        self.chain.append(point)

    def _curveToOne(self, a, b, c):
        # Subdivide by the straight-line distance of the control polygon
        # before reducing the ring as a whole. Only CFF cubic curves here.
        p = self.chain[-1]
        count = 3+int(sum(hypot(x-u, y-v) for (x, y), (u, v) in
                           zip([p, a, b], [a, b, c]))/23.)
        for j in range(1, count+1):
            t = j/count
            q = 1-t
            self.chain.append(tuple(q**3*x + 3*q*q*t*y + 3*q*t*t*z + t**3*w
                                    for x, y, z, w in zip(p, a, b, c)))

    def _closePath(self):
        self.rings.append(Polygon(self.chain))


def profile(glyphs, name):
    pen = Recorder(glyphs)
    glyphs[name].draw(pen)
    # Nest rings independently of direction. Keep islands inside counters.
    solid = Polygon()
    for ring in sorted(pen.rings, key=lambda p: -p.area):
        if not ring.is_valid:
            raise ValueError(name+' has an invalid contour')
        solid = solid.symmetric_difference(ring)
    reduced = solid.simplify(2.35, preserve_topology=True)
    if reduced.symmetric_difference(solid).area > .025*solid.area:
        raise ValueError('Lost strokes in '+name)
    a, b, c, d = reduced.bounds

    def encode(ring):
        return [[round((x-a)*1000/(c-a)), round((y-b)*1000/(d-b))]
                for x, y in list(ring.coords)[:-1]]

    parts = reduced.geoms if reduced.geom_type == 'MultiPolygon' else [reduced]
    result = []
    for part in sorted(parts, key=lambda p: -p.area):
        shell = orient(part)
        rings = [encode(shell.exterior), *map(encode, shell.interiors)]
        if not Polygon(rings[0], rings[1:]).is_valid:
            raise ValueError('Invalid rounded polygon '+name)
        result.append(rings)
    return result


def main(args):
    with TTFont(args.font, fontNumber=2) as face:
        if not (face['name'].getDebugName(1) == 'Noto Sans CJK SC' and
                face['name'].getDebugName(2) == 'Bold' and
                face['name'].getDebugName(5).startswith('Version 2.004')):
            raise ValueError('Use Noto Sans CJK SC Bold 2.004')
        glyphs = face.getGlyphSet()
        names = face.getBestCmap()
        shapes = {ch: profile(glyphs, names[ord(ch)]) for ch in dict.fromkeys(LETTERS)}
    entries = [json.dumps(k, ensure_ascii=False)+':'+json.dumps(v, separators=(',', ':'))
               for k, v in shapes.items()]
    source = '{\n  '+',\n  '.join(entries)+'\n}\n'
    print(len(entries), 'shapes,', sum(len(r) for v in shapes.values() for p in v for r in p),
          'points,', len(source.encode()), 'bytes')
    if args.check:
        if OUTPUT.read_text() != source:
            raise ValueError('Profile file is out of date')
    else:
        OUTPUT.write_text(source)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('font', type=Path)
    parser.add_argument('--check', action='store_true')
    main(parser.parse_args())
