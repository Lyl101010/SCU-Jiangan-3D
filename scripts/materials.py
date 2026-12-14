"""Optional offline asset repack. CC0 sources from OSM2World's default style.
The production build uses the small WebPs in public and requires no network.
"""
import hashlib,json,subprocess,sys
from pathlib import Path
from urllib.request import urlopen
ROOT=Path(__file__).resolve().parents[1]
source=json.loads((ROOT/'data/cc0.json').read_text())
out=ROOT/'public'/'materials'
out.mkdir(exist_ok=True)
for name,s in source['files'].items():
    if len(sys.argv)>1:raw=(Path(sys.argv[1])/name).read_bytes()
    else:
        with urlopen('https://raw.githubusercontent.com/tordanik/OSM2World-default-style/'+source['commit']+'/'+s['source'],timeout=40) as res:raw=res.read()
    if hashlib.sha1(b'blob '+str(len(raw)).encode()+b'\0'+raw).hexdigest()!=s['sha1']:raise ValueError(name)
    size='512x512' if 'Grass' not in name else '768x768'
    subprocess.run(['convert','jpg:-','-resize',size,'-strip','-quality','83',str(out/(name.split('.')[0]+'.webp'))],input=raw,check=True)
