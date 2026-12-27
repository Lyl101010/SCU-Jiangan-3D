import assert from 'node:assert/strict'
import * as T from 'three'
import type {Campus,Point,Vec} from '../src/core/types'
import type {Ground} from '../src/navigation/ground'
import type {OrbitWalls} from '../src/navigation/orbitWalls'
import {clearLine} from '../src/navigation/walkGrid'
import type {Materials} from '../src/world/materials'
import {Batch,release} from '../src/model/batch'
import {hanya} from '../src/model/hanya'
import {green,spur,east} from '../src/model/artLawnPlan'
import {north,south,clearance,paving} from '../src/model/artPassagePlan'

const rows=[180,182,184,186,188]
const left=-544,right=-516

/** The old stone wall blocked the eye even when the path was plotted on
 * the upper deck. Cast through the entire building on both mesh levels. */
function trace(data:Campus,detail:boolean){
  const mat=new T.MeshBasicMaterial({side:T.DoubleSide})
  const batch=new Batch({use:()=>mat,floor:()=>mat} as unknown as Materials)
  batch.sign=()=>{}
  hanya(batch,data.buildings.find(b=>b.kind==='art')!,detail)
  const group=batch.build('gallery')
  group.updateMatrixWorld()
  let rays=0
  const hit=(a:Vec,d:Vec,range:number)=>{
    rays++
    const result=new T.Raycaster(new T.Vector3(...a),new T.Vector3(...d),.004,range)
      .intersectObject(group,true)[0]
    return result?.distance
  }
  try{
    group.traverse(o=>{
      if(o instanceof T.Mesh){
        o.geometry.computeBoundingSphere()
        assert.ok(Number.isFinite(o.geometry.boundingSphere.radius),'bad gallery geometry')
      }
    })
    for(const z of rows){
      for(const y of [.36,1.76,3.24,6.38]){
        assert.equal(hit([left,y,z],[1,0,0],right-left),undefined,'blocked eastwards '+[y,z])
        assert.equal(hit([right,y,z],[-1,0,0],right-left),undefined,'blocked westwards '+[y,z])
      }
      for(const x of [spur+.196,-536,-530,-521,east-.195]){
        const toe=hit([x,2.3,z],[0,-1,0],3)
        assert.ok(toe&&Math.abs(toe-(2.3-paving))<.002,'floor '+[x,z,toe])
        const head=hit([x,2.3,z],[0,1,0],8)
        assert.ok(head&&head>=clearance-2.301&&head<=6.8-2.3,'ceiling '+[x,z,head])
        if(x===spur+.196)assert.ok(Math.abs(head-(clearance-2.3))<.002)
        const deck=hit([x,green+1.95,z],[0,-1,0],3)
        assert.ok(deck&&Math.abs(deck-1.95)<.11,'roof '+[x,z,deck])
      }
    }
    for(const z of [175.6,south+1,south+5.1]){
      const d=hit([left,1.76,z],[1,0,0],5)
      assert.ok(d&&Math.abs(d-(spur-left))<.21,'missing wall '+z)
    }
    return rays
  }finally{
    release(group)
    mat.dispose()
  }
}

export function checkArtPassage(data:Campus,g:Ground,walls:OrbitWalls){
  const rays=trace(data,true)
  assert.equal(trace(data,false),rays)
  let steps=0
  for(const z of rows){
    for(const [a,b] of [[left,right],[right,left]]){
      let p:Point=[a,z],floor=g.at(...p)!
      assert.ok(clearLine(g,a,z,floor,b,z,g.at(b,z)!, .24))
      for(let i=1;i<=240;i++){
        p=g.move(p,(b-a)/240,0,floor)
        const [x,v]=p
        assert.ok(Math.abs(x-a-(b-a)*i/240)<1e-6&&Math.abs(z-v)<1e-6,'blocked '+p)
        const y=g.at(x,v,floor)
        assert.ok(y!==null&&Math.abs(y-floor)<.15)
        assert.ok(walls.clear([x,y+1.64,z]),'solid in passage '+p)
        if(x>spur+1&&x<east-1){
          assert.equal(y,paving)
          assert.equal(g.at(x,v),green)
          assert.equal(g.at(x,v,green),green)
          assert.ok(!walls.clear([x,6.74,z]))
        }
        floor=y
        steps++
      }
    }
  }
  for(const x of [-540,-535,-530,-525,-520]){
    assert.equal(g.at(x,north+.17,paving),null)
    assert.equal(g.at(x,south-.17,paving),null)
    assert.equal(g.at(x,south+1,paving),null)
    assert.equal(g.at(x,south+1,green),green)
    assert.equal(g.at(x,178.92,green),null)
    assert.equal(g.at(x,178.92,paving),paving)
    const centre:Point=[x,184]
    assert.ok(g.move(centre,0,-15,paving)[1]>north+.31)
    assert.ok(g.move(centre,0,15,paving)[1]<south-.31)
    assert.ok(g.move(centre,0,-15,green)[1]>179.37)
    assert.ok(g.move(centre,0,15,green)[1]>198)
  }
  for(const x of [spur+.18,east-.18]){
    assert.equal(g.at(x,184,paving),paving)
    assert.equal(g.at(x,184,green),null)
  }
  console.log('Arts passage:',steps,'steps and',rays,'rays per mesh')
}
