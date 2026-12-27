import assert from 'node:assert/strict'
import * as T from 'three'
import type {Point,Vec} from '../src/core/types'
import type {Ground} from '../src/navigation/ground'
import type {OrbitWalls} from '../src/navigation/orbitWalls'
import type {Materials} from '../src/world/materials'
import {views} from '../src/core/views'
import {Batch,release} from '../src/model/batch'
import {artLawn} from '../src/model/artLawn'
import {chinese,college,count,english,green,level,lift,lowBed,rail,run,lamp,
        stations,terrace,top} from '../src/model/artLawnPlan'

function trace(detail:boolean){
  const material=new T.MeshBasicMaterial({side:T.DoubleSide})
  const make=()=>material
  const batch=new Batch({use:make,floor:make} as unknown as Materials)
  artLawn(batch,detail)
  const group=batch.build('w604434193')
  group.updateMatrixWorld()
  // Vegetation has cut-out silhouettes. A triangle test on the entire
  // transparent leaf rectangle would report a false positive.
  const parts=group.children.filter(o=>o.name!=='artLeaf')
  let rays=0
  const cast=(p:Vec,d:Vec,dist:number)=>{
    rays++
    return new T.Raycaster(new T.Vector3(...p),new T.Vector3(...d),.0001,dist)
      .intersectObjects(parts,false)[0]?.distance
  }
  try{
    for(const x of [-520.43,-520.2,-519.97]){
      for(const h of [.55,1.05,1.68]){
        assert.equal(cast([x,green+h,217.9],[0,0,-1],4),undefined,'narrow roof passage')
        assert.equal(cast([x,green+h,213.9],[0,0,1],4),undefined,'narrow stair approach')
      }
      for(let i=0;i<count;i++){
        const z=top+run*(i+.5),y=level(z)
        const d=cast([x,y+1.68,z],[0,-1,0],2)
        assert.ok(d!==undefined&&Math.abs(1.68-d-.096)<.008,'tread '+i)
        // A flat ramp can meet every centre sample. Check for a vertical
        // face too, below the front edge of each tread, in both meshes.
        const front=z+run*.5
        const face=cast([x,level(front)+.086,front+.21],[0,0,-1],.4)
        assert.ok(face!==undefined&&Math.abs(face-.21)<.004,'riser '+i)
      }
    }
    for(const z of stations){
      const p=new T.Vector3(rail+.37,level(z)+lamp-.03,z)
      const first=new T.Raycaster(p,new T.Vector3(-1,0,0),.001,.382).intersectObjects(parts,false)[0]
      assert.ok(first?.object.name.startsWith('lit')&&Math.abs(first.distance-.306)<.006,'bollard '+z)
      rays++
    }
    for(const z of [210,216,220,221,222,224,225.8]){
      const d=cast([-538.8,terrace(z)+1,z],[0,-1,0],1.1)
      assert.ok(d!==undefined&&Math.abs(d-.962)<.003,'west path at '+z)
    }
    const [,a,b,z,h]=college[1]
    const through=(u:number)=>cast([a+(b-a)*u,level(z)+lift+h*.5,z+.18],[0,0,-1],.53)
    assert.equal(through(.5),undefined,'O must be open')
    assert.ok(Math.abs((through(.074)??0)-.18)<.001,'O front')
    const back=cast([a+(b-a)*.074,level(z)+lift+h*.5,z-.38],[0,0,1],.45)
    assert.ok(back!==undefined&&Math.abs(back-(detail?.194:.38))<.001,'O reverse')
    return rays
  }finally{
    release(group)
    material.dispose()
  }
}

export function checkArtLawn(ground:Ground,walls:OrbitWalls){
  for(const v of [views.artSlope,views.artSlopePhoto])assert.ok(walls.clear(v.eye))
  for(const [s,a,b,z] of [...college,...english,...chinese]){
    assert.equal(ground.at((a+b)*.5,z),null,'walked through '+s)
    assert.ok(!walls.clear([(a+b)*.5,level(z)+.37,z]))
  }
  for(const z of stations)assert.equal(ground.at(rail,z),null,'walked through a light')
  for(const [x,z] of lowBed)assert.equal(ground.at(x,z),null,'walked through hedge')
  let steps=0,max=0
  function walk(path:Point[]){
    let p=path[0],y=ground.at(...p)!
    for(const [x,z] of path.slice(1)){
      const start=p,dx=x-p[0],dz=z-p[1],n=Math.ceil(Math.hypot(dx,dz)/.15)
      for(let i=1;i<=n;i++){
        p=ground.move(p,dx/n,dz/n,y)
        assert.ok(Math.hypot(p[0]-start[0]-dx*i/n,p[1]-start[1]-dz*i/n)<.001,'lawn drift')
        const to=ground.at(...p,y)
        assert.ok(to!==null&&Math.abs(to-y)<.1,'grade jump')
        max=Math.max(max,Math.abs(to-y))
        assert.ok(walls.clear([p[0],to+1.65,p[1]]),'camera too close to screen')
        y=to
        steps++
      }
    }
  }
  const route:Point[]=[[-520.2,252],[-520.2,181.2],[-538.8,181.2],[-538.8,226]]
  walk(route)
  walk(route.reverse())
  for(const x of [-520.43,-519.97]){
    walk([[x,251],[x,182]])
    walk([[x,182],[x,251]])
  }
  const rays=trace(false)
  assert.equal(trace(true),rays)
  console.log('Arts College lawn:',steps,'steps, max rise',max.toFixed(3),'m, rays per mesh',rays)
}
