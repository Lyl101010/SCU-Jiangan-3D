"""Generate outlines for the two lines of the Arts College stone sign.

OFL 1.1, see public/licenses/font.txt and docs/HANYA.md. Both fonts are
local inputs. Only the contours and text metrics are retained.
"""
import argparse
import json
from pathlib import Path

from fontTools.pens.boundsPen import BoundsPen
from fontTools.ttLib import TTFont

from art_letters import profile

CHINESE = '四川大学艺术学院'
ENGLISH = 'Arts College of Sichuan University'
ROOT = Path(__file__).resolve().parents[2]


def sign(args):
    shapes, metrics = {}, {}
    for path, index, family, style, version, line in [
        (args.brush,-1,'Ma Shan Zheng','Regular','2.002',CHINESE),
        (args.serif,2,'Noto Serif CJK SC','Bold','2.003',ENGLISH)
    ]:
        with TTFont(path, fontNumber=index) as face:
            names = face['name']
            if (names.getDebugName(1) != family or names.getDebugName(2) != style or
                    not names.getDebugName(5).startswith('Version '+version) or face['head'].unitsPerEm != 1000):
                raise ValueError(f'Use {family} {style} {version}')
            glyphs, cmap = face.getGlyphSet(), face.getBestCmap()
            for char in dict.fromkeys(line):
                name = cmap[ord(char)]
                glyph = glyphs[name]
                if char != ' ':
                    shapes[char] = profile(glyphs, name)
                if line == ENGLISH:
                    box = BoundsPen(glyphs)
                    glyph.draw(box)
                    metrics[char] = [glyph.width, *(box.bounds or [])]
    total = sum(len(r) for parts in shapes.values() for polygon in parts for r in polygon)
    holes = sum(len(p)-1 for parts in shapes.values() for p in parts)
    def write(v):
        return json.dumps(v, ensure_ascii=False, separators=(',',':'))
    contents = ',\n'.join('    '+write(k)+':'+write(v) for k,v in shapes.items())
    source = '{\n  "metrics":'+write(metrics)+',\n  "shapes":{\n'+contents+'\n  }\n}\n'
    dest = ROOT/'data/passage-letters.json'
    print(len(shapes),'glyphs,',total,'points,',holes,'counters,',len(source.encode()),'bytes')
    if args.check:
        if source != dest.read_text():
            raise ValueError('Passage sign contours are out of date')
    else:
        dest.write_text(source)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('brush',type=Path)
    parser.add_argument('serif',type=Path)
    parser.add_argument('--check',action='store_true')
    sign(parser.parse_args())
