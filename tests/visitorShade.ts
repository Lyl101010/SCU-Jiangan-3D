import assert from 'node:assert/strict'
import * as T from 'three'
import type {Campus} from '../src/core/types'
import {shiftLens} from '../src/core/lens'
import {views,frameView} from '../src/core/views'
import {bridgeFrame,bridgeYaw} from '../src/model/axialPlan'
import {daylight,sunrise,afternoonSun,westSun} from '../src/world/twilight'
import {closeSlots,shadeCapacity,shadowLayout,morningLayout,afternoonLayout,goldenLayout} from '../src/world/visitorShade'
import {Visitors} from '../src/world/visitors'
import type {Materials} from '../src/world/materials'

/** Intercept the two caster buffers immediately before rasterization. This
 * checks the actual animated poses. WebGL and blending need a browser test. */
export function checkVisitorShade(data:Campus){
  const env={golden:{value:0},afternoon:{value:0},dawn:{value:0},night:{value:0},rain:{value:0},clouds:{value:0}}
  const actors=new Visitors({env} as unknown as Materials,data)
  const camera=new T.PerspectiveCamera(52,1.53,.05,2220)
  const set=(id:string)=>{
    camera.position.set(...views[id].eye)
    camera.fov=views[id].fov??52
    shiftLens(camera,views[id].shift)
    camera.updateProjectionMatrix()
    camera.lookAt(...views[id].aim)
    camera.rotateZ(T.MathUtils.degToRad(views[id].roll??0))
    camera.updateMatrixWorld()
  }
  const c=Math.cos(bridgeYaw),s=Math.sin(bridgeYaw)
  let close=0,framing=false
  const projection=(p:T.Vector3,a:T.Vector3)=>{
    const light=env.golden.value?westSun:env.afternoon.value?afternoonSun:env.dawn.value?sunrise:daylight
    const {span,depth,edge}=env.golden.value?goldenLayout:env.afternoon.value?afternoonLayout:env.dawn.value?morningLayout:shadowLayout
    const x=p.x-a.x-light.x/light.y*(p.y-a.y)
    const z=p.z-a.z-light.z/light.y*(p.y-a.y)
    if(framing&&Math.hypot(a.x+1.03-camera.position.x,a.z+.21-camera.position.z)<6.8){
      p.project(camera)
      assert.ok(p.x>-.9&&p.x<.9&&p.y>-.68&&p.y<.82,'cropped portrait subject')
      close++
    }
    if(env.dawn.value||env.afternoon.value||env.golden.value){
      const r=Math.hypot(light.x,light.z)
      assert.ok(Math.abs(x*light.x+z*light.z)<span*edge*r&&Math.abs(x*light.z-z*light.x)<depth*edge*r,'oriented shadow atlas margin')
    }else assert.ok(Math.abs(x*c-z*s)<span*edge&&Math.abs(x*s+z*c)<depth*edge,'shadow atlas margin')
  }
  let frames=0,verified=0,tyres=0,peak=0,disposed=0
  const point=new T.Vector3(),matrix=new T.Matrix4()
  let target:T.WebGLRenderTarget|null=null
  const renderer={
    getRenderTarget:()=>target,
    setRenderTarget(t:T.WebGLRenderTarget|null){target=t},
    render(scene:T.Scene){
      assert.equal(target?.texture.format,T.RedFormat)
      assert.equal(target?.width,512)
      assert.equal(target?.height,576)
      const body=scene.children[0] as T.Mesh<T.BufferGeometry,T.ShaderMaterial>
      const wheels=scene.children[1] as T.InstancedMesh
      const anchors=body.material.uniforms.anchor.value
      const slot=env.golden.value?goldenLayout:env.afternoon.value?afternoonLayout:env.dawn.value?morningLayout:shadowLayout
      const receiver=actors.root.children.at(-1) as T.Mesh<T.BufferGeometry,T.ShaderMaterial>
      for(const shader of [body.material,receiver.material]){
        assert.equal(shader.uniforms.axes.value,slot.axes)
        assert.equal(shader.uniforms.sunlight.value,slot.light)
      }
      const p=body.geometry.getAttribute('position'),cells=body.geometry.getAttribute('cell')
      const idx=body.geometry.index!,{start,count}=body.geometry.drawRange
      const used=new Set<number>()
      for(let i=start;i<start+count;i+=3){
        const a=cells.getX(idx.getX(i))
        assert.equal(a,cells.getX(idx.getX(i+1)))
        assert.equal(a,cells.getX(idx.getX(i+2)))
        if(a)used.add(a)
      }
      assert.equal(used.size,actors.sunPatches)
      peak=Math.max(peak,used.size)
      if(used.size>closeSlots&&(env.dawn.value||env.golden.value)){
        let previous=0
        for(let k=0;k<used.size;k++){
          const p=anchors[k]
          const dx=p.x+slot.light.x*slot.anchor-camera.position.x
          const dz=p.z+slot.light.y*slot.anchor-camera.position.z
          const d2=dx*dx+dz*dz
          assert.ok(d2>=previous,'a far silhouette took a nearer cell')
          previous=d2
        }
      }
      for(let i=0;i<cells.count;i++){
        const n=cells.getX(i)
        if(!n)continue
        assert.ok(used.has(n))
        projection(point.fromBufferAttribute(p,i),anchors[n-1])
        verified++
      }
      const rim=wheels.geometry.getAttribute('position')
      for(let i=0;i<wheels.count;i++){
        const n=wheels.geometry.getAttribute('cell').getX(i)
        if(!n)continue
        assert.ok(used.has(n))
        wheels.getMatrixAt(i,matrix)
        for(let j=0;j<rim.count;j++)projection(point.fromBufferAttribute(rim,j).applyMatrix4(matrix),anchors[n-1])
        tyres++
      }
      if(!frames++)target!.addEventListener('dispose',()=>disposed++)
    }
  } as unknown as T.WebGLRenderer
  for(const sky of ['day','dawn','afternoon','golden'])for(const id of ['sun','bridgeCycle','bridgeWalk','plazaWalk','youthWalk','bridgeLane','bridgeMedian','westCafe','qimingDoor','qiming','westLane','westWalk','eastLane','eastApproach']){
    set(id)
    env.dawn.value=+(sky==='dawn')
    env.afternoon.value=+(sky==='afternoon')
    env.golden.value=+(sky==='golden')
    for(let i=0;i<32;i++){
      actors.tick(camera,i?i*7.84:.18,'high',false)
      actors.drawShade(renderer,camera)
      assert.equal(target,null)
      if(!actors.sunPatches)continue
      const receiver=actors.root.children.at(-1) as T.Mesh<T.BufferGeometry>
      assert.ok(receiver.visible&&receiver.layers.mask===2)
      const {attributes:{position,place},drawRange}=receiver.geometry
      assert.ok(drawRange.count<=18*actors.sunPatches)
      for(let j=0;j<drawRange.count/6*4;j++){
        assert.ok(place.getX(j)<actors.sunPatches&&place.getY(j)>=0&&place.getY(j)<=1)
        const y=position.getY(j)
        if(id==='westLane'||id==='westWalk')assert.ok(Math.abs(y-.076)<.00001,'raised West shadow '+y)
        if(id==='eastLane'||id==='eastApproach')assert.ok(Math.abs(y-.058)<.00001,'raised East shadow '+y)
        if(Math.abs(y-.199)>.00001)continue
        const [u,v]=bridgeFrame.local([position.getX(j),position.getZ(j)])
        assert.ok(u>=-379.001&&u<=.001&&Math.abs(v)>=3.199&&Math.abs(v)<=13.801,'bridge shadow crossed railing')
      }
    }
  }
  env.dawn.value=env.afternoon.value=env.golden.value=0
  set('bridgeCycle')
  actors.tick(camera,.18,'medium',false)
  actors.drawShade(renderer,camera)
  assert.ok(actors.sunPatches>0)
  const atBridge=disposed
  set('home')
  actors.tick(camera,.18,'medium',false)
  assert.equal(disposed,atBridge+1)
  assert.equal(actors.sunPatches,0)
  for(const quality of ['medium','high'] as const){
    for(const id of ['home','mobile','overview']){
      set('bridgeCycle')
      actors.tick(camera,.18,quality,false)
      actors.drawShade(renderer,camera)
      assert.ok(actors.sunPatches>0)
      const used=disposed
      actors.tick(camera,.19,quality,true)
      assert.equal(disposed,used,'a small turn should retain the caster texture')
      set(id)
      actors.tick(camera,.20,quality,false)
      actors.drawShade(renderer,camera)
      assert.equal(disposed,used+1,id+' '+quality+' release at rest')
      assert.equal(actors.sunPatches,0)
      actors.tick(camera,.21,quality,false)
      assert.equal(disposed,used+1,'duplicate texture disposal')
    }
  }
  set('bridgeCycle')
  const before=frames
  for(const condition of ['clouds','night','rain','fast','low'] as const){
    const dim=condition!=='fast'&&condition!=='low'?env[condition]:undefined
    if(dim)dim.value=1
    actors.tick(camera,.18,condition==='low'?'low':'medium',condition==='fast')
    actors.drawShade(renderer,camera)
    assert.equal(actors.sunPatches,0)
    if(dim)dim.value=0
  }
  assert.equal(frames,before)
  assert.ok(peak>closeSlots&&peak<=shadeCapacity&&verified>200000&&tyres>0)
  framing=true
  for(const id of ['bridgeWalk','plazaWalk','bridgeCycle'])for(const aspect of [.38,.46,.55]){
    const v=frameView(id,aspect)!
    camera.position.set(...v.eye)
    camera.lookAt(...v.aim)
    camera.rotateZ(T.MathUtils.degToRad(v.roll??0))
    camera.fov=v.fov!
    camera.aspect=aspect
    shiftLens(camera,v.shift)
    camera.updateMatrixWorld()
    camera.updateProjectionMatrix()
    for(const t of [.18,.36]){
      close=0
      actors.tick(camera,t,'medium',false)
      actors.drawShade(renderer,camera)
      assert.ok(close>1000,id+' has no close subject')
    }
  }
  console.log('Sunny, dawn, afternoon and golden silhouettes',frames,'poses',verified,'vertices',tyres,'wheels, peak',peak)
}
