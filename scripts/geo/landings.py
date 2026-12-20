"""Read-only landing and access checks. See docs/LANDINGS.md for interpretation."""
from __future__ import annotations

import argparse
import base64
from collections import deque
import hashlib
import json
import math
from pathlib import Path
import subprocess

import numpy as np
import shapely as sh

ROOT = Path(__file__).resolve().parents[2]
DATA = ROOT / 'public' / 'data'


def bundle():
    exe = ROOT / 'node_modules' / '.bin' / 'esbuild'
    if not exe.is_file():
        raise SystemExit('Install the development dependencies first with npm ci.')
    # The optional near-tree module loads via fetch in the browser. Substitute
    # a local JSON reader and a blank texture for the CPU geometry pass only.
    tool = """
    import {build} from 'esbuild'
    const local={name:'local-tree-data',setup(hooks){
      hooks.onLoad({filter:/core[/]assets[.]ts$/},()=>({contents:`
        import {readFileSync} from 'node:fs'
        export const loadData=async name=>{
          if(name!=='boughs.json')throw Error(name)
          return JSON.parse(readFileSync('public/data/boughs.json','utf8'))
        }
        export const loadMap=async ()=>({})
      `}))
    }}
    const result=await build({entryPoints:['tests/landings.ts'],platform:'node',
      format:'esm',bundle:true,write:false,plugins:[local]})
    process.stdout.write(result.outputFiles[0].contents)
    """
    return subprocess.check_output(['node', '--input-type=module'], input=tool, text=True, cwd=ROOT)


def alpha(name, cutoff):
    from PIL import Image
    with Image.open(DATA / name) as image:
        mask = np.asarray(image.getchannel('A')) >= cutoff * 255
    return dict(w=mask.shape[1], h=mask.shape[0],
                bits=base64.b64encode(np.packbits(mask).tobytes()).decode())


def probe(code, **params):
    # Source and options pass through stdin. There are no generated JS files.
    options = 'globalThis.landings=' + json.dumps(params, allow_nan=False) + ';\n'
    result = subprocess.run(['node', '--input-type=module'], input=options + code,
                            capture_output=True, cwd=ROOT, text=True)
    if result.returncode:
        raise SystemExit(result.stderr[-2500:])
    return json.loads(result.stdout)


def polygon(plan):
    return sh.Polygon(plan[0], plan[1:])


