/** Fail before deployment if production assets will not work under a project path. */
import {readFile, readdir, stat} from 'node:fs/promises'
import {resolve,relative,dirname} from 'node:path'
import assert from 'node:assert/strict'
const dist=resolve('dist')
const read=file=>readFile(resolve(dist,file),'utf8')
const json=file=>read(file).then(v=>JSON.parse(v))
const files=await readdir(dist,{recursive:true})
const required=new Set(['index.html','gate.svg','title.woff','campus-plan.svg','data/earth.json',
  'data/layout.json','data/canopy.json','data/context.json','data/trees.webp','data/lake-trees.webp','data/crowns.webp','data/boughs.json','data/sprays.webp','data/ground.webp','data/cells.json'])
const html=await read('index.html')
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
let previews=0
for(const scene of scenes){
  const key='scenery/'+scene.id+'.webp'
  required.add(key)
  const card=await readFile(resolve(dist,key))
  assert.ok(card.length>=20&&card.toString('ascii',0,4)==='RIFF'&&card.toString('ascii',8,12)==='WEBP','Invalid thumbnail '+key)
  assert.equal(card.readUInt32LE(4)+8,card.length,'Truncated thumbnail '+key)
  if(card.toString('ascii',12,16)==='VP8X'){
    assert.equal(card.readUIntLE(24,3)+1,384,'Card width '+key)
    assert.equal(card.readUIntLE(27,3)+1,240,'Card height '+key)
  }
  previews+=card.length
}
console.log('Scenic previews:',scenes.length,'files,',previews,'bytes on demand.')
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
