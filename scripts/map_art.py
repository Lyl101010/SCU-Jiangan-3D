"""Short local loading illustration, derived from the same ODbL plan."""
from pathlib import Path
import json
out=Path(__file__).resolve().parents[1]/'public'
data=json.loads((out/'data'/'layout.json').read_text())
def path(r):
    return 'M'+' '.join(f'{round(x)} {round(y)}' for x,y in r)
features=[]
for a in data['areas']:
    if a['layer']=='water' and a['id']!='streams':
        features.append('<path fill="#29768c" fill-rule="evenodd" d="'+''.join(path(r)+'Z' for r in a['plan'])+'"/>')
for b in data['buildings']:
    features.append('<path fill="#928368" fill-rule="evenodd" d="'+''.join(path(r)+'Z' for r in b['plan'])+'"/>')
for r in data['ways']:
    features.append('<path fill="none" stroke="#99a07f" stroke-width="'+str(r['width'])+'" d="'+path(r['path'])+'"/>')
(out/'campus-plan.svg').write_text('<svg xmlns="http://www.w3.org/2000/svg" viewBox="-1150 -705 2300 1410"><title>江安校区 · © OpenStreetMap contributors, Overture Maps (ODbL), Qian Shi et al. (CC BY 4.0)</title>\n'+'\n'.join(features)+'</svg>\n')
