import assert from 'node:assert/strict'
import * as T from 'three'
import { lakeLevel,poolLevel,canalWater,waterHeight,WaterPlanes } from '../src/core/elevation'
import type { Campus } from '../src/core/types'
import {medians,medianShoots} from '../src/model/median'
import {inside} from '../src/core/geometry'
import { bridgeFrame,bridgeLamps,longBridge } from '../src/model/axial'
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
    release(root)
  }
  mat.dispose()
  console.log('Bridge rails and clear openings,',rays,'rays across two detail levels')
}
