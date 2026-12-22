import assert from 'node:assert/strict'
import * as T from 'three'
import { lakeLevel,poolLevel,canalWater,waterHeight,WaterPlanes } from '../src/core/elevation'
import type { Campus } from '../src/core/types'
import {medians,medianShoots} from '../src/model/median'
import {inside} from '../src/core/geometry'
import { bridgeFrame,bridgeLamps,longBridge } from '../src/model/axial'
import { focusBridge,mast,mastU,railCentres } from '../src/model/bridgeHardware'
import { views } from '../src/core/views'
import { Batch,release } from '../src/model/batch'
import type { Materials } from '../src/world/materials'

/** A horizontal ray checks the actual side rails, independently of the
 * navigation index. The central links are unobstructed at all five heights. */
export function checkBridge(data:Campus){
  const planes=new WaterPlanes(data.areas)
  const levels=data.areas.filter(a=>a.layer==='water').map(waterHeight)
  assert.equal(levels.filter(h=>h===lakeLevel).length,3)
  assert.equal(levels.filter(h=>h===poolLevel).length,10)
  assert.equal(levels.filter(h=>h===canalWater).length,2)
  for(const [x,z] of [[-217,131],[-480,-130],[-334,279],[-165,208],[-187,273],[-122,185]]){
    assert.equal(planes.nearest(x,z),lakeLevel)
  }
  for(const [x,z] of [[34,433],[23,397]])assert.equal(planes.nearest(x,z),poolLevel)
  for(const [x,z] of [[157,-71],[116,-4],[398,-220],[257,-114]])assert.equal(planes.nearest(x,z),canalWater)
  const mat=new T.MeshBasicMaterial({side:T.DoubleSide})
  const lake=data.areas.find(a=>a.id==='r9454822')!.plan
  let sprouts=0,edge=0,reach=0
  for(const [i,{mid,span}] of medians.entries()){
    medianShoots(i,(x,y,z,w,yaw,slope)=>{
      // Include each card's extent and the projected wind displacement.
      const dx=w*.5*(Math.abs(Math.cos(yaw))+Math.abs(Math.sin(yaw)*Math.sin(slope)))+.032
      const dz=w*.5*(Math.abs(Math.sin(yaw))+Math.abs(Math.cos(yaw)*Math.sin(slope)))+.023
      const end=Math.abs(x-mid)+dx-span*.5
      edge=Math.max(edge,Math.abs(z)+dz)
      reach=Math.max(reach,end)
      assert.ok(!inside(bridgeFrame.q(x,z),lake)&&y>0)
      for(const sign of [-1,1])assert.ok(!inside(bridgeFrame.q(x+sign*dx,z+sign*dz),lake))
      sprouts++
    })
  }
  assert.ok(edge<3.11&&reach<.75&&sprouts===12138)
  console.log('Long bridge planting',sprouts,'edge',edge.toFixed(2),'end',reach.toFixed(2))
  // Each outside lamp sits between the two short paired posts. The
  // north exit must not be filled back in with a support.
  for(const [left,right] of [[-379,0],[-379,-290.8],[-287,0]]){
    const seats=railCentres(left,right,true)
    for(let i=0;i<seats.length;i++){
      const t=seats[i]
      assert.ok(t>=left+.064&&t<=right-.064)
      if(i)assert.ok(t-seats[i-1]>.14&&t-seats[i-1]<=2.50)
    }
    for(let i=0;i<mast.count;i++)for(const side of [-1,1]){
      const pos=mastU(i)+side*.17
      if(pos>left&&pos<right)assert.ok(seats.some(x=>Math.abs(x-pos)<1e-5))
    }
  }
  let rays=0
  for(const detail of [false,true]){
    const b=new Batch({use:()=>mat,floor:()=>mat} as unknown as Materials)
    const drawPier=b.cylinder.bind(b)
    let count=0
    b.cylinder=(point,r,h,...args)=>{
      if(r>.45&&r<.46&&h>1){
        assert.ok(point[1]-h/2<lakeLevel&&point[1]+h/2>-.59)
        count++
      }
      drawPier(point,r,h,...args)
    }
    // Each of the 58 luminous faces must stay tilted and coincide with
    // its own glow when swapping between motion and close geometry.
    const lamps=bridgeLamps().slice(-58).map(p=>new T.Vector3(...p))
    const drawFace=b.quad.bind(b)
    b.quad=(p,q,r,s,color,surface,uv)=>{
      if(surface==='lit'){
        const vertices=[p,q,r,s].map(v=>new T.Vector3(...v))
        const mid=vertices.reduce((a,v)=>a.add(v),new T.Vector3()).multiplyScalar(.25)
        const k=lamps.findIndex(v=>v.distanceTo(mid)<.025)
        if(k>=0){
          const normal=new T.Triangle(vertices[0],vertices[1],vertices[2]).getNormal(new T.Vector3())
          assert.ok(Math.abs(Math.abs(normal.y)-.676)<.003,'tilt of the lamp')
          const [u,v]=bridgeFrame.local([mid.x,mid.z])
          const inward=new T.Vector3(...bridgeFrame.p(u,mid.y-.676,v-Math.sign(v)*.737)).sub(mid).normalize()
          assert.ok(Math.abs(inward.dot(normal))>.999,'lamp should face its own deck')
          lamps.splice(k,1)
        }
      }
      drawFace(p,q,r,s,color,surface,uv)
    }
    b.sign=()=>{}
    longBridge(b,detail)
    assert.equal(lamps.length,0,'missing lamp faces')
    assert.equal(count,116,'bridge columns crossing the water plane')
    const root=b.build('long')
    root.updateMatrixWorld()
    const blocked=(u:number,h:number,v1:number,v2:number)=>{
      const at=(v:number)=>new T.Vector3(...bridgeFrame.p(u,.18+h,v))
      const origin=at(v1),dir=at(v2).sub(origin),length=dir.length()
      rays++
      return new T.Raycaster(origin,dir.normalize(),0,length).intersectObject(root,true).length>0
    }
    for(const h of [.38,.604,.828,1.052,1.275]){
      for(const u of [-376,-288.35,-201.9,-148.65,-118.45,-78.05,-39.2]){
        assert.ok(!blocked(u,h,-8.5,8.5),'crossing '+u+' at '+h)
      }
      assert.ok(!blocked(-288.9,h,-8.5,-16),'lakeside exit')
      for(const u of [-316,-184,-91,-55,-11]){
        for(const side of [-1,1]){
          assert.ok(blocked(u,h,side*8.5,0),'inner rail')
          assert.ok(blocked(u,h,side*8.5,side*15),'outer rail')
        }
      }
    }
    if(detail){
      const near=root.getObjectByName('长桥 · 夹板') as T.InstancedMesh
      const far=root.getObjectByName('长桥 · 远立柱') as T.InstancedMesh
      const keys=(mesh:T.InstancedMesh)=>Array.from({length:mesh.count},(_,i)=>
        mesh.instanceMatrix.array.slice(16*i,16*i+16).join(','))
      const all=keys(near).sort()
      assert.equal(new Set(all).size,all.length)
      assert.equal(far.count,0)
      const camera=new T.PerspectiveCamera(51,1.5,.13,5000)
      const counts:number[]=[]
      for(const shot of ['bridgeWalk','bridgeRail','bridgePhoto','overview','bridgeRail','bridgeWalk'] as const){
        const entry=views[shot]
        camera.position.fromArray(entry.eye)
        camera.fov=entry.fov||48
        camera.updateProjectionMatrix()
        focusBridge(root,camera,667)
        assert.equal(near.visible,near.count>0)
        assert.equal(far.visible,far.count>0)
        assert.deepEqual(keys(near).concat(keys(far)).sort(),all,'lost or repeated rail supports')
        const v1=near.instanceMatrix.version,v2=far.instanceMatrix.version
        focusBridge(root,camera,667)
        assert.equal(v1,near.instanceMatrix.version)
        assert.equal(v2,far.instanceMatrix.version)
        counts.push(near.count)
      }
      assert.ok(counts[0]>0&&counts[0]<all.length*.25&&counts[1]>counts[0]&&counts[3]===0)
      assert.equal(counts[1],counts[4])
      assert.equal(counts[0],counts[5])
      for(const u of [-399,-379,-302,-288,-250,-114,-8,22]){
        camera.position.fromArray(bridgeFrame.p(u,1.82,8.5))
        focusBridge(root,camera,667)
        assert.deepEqual(keys(near).concat(keys(far)).sort(),all)
        for(let i=0;i<far.count;i++){
          const p=new T.Vector3().setFromMatrixPosition(new T.Matrix4().fromArray(far.instanceMatrix.array,i*16))
          assert.ok(p.distanceTo(camera.position)>40)
        }
      }
      console.log('Bridge brackets',all.length,'near',counts,'triangles per mesh',near.geometry.index!.count/3,far.geometry.index!.count/3)
    }
    release(root)
  }
  mat.dispose()
  console.log('Bridge rails and clear openings,',rays,'rays across two detail levels')
}
