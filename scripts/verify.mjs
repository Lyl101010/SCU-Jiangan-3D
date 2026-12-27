/** Fail before deployment if production assets will not work under a project path. */
import {build} from 'esbuild'
import {createHash} from 'node:crypto'
import {readFile, readdir, stat} from 'node:fs/promises'
import {resolve,relative,dirname} from 'node:path'
import assert from 'node:assert/strict'
const dist=resolve('dist')
const read=file=>readFile(resolve(dist,file),'utf8')
const json=file=>read(file).then(v=>JSON.parse(v))
const files=await readdir(dist,{recursive:true})
const required=new Set(['index.html','gate.svg','title.woff','campus-plan.svg','data/earth.json',
  'data/layout.json','data/canopy.json','data/walk.json','data/context.json','data/trees.webp','data/lake-trees.webp','data/crowns.webp','data/boughs.json','data/sprays.webp','data/ground.webp','data/district.webp','data/cells.json'])
const html=await read('index.html')
const table=html.match(/<script type="application\/json" id="campusFiles">([^<]+)<\/script>/)
assert.ok(table,'Missing public file versions')
const versions=JSON.parse(table[1])
const stamped=files.filter(file=>/\.(json|webp)$/.test(file))
assert.deepEqual(Object.keys(versions).sort(),stamped.map(file=>file.replaceAll('\\','/')).sort())
for(const file of stamped){
  const bytes=await readFile(resolve(dist,file))
  assert.equal(versions[file.replaceAll('\\','/')],createHash('sha256').update(bytes).digest('hex').slice(0,12),file)
}
console.log('Verified public file versions:',stamped.length)
assert.doesNotMatch(html,/<link\b[^>]*\brel=["']stylesheet["']/i,'External startup stylesheet')
const inline=Array.from(html.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi),m=>m[1]).join('\n')
for(const selector of ['#map','#loader','#gallery']){
  assert.ok(inline.includes(selector+'{'),'Missing entry layout '+selector)
}
for(const file of files){
  const path=resolve(dist,file)
  if(!/\.css$|\.html$/.test(file))continue
  const values=Array.from((await read(file)).matchAll(/(?:href="|src="|url\(["']?)([^"')\s]+)/g),m=>m[1])
  for(const v of values){
    if(/^(https:|data:|#)/.test(v))continue
    assert.ok(!v.startsWith('/'),'Absolute URL '+v)
    required.add(relative(dist,resolve(dirname(path),v)))
  }
}
for(const cell of await json('data/cells.json'))required.add('data/tiles/'+cell+'.json')
const scenes=JSON.parse(await readFile('data/scenic.json','utf8'))
async function webp(key,width,height){
  required.add(key)
  const file=await readFile(resolve(dist,key))
  assert.ok(file.length>=30&&file.toString('ascii',0,4)==='RIFF'&&file.toString('ascii',8,12)==='WEBP','Invalid image '+key)
  assert.equal(file.readUInt32LE(4)+8,file.length,'Truncated image '+key)
  // The browser encoder stores a colour profile with the extended header.
  const type=file.toString('ascii',12,16)
  if(type==='VP8X'){
    assert.equal(file.readUIntLE(24,3)+1,width,'Width '+key)
    assert.equal(file.readUIntLE(27,3)+1,height,'Height '+key)
  }else{
    assert.equal(type,'VP8 ','Expected a lossy WebP '+key)
    assert.equal(file.readUInt16LE(26)&0x3fff,width,'Width '+key)
    assert.equal(file.readUInt16LE(28)&0x3fff,height,'Height '+key)
  }
  return file.length
}
let previews=0
for(const scene of scenes)previews+=await webp('scenery/'+scene.id+'.webp',384,240)
console.log('Scenic previews:',scenes.length,'files,',previews,'bytes on demand.')
const tree=await webp('data/ginkgo.webp',720,720)
console.log('Optional ginkgo canopy:',tree,'bytes.')
const sky=await webp('data/cumulus.webp',1104,1104)
console.log('Optional summer cloud data:',sky,'bytes.')
const wide=await webp('opening/bridge-wide.webp',1440,900)
const tall=await webp('opening/bridge-tall.webp',768,1440)
assert.ok(wide<=96*1024&&tall<=68*1024,'Opening view is too large')
console.log('Optional opening view:',wide,'or',tall,'bytes.')
// Check what Rollup actually bundled for the lightweight map. A tiny
// shared coordinate helper can drag in the entire manual buildings chunk
// even when the source graph of core/fallback.ts is free of Three.js.
const entries=Array.from(required).filter(p=>p.endsWith('.js'))
const fallback=files.find(p=>/^assets\/fallback-[\w-]+\.js$/.test(p))
assert.ok(fallback&&entries.length>0,'Missing site or plan entry')
const {metafile:{inputs}}=await build({
  absWorkingDir:dist,entryPoints:[...entries,fallback],bundle:true,format:'esm',
  write:false,outdir:'check',metafile:true
})
// Static imports must stay acyclic. The optional route finder imports
// start, which in turn loads the finder dynamically only on request.
const visited=new Set(),active=new Set()
function visit(path){
  if(visited.has(path))return
  assert.ok(!active.has(path),'Circular static import '+path)
  const file=inputs[path]
  assert.ok(file&&file.bytes>1,'Missing or empty chunk '+path)
  active.add(path)
  for(const dep of file.imports){
    if(dep.kind==='dynamic-import')continue
    if(/^assets\/surfaces-/.test(path))
      assert.match(dep.path,/^assets\/(geometry|plan|three)-/,'Scene code in surface effects')
    if(/^assets\/surfaces-/.test(dep.path))
      assert.match(path,/^assets\/(start|wayfinder)-/,'Unexpected surface importer')
    visit(dep.path)
  }
  active.delete(path)
  visited.add(path)
}
for(const path of files)if(/^assets\/.*\.js$/.test(path))visit(path)
const requested=new Set([...entries,fallback])
let mapBytes=0
for(const path of requested){
  const file=inputs[path]
  assert.ok(file,'Missing map dependency '+path)
  assert.doesNotMatch(path,/^assets\/(buildings|arts|qiming|three|geometry|surfaces|start)-/,'3D code in 2D route '+path)
  mapBytes+=file.bytes
  for(const dep of file.imports)if(dep.kind!=='dynamic-import')requested.add(dep.path)
}
assert.ok(mapBytes<112*1024,'2D scripts unexpectedly large: '+mapBytes)
console.log('Static 2D route:',requested.size,'scripts,',mapBytes,'bytes.')
const cc0=JSON.parse(await readFile('data/cc0.json','utf8'))
for(const key of Object.keys(cc0.files))required.add('materials/'+key.split('.')[0]+'.webp')
for(const file of required){
  assert.ok(files.includes(file),'Missing '+file)
  assert.ok((await stat(resolve(dist,file))).size>0,'Empty '+file)
}
assert.ok(html.includes('https://www.openstreetmap.org/copyright'))
assert.ok(html.includes('ODbL 1.0'))
const ids=Array.from(html.matchAll(/\sid="([^"]+)"/g),m=>m[1])
assert.equal(ids.length,new Set(ids).size)
let size=0
for(const f of files){
  const s=await stat(resolve(dist,f))
  if(!s.isFile())continue
  assert.ok(s.size<100*1024**2,'File exceeds 100 MiB '+f)
  size+=s.size
}
assert.ok(size<1_000_000_000,'Site exceeds 1 GB')
console.log('Verified',required.size,'linked files and',ids.length,'DOM identifiers;',size,'bytes ready for Pages.')
