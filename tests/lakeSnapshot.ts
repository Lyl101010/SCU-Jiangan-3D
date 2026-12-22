import {strict as assert} from 'node:assert'
import * as T from 'three'
import {LakeSnapshot} from '../src/world/lakeSnapshot'
import {lakeLevel,poolLevel,canalWater,WaterPlanes} from '../src/core/elevation'
import {Lake} from '../src/world/water'
import type {Campus} from '../src/core/types'
import type {Materials} from '../src/world/materials'

// Find the intersection independently of the optimized scale and offset.
function intersection(eye:T.Vector3,height:number,point:T.Vector3,surface:number){
  const mirrored=eye.clone()
  mirrored.y=2*height-eye.y
  return new T.Ray(mirrored,point.clone().sub(mirrored).normalize())
    .intersectPlane(new T.Plane(new T.Vector3(0,1,0),surface-2*height),new T.Vector3())!
}

export function checkLakeSnapshot(data:Campus){
  const cache=new LakeSnapshot()
  let checked=0,worst=0
  const m=new T.Vector3(-273.33,1.96,161.273)
  assert.equal(cache.reuse(m,0),0)
  const planes=new WaterPlanes(data.areas)
  // The home camera is above the shallow system but sees the deep lake.
  assert.equal(planes.nearest(-18,271),poolLevel)
  const between=planes.nearest(-75,271)
  assert.ok(between>lakeLevel+.01&&between<poolLevel-.01)
  for(const plane of [lakeLevel,poolLevel,canalWater,between])for(const h of [1.79,12.45,24.17,132]){
    const original=m.clone().setY(h)
    cache.capture(original,plane,1,.92)
    assert.equal(cache.reuse(original,2),.92)
    assert.deepEqual(cache.sample.toArray(),[0,0,0,11])
    for(const dx of [-.8,0,.65])for(const dy of [-.19,0,.16])for(const dz of [-.4,0,.78]){
      const shifted=original.clone().add(new T.Vector3(dx,dy,dz))
      assert.ok(cache.reuse(shifted,3)>.65)
      for(const [x,z] of [[-138,86],[-197,47],[-78,-411],[315,640]]){
        const point=new T.Vector3(x,plane+11,z)
        for(const surface of [lakeLevel,poolLevel,canalWater]){
          const a=intersection(original,plane,point,surface)
          const b=intersection(shifted,plane,point,surface)
          const {x:s,y:t,z:f,w:reference}=cache.sample
          const d=reference+surface-plane,k=f/(shifted.y-surface)
          const u=b.x+d*(s+k*(b.x-shifted.x)),v=b.z+d*(t+k*(b.z-shifted.z))
          worst=Math.max(worst,Math.hypot(a.x-u,a.z-v))
          checked++
        }
      }
    }
    assert.ok(cache.reuse(original,14)<.9)
    assert.ok(cache.reuse(original,19)>0)
    assert.equal(cache.reuse(original,20),0)
  }
  assert.ok(worst<1e-8)
  // Waiting at the lake must not cause an abrupt loss on the first step.
  cache.capture(m,lakeLevel,1,1)
  assert.equal(cache.reuse(m,3601),1)
  assert.equal(cache.reuse(m,3610),1)
  assert.equal(cache.reuse(m,3614.5),.5)
  assert.equal(cache.reuse(m,3619),0)
  assert.equal(cache.reuse(m,3621),0)
  cache.capture(m,lakeLevel,4,1)
  assert.equal(cache.reuse(m,3),0)
  // A teleport across the lake invalidates the old frame permanently.
  cache.capture(m,lakeLevel,21,1)
  assert.equal(cache.reuse(new T.Vector3(-103,1.7,208),22),0)
  assert.equal(cache.reuse(m,23),0)
  cache.capture(m,lakeLevel,24,1)
  assert.equal(cache.reuse(m.clone().setY(lakeLevel),25),0)

  const lake=new Lake(data.areas,{env:{}} as unknown as Materials,false)
  // All waters share this buffer, including the northern waterway at
  // exactly the same level. Only the actual lake should receive short waves.
  const color=lake.mesh.geometry.getAttribute('color')
  let start=0,marked=0
  for(const area of data.areas.filter(a=>a.layer==='water')){
    const n=area.channel?.length??area.plan.reduce((m,r)=>m+r.length,0)
    const main=area.id==='r9454822'
    for(let i=start;i<start+n;i++){
      assert.equal(color.getZ(i),main?0:1)
      assert.equal(color.getX(i),area.channel?0:1)
      assert.equal(color.getY(i),['w604526845','w953475819'].includes(area.id)?0:1)
      if(main)marked++
    }
    start+=n
  }
  assert.equal(color.count,start)
  assert(marked>280&&marked<start)
  const camera=new T.PerspectiveCamera(46,1.5,.1,4000)
  camera.position.copy(m)
  camera.lookAt(-169,12,85)
  const scene=new T.Scene()
  scene.add(lake.mesh)
  let passes=0
  const driver={
    getRenderTarget:()=>null,setRenderTarget:()=>{},shadowMap:{needsUpdate:true},
    render(){assert.equal(lake.mesh.visible,false);passes++}
  } as unknown as T.WebGLRenderer
  function render(time:number,fast:boolean,low=false){
    camera.updateMatrixWorld()
    const f=new T.Frustum().setFromProjectionMatrix(new T.Matrix4()
      .multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
    lake.update(driver,scene,camera,time,low?'low':'medium',true,f,fast)
    return (lake.mesh.material as T.ShaderMaterial).uniforms.reflectAmt.value as number
  }
  const crest=()=>(lake.mesh.material as T.ShaderMaterial).uniforms.crestTime.value as number
  const shore=()=>(lake.mesh.material as T.ShaderMaterial).uniforms.shoreTime.value as number
  assert.equal(render(1,true),0)
  const first=crest(),firstShore=shore()
  assert.equal(render(2,false),1)
  const second=crest(),secondShore=shore()
  assert(Math.abs(secondShore-firstShore-.026)<1e-6)
  assert(Math.abs(second-first-.045)<1e-6)
  camera.rotateY(.02)
  assert.equal(render(2.02,true),1)
  assert(Math.abs(crest()-second-.02)<1e-6)
  assert(Math.abs(shore()-secondShore-.02)<1e-6)
  camera.position.x+=.47
  assert.equal(render(2.05,true),1)
  assert.equal(passes,1)
  lake.discard()
  assert.equal(render(2.07,true),0)
  assert.equal(render(2.09,false),1)
  assert.equal(render(2.12,true,true),0)
  assert.equal(render(2.14,true),0)
  assert.equal(passes,2)
  assert.ok(driver.shadowMap.needsUpdate&&lake.mesh.visible)
  console.log('Lake wave vertices',marked,'of',start)
  console.log('Reflection reprojection',checked,'intersections, max error',worst.toExponential(2),'m,',passes,'mirror passes')
}
