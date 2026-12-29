import assert from 'node:assert/strict'
import * as T from 'three'
import {views,frameView,type View} from '../src/core/views'
import {scenicFrame} from '../src/navigation/scenic'
import {shiftLens} from '../src/core/lens'
import type {Campus,Polygon} from '../src/core/types'
import type {Materials} from '../src/world/materials'
import {Lake} from '../src/world/water'
import {WaterSight} from '../src/world/waterSight'
import {WaterPlanes} from '../src/core/elevation'
import {Triangles} from '../src/core/geometry'

export function pose(v:View,ratio:number){
  const camera=new T.PerspectiveCamera(v.fov??48,ratio,.13,4700)
  camera.position.fromArray(v.eye)
  shiftLens(camera,v.shift)
  camera.lookAt(...v.aim)
  camera.rotateZ(T.MathUtils.degToRad(v.roll??0))
  const dist=camera.position.distanceTo(new T.Vector3(...v.aim))
  const zoom=T.MathUtils.smoothstep(31-camera.fov,0,19)*T.MathUtils.smoothstep(dist,70,240)
  camera.near=T.MathUtils.clamp(Math.min(camera.position.y*(.039+1.72*zoom),dist*.037),.13,34)
  camera.far=Math.max(4700,dist+3300)
  camera.updateMatrixWorld()
  camera.updateProjectionMatrix()
  const f=new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
  return {camera,f}
}

export function checkWaterSight(data:Campus,earth:Polygon[]){
  const m={env:{}} as unknown as Materials
  const original=new Lake(data.areas,m,false)
  const optimized=new Lake(data.areas,m,false,earth)
  const names=Object.keys(views)
  for(const ratio of [4/3,390/844,16/9]){
    let before=0,kept=0,frames=0
    const omitted=new Set<string>()
    for(const name of names){
      const v=frameView(name,ratio)??views[name]
      const {camera,f}=pose(v,ratio)
      const old=original.preparePrograms(camera,'medium',f)
      const level=optimized.preparePrograms(camera,'medium',f)
      assert.equal(optimized.preparePrograms(camera,'high',f),level)
      assert.equal(optimized.preparePrograms(camera,'low',f),undefined)
      if(level!==undefined){
        assert.equal(level,old,name)
        kept++
      }
      if(old!==undefined){
        before++
        if(level===undefined)omitted.add(name)
      }
      if(v!==views[name])frames++
    }
    assert.equal(before-kept,omitted.size)
    assert(omitted.size>45)
    for(const name of ['gate','bridgePhoto','home','library','canal','lake'])assert(!omitted.has(name),name)
    if(ratio===4/3){
      for(const name of ['westSeats','westWalk','westLamps','mingyuanPhoto','eastPorch'])assert(omitted.has(name),name)
      // The far water is outside today's useful area, but could be
      // reached in a subsequent moving frame.
      assert(!omitted.has('westLane'))
    }
    console.log('Reflection views',ratio.toFixed(3),names.length,frames,'adapted,',before,'→',kept,'skipped',before-kept)
  }

  // A profile render separately verifies the actual depth buffer. Here
  // compare the first draw with and without the extra ground-opening
  // test, including the portrait lake view high above the far bank.
  let previewPasses=0
  const scene=new T.Scene()
  const driver={getRenderTarget:()=>null,setRenderTarget:()=>{},shadowMap:{needsUpdate:true},
    render(){previewPasses++}} as unknown as T.WebGLRenderer
  for(const [w,h] of [[1280,800],[390,844],[600,900],[844,390],[720,720]]){
    const ratio=w/h
    for(const name of ['artPassage','artGallery','lakeSummer','bridgePhoto','library']){
      const v=scenicFrame(name,ratio,h)??frameView(name,ratio,h)??views[name]
      const {camera,f}=pose(v,ratio)
      const seed=(lake:Lake,arrival:'walk'|'photo')=>{
        const before=previewPasses
        lake.discard()
        lake.update(driver,scene,camera,1,'medium',true,f,true,arrival)
        assert.ok(driver.shadowMap.needsUpdate&&lake.mesh.visible)
        return previewPasses-before
      }
      const old=seed(original,'photo')
      const key=name+' at '+w+' × '+h
      assert.equal(seed(optimized,'walk'),old,'walk-in '+key)
      const inland=name==='artPassage'||name==='artGallery'
      assert.equal(seed(optimized,'photo'),inland?0:old,key)
      if(name!=='library')assert.equal(old,1,'baseline '+key)
    }
  }

  const planes=new WaterPlanes([{layer:'water',id:'test',plan:[[[100,-3],[100,3],[125,3],[125,-3]]]}])
  function mirror(length:number){
    const g=new Triangles()
    const hole:Polygon=[[[100,-3],[100,3],[100+length,3],[100+length,-3]]]
    g.face(hole,-.6,0xffffff)
    return new WaterSight([[[[-500,-500],[-500,500],[500,500],[500,-500]],...hole]],g.bake(),planes)
  }
  const test=(s:WaterSight,y:number,aimZ=0)=>{
    const {camera,f}=pose({eye:[0,y,0],aim:[100,-.6,aimZ],fov:36},1)
    return s.possible(camera,f)
  }
  // From 1.6 m, a 0.6 m drop behind the bank hides the first 37.5 m
  // of water. Reusing a map while moving 5 m closer and .85 m higher
  // can reveal water 23.27 m inside the near bank.
  assert.equal(test(mirror(18),1.6),false)
  const middle=mirror(26)
  assert.equal(test(middle,1.6),true)
  assert.equal(test(middle,1.6,160),false)
  assert.equal(test(middle,1.6),true)
  assert.equal(test(mirror(38),1.6),true)
  assert.equal(test(mirror(18),5),true)
  assert.equal(test(mirror(18),1.2),true)
}
