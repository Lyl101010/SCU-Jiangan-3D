import {strict as assert} from 'node:assert'
import * as T from 'three'
import {CrownShade,lightAxes,floorPoint,localSpan,shadeSpan,shadowCentre} from '../src/world/crownShade'
import {sunrise,afternoonSun,westSun} from '../src/world/twilight'
import {canopyProfile,plantRoots,type Plant} from '../src/world/planting'
import type {Campus} from '../src/core/types'
import {bridgeFrame} from '../src/model/axialPlan'
import {plots,corners,gardenLamps} from '../src/model/bridgeBeds'
import garden from '../data/forecourt.json'
import {vergePlots} from '../src/model/jingxingPlan'
import plan from '../data/qiming-garden.json'

export function checkCrownShade(data:Campus,trees:Plant[]){
  const base=plantRoots(data),camera=new T.PerspectiveCamera()
  const stage=new CrownShade()
  const sheet=new T.Texture()
  stage.configure({trees,image:sheet,base,scale:canopyProfile})
  let drawn=0,visible=0,released=0,releasedParts=0
  let target:T.WebGLRenderTarget|null=null
  const renderer={
    getRenderTarget(){return target},
    setRenderTarget(rt:T.WebGLRenderTarget|null){target=rt},
    render(s:T.Scene){
      assert.ok(target?.scissorTest&&target.scissor.equals(target.viewport))
      assert.equal(target.texture,stage.field.lowShade.value)
      assert.equal(target.texture.format,T.RedFormat)
      assert.equal(target.viewport.x,[0,1024,1024,0,1024,0,1024,0,1024,0,1024,0,1024][drawn])
      const mesh=s.children[0] as T.Mesh<T.InstancedBufferGeometry,T.ShaderMaterial>
      assert.equal(mesh.geometry.instanceCount,trees.length)
      if(!drawn){
        const profile=mesh.geometry.attributes.profile
        let reflected=0
        for(let i=0;i<trees.length;i++)if(profile.getY(i)<0)reflected++
        assert.equal(reflected,11)
        assert.equal(mesh.material.side,T.DoubleSide)
      }
      assert.equal(mesh.material.blendEquation,T.MaxEquation)
      assert.equal(mesh.material.uniforms.treeSheet.value,sheet)
      assert.equal(mesh.material.uniforms.shadeAxes,stage.field.shadeAxes)
      const court=s.children[1] as T.Mesh<T.BufferGeometry,T.ShaderMaterial>
      // At x=200 only sunset reaches the verge. At x=178 both
      // western directions clip different parts of the verge.
      assert.equal(court.visible,[1,2,10,12].includes(drawn))
      const axes=stage.field.shadeAxes.value,origin=stage.field.nearCrown.value
      const projected=(u:number,y:number,z:number)=>{
        const p=floorPoint(axes,...bridgeFrame.p(u,y,z)).sub(origin)
        return Math.max(Math.abs(p.x),Math.abs(p.y))<localSpan/2
      }
      let hits=0
      for(const {u,v,width,length} of vergePlots)for(const i of [-1,1])for(const j of [-1,1])
        for(const y of [.046,.778])
          if(projected(u+i*(width-.34)*.5,y,v+j*(length-.34)*.5))hits++
      if(drawn===2||drawn===10)assert.equal(hits,24)
      if(drawn===12)assert.equal(hits,85)
      if(drawn===4||drawn===6||drawn===8)assert.equal(hits,0)
      assert.equal(court.material.uniforms.shadeAxes,stage.field.shadeAxes)
      assert.equal(court.material.blendEquation,T.MaxEquation)
      if(drawn===0||drawn===5){
        court.geometry.addEventListener('dispose',()=>releasedParts++)
        court.material.addEventListener('dispose',()=>releasedParts++)
      }
      if(court.visible){
        const g=court.geometry,p=g.attributes.position,v=g.attributes.shape
        assert.ok(g.index&&g.index.count<4096&&p.count===v.count)
        const samples=Array.from({length:p.count},(_,i)=>new T.Vector3().fromBufferAttribute(p,i))
        const close=(u:number,y:number,z:number)=>{
          const point=new T.Vector3(...bridgeFrame.p(u,y,z))
          const i=samples.findIndex(q=>q.distanceTo(point)<.00002)
          assert.ok(i>=0,'missing garden shadow caster')
          return i
        }
        for(const {u,v,width,length} of vergePlots)
          for(const i of [-1,1])for(const j of [-1,1])
            close(u+i*(width-.34)*.5,.778,v+j*(length-.34)*.5)
        const h=plan.hedge
        for(const v of h.centres)for(const i of [-1,1])for(const j of [-1,1])
          close(h.u+i*(h.width-.23)*.5,h.top,v+j*(h.length-.24)*.5)
        for(const b of plots){
          for(const [x,z] of corners(b))close(x,.56,z)
          for(const [x,z] of corners(b,.335))close(x,b.topY,z)
        }
        for(const [x,z] of gardenLamps){
          const i=close(x,garden.top,z)
          assert.ok(v.getY(i)<0&&v.getY(i+1)>0)
        }
        for(const y of [.389,.591,.801,1.014]){
          for(const z of [-34.95,-13.78,13.78,27.14])close(-.14-.031,y+.0265,z)
        }
      }
      if(!drawn)target.addEventListener('dispose',()=>released++)
      drawn++
    }
  } as unknown as T.WebGLRenderer
  for(const sun of [sunrise,afternoonSun,westSun]){
    const axes=lightAxes(sun)
    for(const [x,z,h] of trees){
      // A point high in the crown and its footprint on a plane must
      // share the same pair of texture coordinates, including on a slope.
      const origin=new T.Vector3(x,base(x,z)+.74*h,z)
      const a=floorPoint(axes,origin.x,origin.y,origin.z)
      for(const y of [origin.y-.74*h,origin.y+.26*h]){
        const end=floorPoint(axes,x,y,z)
        assert.ok(Math.abs(end.x)<shadeSpan[0]*.475&&Math.abs(end.y)+h*.66<shadeSpan[1]*.475)
      }
      for(const level of [-2.95,.079,1.55]){
        const p=origin.clone().addScaledVector(sun,(level-origin.y)/sun.y)
        const b=floorPoint(axes,p.x,level,p.z)
        assert.ok(a.distanceTo(b)<1e-8)
        visible++
      }
    }
    const q=shadowCentre(camera.position,axes)
    for(const t of [q.x,q.y])assert.equal(t/(localSpan/1024),Math.round(t/(localSpan/1024)))
  }
  const run=(x:number,source:T.Vector3,n:number)=>{
    camera.position.set(x,1.72,146)
    stage.draw(renderer,camera,source)
    assert.equal(drawn,n)
    assert.equal(target,null)
  }
  run(-74,westSun,2)
  run(-71,westSun,2)
  run(200,westSun,3)
  run(200,sunrise,5)
  stage.release()
  assert.equal(stage.active,false)
  assert.equal(stage.field.lowShade.value,null)
  assert.equal(released,1)
  run(200,sunrise,7)
  // Reselecting a western preset must invalidate both halves once,
  // even when the camera doesn't move. A steady view reuses both.
  run(200,afternoonSun,9)
  run(200,afternoonSun,9)
  run(178,westSun,11)
  run(178,afternoonSun,13)
  run(178,afternoonSun,13)
  assert.ok(stage.field.shadeAxes.value.equals(lightAxes(afternoonSun)))
  stage.release()
  assert.equal(releasedParts,4)
  console.log('Tree projections',visible,'atlas passes',drawn,'releases verified')
}
