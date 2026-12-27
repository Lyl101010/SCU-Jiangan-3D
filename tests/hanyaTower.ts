/** Hanya's marker is an estimate separate from the four-storey wing.
 * Cast against both production meshes, including the two open returns. */
import assert from 'node:assert/strict'
import * as T from 'three'
import type {Campus, Vec} from '../src/core/types'
import {inside} from '../src/core/polygon'
import {views} from '../src/core/views'
import {Batch,release} from '../src/model/batch'
import {hanyaMarker,markerBase} from '../src/model/hanyaMarker'
import type {Materials} from '../src/world/materials'
import type {Ground} from '../src/navigation/ground'
import {OrbitWalls} from '../src/navigation/orbitWalls'
import {model,old} from '../data/hanya-tower.json'

const {x,z,span,depth,height}=model
const west=x-span*.5,east=x+span*.5

function inspectMarker(detail:boolean){
  const material=new T.MeshBasicMaterial({side:T.DoubleSide})
  const batch=new Batch({use:()=>material} as unknown as Materials)
  hanyaMarker(batch,detail)
  const node=batch.build('hanya')
  node.updateMatrixWorld()
  let rays=0
  const hit=(p:Vec,dir:Vec,far:number)=>{
    rays++
    return new T.Raycaster(new T.Vector3(...p),new T.Vector3(...dir),.001,far)
      .intersectObject(node,true)[0]?.distance
  }
  try{
    for(const u of [west+.19,x,east-.22])for(const v of [z-2.5,z,z+2.5]){
      const d=hit([u,height+3,v],[0,-1,0],6)
      assert.ok(d!==undefined&&Math.abs(d-3)<.005,'marker roof')
    }
    for(const dir of [-1,1]){
      const from=z-dir*(depth*.5+2)
      for(const u of [x-.9,x,x+.9])for(const y of [30.93,31.73,32.09])
        assert.equal(hit([u,y,from],[0,0,dir],depth+4),undefined,'crown must transmit sky')
      for(const u of [west+.6,east-.6])
        assert.ok(hit([u,31.73,from],[0,0,dir],3),'missing return')
    }
    for(const y of [8.06,12,15.95]){
      for(const [u,v] of [[-578.55,108],[-571,112.05]]){
        const d=hit([u,y+1.6,v],[0,-1,0],2)
        assert.ok(d!==undefined&&Math.abs(d-1.6)<.005,'gallery floor')
        assert.equal(hit([u,y+.12,v],[0,1,0],2.15),undefined,'gallery clearance')
      }
    }
    for(const u of [-578.6,-571]){
      const d=hit([u,1.82,112],[0,1,0],7)
      assert.ok(d!==undefined&&Math.abs(d-5.90)<.01,'lower passage overhead')
    }
    for(let i=0;i<8;i++){
      const y=.18+(i+.25)*3.94+.76*1.97/(depth-2.92)-.131
      // Sight a diagonal through the east slot, away from the rail.
      const d=hit([east+3,y,z-.76],[-1,0,0],5)
      assert.ok(d!==undefined&&d>3.48,'missing stair flight '+i)
    }
    return rays
  }finally{
    release(node)
    material.dispose()
  }
}

export function checkHanyaTower(data:Campus,ground:Ground){
  const b=data.buildings.find(o=>o.id==='w604434193')!
  assert.equal(b.height,16.5)
  for(const v of markerBase()[0])assert.ok(inside(v,b.plan),'tower outside art faculty')
  const walls=new OrbitWalls(data)
  assert.equal(ground.at(x,z),null,'marker base must block walkers')
  assert.notEqual(ground.at(old.x,old.z),null,'invisible former marker')
  assert.ok(walls.clear([old.x,22,old.z]))
  for(const y of [1.82,17,29,height-.07])assert.ok(!walls.clear([x,y,z]))
  assert.ok(walls.clear([x,height+2,z]))
  for(const [u,v] of [[-578.55,108],[-571,112.05]]){
    assert.notEqual(ground.at(u,v),null)
    assert.ok(walls.clear([u,1.82,v]))
    for(const y of [8.06,12,15.95])assert.ok(!walls.clear([u,y-.15,v]))
  }
  for(const name of ['artCollegePhoto','artMarker','artBridges'])assert.ok(walls.clear(views[name].eye))
  const far=inspectMarker(false)
  assert.equal(inspectMarker(true),far)
  console.log('Hanya marker, ray checks per detail level',far)
}
