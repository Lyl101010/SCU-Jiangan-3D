import assert from 'node:assert/strict'
import * as T from 'three'
import { bridgeFrame,longBridge } from '../src/model/axial'
import { Batch,release } from '../src/model/batch'
import type { Materials } from '../src/world/materials'

/** A horizontal ray checks the actual side rails, independently of the
 * navigation index. The central links are unobstructed at all five heights. */
export function checkBridge(){
  const mat=new T.MeshBasicMaterial({side:T.DoubleSide})
  let rays=0
  for(const detail of [false,true]){
    const b=new Batch({use:()=>mat,floor:()=>mat} as unknown as Materials)
    b.sign=()=>{}
    longBridge(b,detail)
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
