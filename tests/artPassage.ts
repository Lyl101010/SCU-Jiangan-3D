import assert from 'node:assert/strict'
import * as T from 'three'
import type {Campus,Point,Vec} from '../src/core/types'
import type {Ground} from '../src/navigation/ground'
import type {OrbitWalls} from '../src/navigation/orbitWalls'
import {insideRing,touches} from '../src/core/geometry'
import {rise,tread} from '../src/model/artLoggia'
import {balcony,flightTop,postRows,stairWest,gardenPlan,piers,rimWidth,roofPaths,shaft,soffit} from '../src/model/artSkylightPlan'
import {model} from '../data/art-skylights.json'
import {clearLine} from '../src/navigation/walkGrid'
import type {Materials} from '../src/world/materials'
import {Batch,release} from '../src/model/batch'
import {hanya} from '../src/model/hanya'
import {green,spur,east} from '../src/model/artLawnPlan'
import {north,south,clearance,paving,ceilingRows,ceilingColumns,ceilingDrop} from '../src/model/artPassagePlan'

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
  const hit=(a:Vec,d:Vec,range:number,underLeaves=false)=>{
    rays++
    const result=new T.Raycaster(new T.Vector3(...a),new T.Vector3(...d),.004,range)
      .intersectObject(group,true).find(h=>!underLeaves||!/^(artLeaf|foliage|wood)(-|$)/.test(h.object.name))
    return result?.distance
  }
  try{
    const target=new T.Vector3(0,1,0)
    const lamp=(x:number,z:number,y:number)=>{
      const first=new T.Raycaster(new T.Vector3(x,y-.51,z),target,.001,.562)
        .intersectObject(group,true)[0]
      assert.ok(first?.object.name==='lit-instances'&&Math.abs(first.distance-.51)<.002,
        'ceiling light '+[x,z,y,first?.distance,first?.object.name])
      rays++
    }
    assert.equal(ceilingRows.length*ceilingColumns.length,14)
    for(const z of ceilingRows)for(const x of ceilingColumns)lamp(x,z,ceilingDrop)
    for(const z of piers.slice(0,-1))for(const x of [shaft-1.136,shaft+1.136])
      lamp(x,z,soffit-.116)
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
        // The western probe is inside the new edge planting. Inspect the
        // roof below it, and separately check the walk clear of leaves.
        const deck=hit([x,green+1.95,z],[0,-1,0],3,x===spur+.196)
        assert.ok(deck&&Math.abs(deck-1.95)<.11,'roof '+[x,z,deck])
      }
    }
    for(let z=179.65;z<208;z+=.4){
      const u=hit([spur+.932,green+2.35,z],[0,-1,0],2.65)
      assert.ok(u&&Math.abs(u-2.35)<.12,'overhang on roof approach '+[z,u])
    }
    for(const z of [175.6,south+1,south+5.1]){
      const d=hit([left,1.76,z],[1,0,0],5)
      assert.ok(d&&Math.abs(d-(spur-left))<.21,'missing wall '+z)
    }
    // Both the arch and the roof lining must be cut through. Also
    // test the two chords from both sides, and the square end post.
    for(const [k,z] of model.z.entries()){
      const left=model.west[k],right=model.east[k]
      for(const x of [left-.84,left,left+1.21,right-1.52,right-.87]){
        const t=k===1&&x>shaft?z-.84:z
        assert.equal(hit([x,1.72,t],[0,1,0],11),undefined,'blocked opening '+[x,t])
        assert.equal(hit([x,11,t],[0,-1,0],9.28),undefined,'open from above '+[x,t])
      }
      const p=hit([right+.65,1.72,z],[0,1,0],11)
      if(k<2)assert.ok(p&&Math.abs(p-(soffit-1.72))<.035,'missing chord '+z)
      else assert.equal(p,undefined)
    }
    for(const z of piers){
      const distance=hit([shaft-1.88,2,z],[1,0,0],2)
      assert.ok(distance&&Math.abs(distance-1.48)<.012,'column missing '+z)
    }
    // The river stair goes down towards positive Z. At both detail
    // levels the camera must see all the risers through the open bay.
    for(let i=0;i<17;i++){
      const z=flightTop+tread*(i+.5)
      const d=hit([stairWest+.63,6.26,z],[0,-1,0],6.24)
      assert.ok(d&&Math.abs(6.26-d-(3.46-i*rise))<.004,'stair tread '+[i,d])
    }
    for(const z of postRows){
      const d=hit([balcony-2.2,1.88,z],[1,0,0],3.15)
      assert.ok(d&&Math.abs(d-1.914)<.008,'open pier '+z)
    }
    return rays
  }finally{
    release(group)
    mat.dispose()
  }
}

export function checkArtPassage(data:Campus,g:Ground,walls:OrbitWalls){
  for(const detail of [true,false]){
    const {outline,holes}=gardenPlan(detail)
    assert.equal(holes.length,10)
    for(const [[a,b],[c,d]] of roofPaths){
      const length=Math.ceil(Math.hypot(c-a,d-b)/.09)
      for(let i=0;i<=length;i++){
        const p:Point=[a+(c-a)*i/length,b+(d-b)*i/length]
        assert.ok(insideRing([p[0],p[1]===209?208.999999:p[1]],outline),'paving off the roof '+p)
        for(const hole of holes)assert.ok(!touches(p,[hole],.515+rimWidth),'paving in opening '+p)
      }
    }
  }
  for(const z of piers){
    assert.equal(g.at(shaft,z),null,'column '+z)
    assert.ok(!walls.clear([shaft,1.72,z]))
  }
  for(const [i,z] of model.z.entries())for(const x of [model.west[i],model.east[i]-1.37]){
    assert.notEqual(g.at(x,z),null,'walk under opening '+[x,z])
    assert.ok(walls.clear([x,7.16,z]),'camera cut '+[x,z])
  }
  for(const z of postRows){
    assert.equal(g.at(balcony,z),null)
    assert.ok(!walls.clear([balcony,1.79,z]))
    assert.notEqual(g.at(balcony-1.42,z),null)
  }
  for(let i=0;i<17;i++){
    const z=flightTop+tread*(i+.5)
    assert.equal(g.at(stairWest+.67,z),null)
    assert.ok(!walls.clear([stairWest+.67,1.77,z]))
  }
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