def route_to_paving(start, free, goals, step, radius):
    """Find an escape to a real road or footpath surface, not just to an
    adjoining lawn or a detached hardscape in the interior of a courtyard.
    The navigation engine must accept the resulting polyline afterwards.
    """
    origin = sh.Point(start)
    if goals.covers(origin):
        return [start]
    if not free.covers(origin):
        return None
    direct = sh.shortest_line(origin, goals)
    if free.covers(direct):
        return [start, list(direct.coords[-1])]

    # Search a local eight-connected lattice, with no diagonal corner cutting.
    n = math.ceil(radius / step)
    coords = np.arange(-n, n + 1) * step
    x = coords[None, :] + start[0]
    z = coords[:, None] + start[1]
    allowed = sh.contains_xy(free, x, z)
    targets = sh.contains_xy(goals, x, z)
    allowed[:, [0, -1]] = allowed[[0, -1], :] = False
    w = len(coords)
    allowed, targets = allowed.ravel().tolist(), targets.ravel().tolist()
    source = n * (w + 1)
    parent = {source: None}
    queue = deque([source])
    moves = [(1,), (-1,), (w,), (-w,), (1+w, 1, w), (1-w, 1, -w),
             (-1+w, -1, w), (-1-w, -1, -w)]
    while queue:
        idx = queue.popleft()
        if targets[idx]:
            break
        for move in moves:
            j = idx + move[0]
            if j in parent or not allowed[j]:
                continue
            if len(move) == 3 and not (allowed[idx+move[1]] and allowed[idx+move[2]]):
                continue
            parent[j] = idx
            queue.append(j)
    else:
        return None

    steps = []
    while idx is not None:
        steps.append([start[0]+(idx % w-n)*step, start[1]+(idx // w-n)*step])
        idx = parent[idx]
    steps.reverse()
    result = [start]
    # Remove bends only where the entire shortcut stays inside the free area.
    j = 0
    while j < len(steps)-1:
        for k in range(len(steps)-1, j, -1):
            if free.covers(sh.LineString([steps[j], steps[k]])):
                result.append(steps[k])
                j = k
                break
        else:
            return None
    return result


def review(scene, trees, inspection, program):
    rows = inspection['rows']
    layers = {kind: sh.union_all([polygon([a['channel']] if 'channel' in a else a['plan'])
                                  for a in scene['areas'] if a['layer'] == kind])
              for kind in ('campus', 'road', 'path', 'bridge', 'water')}
    walls = sh.union_all([polygon(p) for p in inspection['walls']])
    buildings = sh.union_all([polygon(b['plan']) for b in scene['buildings']])
    trunks = sh.points(trees[:, :2])
    deck = layers['bridge']
    # Ground uses 0.315 m for walls, 0.49 m for trunks, 0.28 m for open water.
    # A small additional margin keeps proposed paths away from rounded corners.
    wet = layers['water'].buffer(.30, quad_segs=4).difference(deck)
    obstacles = sh.union_all([wet, walls.buffer(.33, quad_segs=4),
                              sh.union_all(sh.buffer(trunks, .53, quad_segs=3))])
    free = layers['campus'].difference(obstacles)
    goals = layers['road'].union(layers['path']).buffer(-.20, quad_segs=2)
    goals = goals.intersection(free)
    sh.prepare(free)
    sh.prepare(goals)
    for row in rows:
        p = sh.Point(row['start'])
        row['building'] = round(p.distance(buildings), 2)
        row['wall'] = round(p.distance(walls), 2)
        row['water'] = round(p.distance(layers['water']), 2)
        row['onDeck'] = deck.covers(p)
        row['tree'] = round(float(sh.distance(trunks, p).min()), 2)
        row['boundary'] = round(p.distance(layers['campus'].boundary), 2)
        row['rays'] = inspection.get('rays', {}).get(row['id'], [])
        row['foliage'] = inspection.get('foliage', {}).get(row['id'], [])
        row['route'] = None
        row['access'] = None

    # Retry only unverified starts on a finer or offset lattice. Absence of a verified
    # route is a reason to inspect a location, not proof it is disconnected.
    for step, radius in [(1.4, 100), (.70, 145), (1.75, 220)]:
        paths = {}
        for row in rows:
            if row['access'] is not None:
                continue
            key = row['id']
            prefix = [row['start']] + inspection['bridgeExits'].get(key, [])
            path = route_to_paving(prefix[-1], free, goals, step, radius)
            if path:
                paths[key] = prefix[:-1] + path
        if not paths:
            continue
        verdicts = probe(program, routes=paths)
        for row in rows:
            key = row['id']
            if key not in paths:
                continue
            result = verdicts[key]
            if result['ok']:
                row['route'] = paths[key]
                row['access'] = round(sum(math.dist(a, b) for a, b in zip(paths[key], paths[key][1:])), 2)
                row['drift'] = result['drift']
                row.pop('stopped', None)
            else:
                row['stopped'] = result['reach']
        if all(row['access'] is not None for row in rows):
            break
    return rows


def notes(row):
    flags = []
    if row['shift'] > .001:
        flags.append('平移')
    if row['len'] <= .5:
        flags.append('继承朝向')
    if row['access'] is None:
        flags.append('待核实出路')
    if row['forward'] < 3.95 or row['side'] > .10 or row['walked'] < 3.95:
        flags.append('前进受限')
    if min(row['wall'], row['tree'], row['boundary']) < 1.5:
        flags.append('靠近障碍或校界')
    if row['water'] < 1.5 and not row['onDeck']:
        flags.append('临水')
    nearby = [bool(q and q[1] < 20) for q in row['foliage']]
    if nearby and (nearby[2] or sum(nearby) >= 3):
        flags.append('核对枝叶')
    if row['rays'] and row.get('block'):
        hit, distance = row['rays'][2]
        expected = 'market' if row['block'] == 'shop' and row['id'].startswith('w59958911') else row['id']
        if hit != expected:
            flags.append('核对视线')
        if distance and distance < 3:
            flags.append('面前有近物')
    return flags


def pair(p):
    return '({:.2f},{:.2f})'.format(*p)


def report(rows, verbose):
    for row in sorted(rows, key=lambda item: -item['rank']):
        marks = notes(row)
        if not marks and not verbose:
            continue
        ray = row['rays'][2] if row['rays'] else []
        print(row['id'], row['name'], pair(row['want']), '→', pair(row['start']),
              f"前进 {row['forward']:.2f}，按 W {row['walked']:.2f}，接路 {row['access']}，"
              f"墙 {row['wall']:.2f}，水 {row['water']:.2f}，树 {row['tree']:.2f}，"
              f"校界 {row['boundary']:.2f}，中心视线 {ray}", ' '.join(marks))
    good = [r for r in rows if r['access'] is not None]
    print(f"共 {len(rows)} 项，有名 {sum(r['rank'] > 0 for r in rows)}，"
          f"默认落点无位移 {sum(r['shift'] < .001 for r in rows)}，"
          f"向前 4 米未受阻 {sum(r['forward'] >= 3.95 and r['side'] <= .10 and r['walked'] >= 3.95 for r in rows)}，"
          f"已验证到达步道或车道 {len(good)}。")
    if good:
        print(f"起点已在道路内 {sum(r['access'] == 0 for r in good)}，"
              f"接路样线最长 {max(r['access'] for r in good):.2f} 米。")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--all', action='store_true', help='List every landing')
    parser.add_argument('--json', action='store_true', help='Print full observations and paths as JSON')
    parser.add_argument('--candidate', type=Path, help='Optional id to {walk,look} JSON for in-memory checks')
    parser.add_argument('--no-rays', action='store_true', help='Skip the geometry sightline check')
    parser.add_argument('--foliage', action='store_true', help='Estimate tree occlusion with Pillow')
    parser.add_argument('--strict', action='store_true', help='Fail on relocation, blocked start or no verified exit')
    args = parser.parse_args()
    overrides = json.loads(args.candidate.read_bytes()) if args.candidate else {}
    if not all(isinstance(d, dict) and set(d) <= {'walk', 'look'} and
               all(len(q) == 2 and all(map(math.isfinite, q)) for q in d.values()) for d in overrides.values()):
        raise SystemExit('Use a mapping of id to {walk?: [x,z], look?: [x,z]}')
    files = [DATA/'layout.json', DATA/'canopy.json', ROOT/'data/street-furniture.json',
             ROOT/'src/model/streetFurniture.ts', ROOT/'src/model/marketStudio.ts',
             ROOT/'src/model/axialPlan.ts', ROOT/'src/model/westGatePlan.ts', ROOT/'src/core/polygon.ts',
             ROOT/'src/model/market.ts', ROOT/'src/model/landscape.ts', ROOT/'src/model/youthPlan.ts',
             ROOT/'src/core/grades.ts', ROOT/'src/model/riverPlan.ts', ROOT/'src/model/riverSurface.ts',
             ROOT/'src/model/riverRail.ts', ROOT/'src/model/riverBeds.ts', ROOT/'src/world/grove.ts', ROOT/'src/model/riverGarden.ts', ROOT/'data/river-garden.json',
             ROOT/'data/canal-garden.json', ROOT/'src/model/canalGardenPlan.ts',
             ROOT/'src/model/canalBeds.ts', ROOT/'src/model/canalBridge.ts',
             ROOT/'src/model/canalGarden.ts', ROOT/'src/model/canalBooks.ts',
             ROOT/'src/model/canalPlan.ts', ROOT/'src/model/canalSurface.ts',
             ROOT/'src/model/hillGarden.ts', ROOT/'src/model/hillPlan.ts', ROOT/'data/hill-garden.json',
             ROOT/'src/model/hillStone.ts', ROOT/'src/model/palms.ts', ROOT/'src/model/fronds.ts',
             ROOT/'src/model/whiteBridge.ts', ROOT/'src/model/whitePlan.ts', ROOT/'data/white-bridge.json',
             ROOT/'src/model/shuimingPlan.ts', ROOT/'src/model/qizhiPlan.ts',
             ROOT/'data/shuiming-garden.json', ROOT/'data/qizhi-garden.json',
             ROOT/'src/model/residencePlan.ts', ROOT/'src/model/eastResidences.ts'] + [
        ROOT/'src/navigation'/name for name in ('directory.ts', 'places.ts', 'landings.ts', 'ground.ts', 'controller.ts')]
    inputs = [p.read_bytes() for p in files]
    fingerprints = {p.name: hashlib.sha256(raw).hexdigest()[:12] for p, raw in zip(files, inputs)}
    scene, trees = json.loads(inputs[0]), np.asarray(json.loads(inputs[1]))
    program = bundle()
    masks = dict(leaves=alpha('sprays.webp', .49), trees=alpha('trees.webp', .32),
                 lake=alpha('lake-trees.webp', .32)) if args.foliage else None
    inspection = probe(program, overrides=overrides, rays=not args.no_rays or args.foliage, foliage=masks)
    if missing := overrides.keys()-{p['id'] for p in inspection['rows']}:
        raise SystemExit(f'No such places: {sorted(missing)}')
    rows = review(scene, trees, inspection, program)
    if any(p.read_bytes() != raw for p, raw in zip(files, inputs)):
        raise SystemExit('Inputs changed during review. Please run the checks again.')
    if args.json:
        print(json.dumps(dict(sources=fingerprints, rows=rows, lake=inspection['lake'], north=inspection['north'],river=inspection['river']),
                         ensure_ascii=False, allow_nan=False))
    else:
        print('检查指纹', fingerprints)
        report(rows, args.all)
        for sample in inspection['lake']:
            print('明远湖', pair(sample['start']), f"12 米内枝叶遮挡 {sample['blocked']}/63，"
                  f"中心 {sample['central']}/9。")
        if north:=inspection['north']:
            print(f"图书馆对岸机位高 {north['height']:.2f} 米，70 米内枝叶遮挡 {north['blocked']}/{north['total']}。")
        for name,probe_row in inspection['river'].items():
            print(f"江安河 {name} 近处枝叶遮挡 {probe_row['blocked']}/{probe_row['total']}。")
    north=inspection['north']
    if args.strict and any(s['blocked'] for s in inspection['river'].values()):
        raise SystemExit('Review the two river walks and lamp sightlines.')
    if args.strict and north and (north['blocked'] or not 1.5<north['height']<1.85):
        raise SystemExit('Recheck telephoto camera height and willow sightline.')
    if args.strict and any(r['shift'] > .001 or r['len'] <= .5 or r['access'] is None
                           or r['forward'] < 3.95 or r['walked'] < 3.95 or r['side'] > .10 for r in rows):
        raise SystemExit('Landing, initial direction or walkability needs review.')


if __name__ == '__main__':
    main()
