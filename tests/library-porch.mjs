/** Optional front photo diagnostic. Trace the visible library material and
 * its first occluder towards the daytime sun, in local entrance metres.
 * Omits neighbouring buildings, signs and trees. No photograph needed. */
import * as T from 'three'
import assert from 'node:assert/strict'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {build} from 'esbuild'
await mkdir('artifacts',{recursive:true})
await build({stdin:{contents:`
  export {Batch,release} from './src/model/batch'
  export {views} from './src/core/views'
  export {library} from './src/model/library'
  export {daylight} from './src/world/twilight'
`,resolveDir:process.cwd()},platform:'node',format:'esm',bundle:true,external:['three'],
  outfile:'artifacts/library-porch-model.mjs'})
const {Batch,release,views,library,daylight}=await import('../artifacts/library-porch-model.mjs')
const {buildings}=JSON.parse(await readFile('public/data/layout.json','utf8'))
const v=views.library,material=new T.MeshBasicMaterial({side:T.DoubleSide})
const cam=new T.PerspectiveCamera(v.fov,1024/682,.1,1100)
cam.position.fromArray(v.eye)
cam.lookAt(...v.aim)
cam.updateMatrixWorld()
const e=new T.Vector2(62.72,-60.63).normalize()
const local=p=>[e.x*(p.x+107.5)+e.y*(p.z-88.225),p.y,-e.y*(p.x+107.5)+e.x*(p.z-88.225)]
const light=local(daylight.clone().add(new T.Vector3(-107.5,0,88.225)))
const cast=new T.Raycaster()
const fixed=n=>+n.toFixed(3)
const pack=hit=>hit?{part:hit.object.name,p:local(hit.point).map(fixed)}:null
const result={light:light.map(fixed),near:[],far:[]}
for(const detail of [true,false]){
  const batch=new Batch({use:()=>material})
  batch.sign=()=>{}
  library(batch,buildings.find(b=>b.id==='w599647565'),detail)
  const group=batch.build('w599647565')
  group.updateMatrixWorld(true)
  const hits=detail?result.near:result.far
  for(const y of [389,397,404,411,416,421,424,428,431,435,438,441,446,453,462,473,481]){
    for(let x=195;x<=411;x+=6){
      cast.setFromCamera({x:(x+.5)/512-1,y:1-(y+.5)/341},cam)
      const [hit]=cast.intersectObject(group)
      if(!hit)continue
      cast.set(hit.point.clone().addScaledVector(daylight,.009),daylight)
      const [shade]=cast.intersectObject(group)
      hits.push({x,y,...pack(hit),shade:pack(shade)})
    }
  }
  console.log(detail?'near':'far',hits.length,'hits',hits.filter(h=>h.shade).length,'occluded')
  assert.ok(hits.length>560)
  release(group)
}
material.dispose()
await writeFile('artifacts/library-porch.json',JSON.stringify(result))
