/** Optional regression check. Supply the directory of a trusted previous
 * archive. The same current building footprint, lens and material are used
 * for both models. Compare triangle projections without rasterising images. */
import * as T from 'three'
import assert from 'node:assert/strict'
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

const scale=4
function upperEdge(group,cam,w,h){
  const trace=new Float64Array(w*scale).fill(Infinity)
  const proj=new T.Matrix4().multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse)
  const p=new T.Vector3()
  for(const mesh of group.children){
    if(!mesh.isMesh)continue
    const {attributes:{position:pos},index}=mesh.geometry
    const n=mesh.isInstancedMesh?mesh.count:1
    const x=new Float64Array(pos.count),y=new Float64Array(pos.count)
    const world=new T.Matrix4()
    function edge(i,j){
      const a=x[i],b=x[j]
      if(a===b||Math.min(y[i],y[j])>h)return
      const start=Math.max(0,Math.ceil(Math.min(a,b)))
      const end=Math.min(trace.length-1,Math.max(a,b))
      for(let col=start;col<=end;col++)
        trace[col]=Math.min(trace[col],y[i]+(col-a)*(y[j]-y[i])/(b-a))
    }
    for(let m=0;m<n;m++){
      if(mesh.isInstancedMesh){
        mesh.getMatrixAt(m,world)
        world.premultiply(mesh.matrixWorld)
      }else world.copy(mesh.matrixWorld)
      world.premultiply(proj)
      for(let i=0;i<pos.count;i++){
        p.fromBufferAttribute(pos,i).applyMatrix4(world)
        x[i]=(p.x+1)*.5*w*scale-.5
        y[i]=(1-p.y)*h*.5
      }
      for(let i=0;i<index.count;i+=3){
        const a=index.getX(i),b=index.getX(i+1),c=index.getX(i+2)
        edge(a,b)
        edge(b,c)
        edge(c,a)
      }
    }
  }
  return trace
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
