/** Optional regression check. Supply the directory of a trusted previous
 * archive. The same current building footprint, lens and material are used
 * for both models. Compare triangle projections without rasterising images. */
import * as T from 'three'
import assert from 'node:assert/strict'
import {upperEdge} from './libraryUpper.mjs'
import {mkdir,readFile} from 'node:fs/promises'
import {resolve} from 'node:path'
import {build} from 'esbuild'

const folder=process.argv[2]
assert(folder,'Pass a checkout or extracted archive of the comparison revision')
const previous=resolve(folder,'src/model/library.ts')
assert.notEqual(previous,resolve('src/model/library.ts'))
await mkdir('artifacts',{recursive:true})
await build({stdin:{contents:`
  export {Batch,release} from './src/model/batch'
  export {views} from './src/core/views'
  export {library} from './src/model/library'
  export {library as before} from ${JSON.stringify(previous)}
`,resolveDir:process.cwd()},platform:'node',format:'esm',bundle:true,external:['three'],
  outfile:'artifacts/library-outline.mjs'})
const {Batch,release,views,library,before}=await import('../artifacts/library-outline.mjs')
const json=async file=>JSON.parse(await readFile(file,'utf8'))
const study=await json('data/library-rim-study.json')
const north=await json('data/library-north-study.json')
const building=(await json('public/data/layout.json')).buildings.find(b=>b.id==='w599647565')
const material=new T.MeshBasicMaterial({side:T.DoubleSide})

function model(fn,detail){
  const batch=new Batch({use:()=>material})
  batch.sign=()=>{}
  fn(batch,building,detail)
  const group=batch.build(building.id)
  group.updateMatrixWorld(true)
  return group
}

const shots={library:study.front,libraryEast:study.east,libraryMirror:study.west,libraryNorth:north}
for(const detail of [false,true]){
  const original=model(before,detail),current=model(library,detail)
  for(const [name,row] of Object.entries(shots)){
    const view=views[name],[w,h]=row.size
    const cam=new T.PerspectiveCamera(view.fov,w/h,.1,1100)
    cam.position.fromArray(view.eye)
    cam.lookAt(...view.aim)
    cam.updateMatrixWorld()
    const a=upperEdge(original,cam,w,h),b=upperEdge(current,cam,w,h)
    let peak=0,total=0
    for(let i=0;i<a.length;i++){
      if(a[i]===Infinity&&b[i]===Infinity)continue
      total++
      peak=Math.max(peak,Math.abs(b[i]-a[i]))
    }
    console.log(name,detail?'near':'far',total,'samples, maximum shift in pixels',peak)
    assert.ok(total>0&&peak<=.001,'library outline changed')
  }
  release(original)
  release(current)
}
material.dispose()
