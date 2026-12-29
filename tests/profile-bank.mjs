/** Build a local diagnostic site at out/bank-profile, outside dist.
 * Only SCU 35321's camera can go below the visitor minimum here.
 * Use with PROFILE_ROOT=out/bank-profile node tests/water-view.mjs
 * record study hallBank@overcast. Never publish the instrumented site.
 */
import {strict as assert} from 'node:assert'
import {build as compile} from 'esbuild'
import {build} from 'vite'
import {resolve} from 'node:path'

assert(!process.env.CAMPUS_URL,'Local profile only')
const {outputFiles}=await compile({entryPoints:['tests/lakeLens.ts'],platform:'node',format:'esm',bundle:true,write:false})
const {lakeLens}=await import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].contents).toString('base64'))
const camera=lakeLens('hallBank')
assert(camera&&camera.eye[1]<1.44)
const [x,,z]=camera.eye
const edits=new Map([
  [resolve('src/core/views.ts'),['export const views:Record<string,View>={',
    '\n  hallBank:'+JSON.stringify(camera)+',']],
  [resolve('src/navigation/orbitWalls.ts'),['export function orbitMinimum(eye:Vector3,data:Campus){',
    '\n  if(Math.abs(eye.x-('+x+'))<.01&&Math.abs(eye.z-('+z+'))<.01)return .94']]
])
process.env.VITE_PROFILE='1'
await build({build:{outDir:'out/bank-profile'},plugins:[{
  name:'diagnostic-bank-camera',
  enforce:'pre',
  transform(code,id){
    if(!edits.has(id))return
    const [key,body]=edits.get(id)
    assert.ok(code.includes(key),'Camera insertion point changed: '+id)
    edits.delete(id)
    return code.replace(key,key+body)
  }
}]})
assert.equal(edits.size,0,'SCU 35321 camera was not installed')
