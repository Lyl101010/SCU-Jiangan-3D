/** Exercise the real catalogue of fixed coarse meshes with every preset.
 * Suspend before the first draw. This checks camera selection and uploads,
 * not GPU time or the complete page. See mirror-programs.mjs for pixels. */
import {strict as assert} from 'node:assert'
import {build} from 'esbuild'
import {open,entry} from './browser.mjs'

assert(!process.env.CAMPUS_URL)
const data=await build({entryPoints:['src/core/views.ts'],platform:'node',format:'esm',bundle:true,write:false})
const {views}=await import('data:text/javascript;base64,'+Buffer.from(data.outputFiles[0].contents).toString('base64'))
const {browser,page,errors}=await open({root:process.argv[2]||'diagnostic'})
try{
  await page.addInitScript(()=>{
    Object.defineProperty(window,'profileScene',{configurable:true,set(world){
      Object.defineProperty(window,'profileScene',{value:world})
      world.prime=()=>new Promise(()=>{window.measuring=true})
    }})
  })
  await page.goto(entry+'?quality=medium&capture=1')
  await page.waitForFunction(()=>window.measuring,null,{timeout:100000})
  const result=await page.evaluate(names=>{
    const w=window.profileScene,nav=window.profileNav
    const {camera,scene,landmarks,staticBuildings:batch,clipMatrix:matrix,cameraFrustum:frustum}=w
    scene.updateMatrixWorld()
    const all=landmarks.flatMap(o=>o.coarse.children).filter(m=>m.isMesh)
    const merged=batch.root.children
    const streams=merged.flatMap(o=>o.isInstancedMesh?[o.instanceMatrix,o.instanceColor]:[o.geometry.index])
    const bytes=streams.reduce((n,b)=>n+b.array.byteLength,0)
    const triangles=o=>{
      const g=o.geometry
      return Math.min(g.drawRange.count,g.index?.count??g.attributes.position.count)*(o.isInstancedMesh?o.count:1)/3
    }
    const visible=o=>o.visible&&o.parent.visible&&o.layers.test(camera.layers)&&
      (!o.frustumCulled||frustum.intersectsObject(o))&&o.material.visible
    const tally=()=>{
      let calls=0,n=0
      for(const o of all)if(visible(o)){calls++;n+=triangles(o)}
      for(const o of merged)if(visible(o)){calls++;n+=triangles(o)}
      return {calls,n}
    }
    const rows=[]
    for(const aspect of [1.6,390/844]){
      let largest=0,changed=0,total=0,saved=0,faces=0
      camera.aspect=aspect
      for(const name of names){
        nav.start(name)
        if(nav.preset!==name)throw Error(name)
        camera.updateMatrixWorld()
        frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
        // Include every coarse building (as in a mirror), then vary which
        // buildings are on layer 2 to mimic an active detail selection.
        for(const item of landmarks){
          const eye=camera.position
          const d=Math.hypot(eye.x-item.center[0],eye.y,eye.z-item.center[1])
          item.coarse.traverse(o=>o.layers.set(d<item.radius+150?2:0))
        }
        for(const layer of [2,1]){
          camera.layers.set(0);camera.layers.enable(layer)
          const before=tally()
          batch.select(camera)
          const after=tally()
          const diff=before.calls-after.calls
          if(diff<0||before.n!==after.n)throw Error(name+' changed triangle count')
          if(diff)changed++
          largest=Math.max(largest,diff)
          total+=before.calls;saved+=diff;faces+=after.n
          batch.restore()
          if(batch.root.visible||tally().calls!==before.calls)throw Error('restore '+name)
          const versions=streams.map(o=>o.version)
          batch.select(camera)
          if(streams.some((o,i)=>o.version!==versions[i]))throw Error('duplicate upload '+name)
          batch.restore()
        }
      }
      rows.push({aspect,tests:2*names.length,largest,changed,total,saved,faces})
    }
    return {meshes:all.length,batches:merged.length,bytes,rows}
  },Object.keys(views))
  console.log(JSON.stringify(result))
  assert(result.batches&&result.bytes&&result.rows.every(r=>r.saved&&r.changed))
  assert.deepEqual(errors,[])
}finally{await browser.close()}
