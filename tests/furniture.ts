import assert from 'node:assert/strict'
import * as T from 'three'
import {StreetFurniture} from '../src/world/streetFurniture'
import {Streetlights} from '../src/world/lights'
import {conditions,type Materials} from '../src/world/materials'
import {frame} from '../src/model/api'
import {seats,lamps,benchRise,benchHalf,benchFront,benchBack,lightBase} from '../src/model/streetFurniture'
import {Ground} from '../src/navigation/ground'
import {inside} from '../src/core/geometry'
import type {Campus} from '../src/core/types'
import type {Plant} from '../src/world/planting'

/** Check the backs, both ends and the ground under each generated seat.
 * The first index omits only these fixtures. The second is the same one
 * used by the visitor, including furniture, landings and wall clearance. */
export function checkFurniture(data:Campus,trees:Plant[],ground:Ground){
  const soil=new Ground(data,[trees],false)
  let points=0,maximum=0,attempts=0
  let raised=0
  const test=(x:number,z:number,rise=0,base=soil)=>{
    const floor=base.at(x,z)
    assert.ok(floor!==null&&Math.abs(floor-rise)<.105,'obstructed fixture at '+[x,z]+' ground '+floor)
    if(rise>0)assert.ok(Math.abs(floor-rise-.07)<1e-6,'uneven raised bench')
    maximum=Math.max(maximum,Math.abs(floor-rise))
    points++
  }
  for(const [x,z,yaw] of seats){
    const {q,local}=frame([x,z],yaw),rise=benchRise(x,z)
    if(rise>0)raised++
    for(const v of [benchBack-.12,0,benchFront+.12])
      for(let i=0;i<=12;i++)test(...q((i/6-1)*(benchHalf+.12),v),rise)
    for(const t of [-.86,0,.86])assert.equal(ground.at(...q(t,0)),null)
    const start=q(0,1)
    assert.notEqual(ground.at(...start),null,'no space in front of '+[x,z])
    const finish=ground.move(start,2*(x-start[0]),2*(z-start[1]))
    assert.ok(local(finish)[1]>.54,'walked through a bench')
    attempts++
  }
  // A lamp may be planted inside an impassable bed. Its entire foot
  // must fit on the soil, clear of the stone rim and other obstacles.
  // For those posts alone, sample the grade without the eight planters.
  const beds=data.areas.filter(a=>a.id==='east-rim').map(a=>[a.plan[1]])
  const under=new Ground({...data,areas:data.areas.filter(a=>a.id!=='east-rim')},[trees],false)
  let planted=0
  for(const [x,z] of lamps){
    const bed=beds.find(b=>inside([x,z],b))
    if(bed)planted++
    assert.equal(ground.at(x,z),null)
    for(let i=0;i<=8;i++){
      const r=i===8?0:lightBase
      const a=x+r*Math.cos(i*Math.PI/4),b=z+r*Math.sin(i*Math.PI/4)
      if(bed){
        assert.ok(inside([a,b],bed),'lamp overlaps the garden rim')
        assert.equal(soil.at(a,b),null)
        assert.equal(ground.at(a,b),null)
        test(a,b,0,under)
      }else test(a,b)
    }
  }
  assert.equal(planted,2)
  checkInstances()
  assert.equal(raised,1)
  assert.equal(seats.length,482)
  assert.equal(lamps.length,149)
  assert.equal(attempts,seats.length)
  console.log('Ground below street furniture',seats.length,'seats',lamps.length,'lamps',points,'probes, max rise',maximum.toFixed(3),attempts,'approaches')
}

function checkInstances(){
  const env=conditions()
  const furniture=new StreetFurniture({env,groundMap:new T.Texture()} as Materials,new Streetlights(env))
  const chair=furniture.root.children[0] as T.InstancedMesh
  const pole=furniture.root.children[1] as T.InstancedMesh
  for(const mesh of [chair,pole]){
    mesh.geometry.computeBoundingBox()
    assert.ok(mesh.geometry.boundingBox!.min.y<0)
    assert.ok(mesh.geometry.index!.count<3*600)
  }
  const {min,max}=chair.geometry.boundingBox!
  assert.ok(min.x>=-benchHalf-.001&&max.x<=benchHalf+.001)
  assert.ok(min.z>=benchBack-.001&&max.z<=benchFront+.001)
  const camera=new T.PerspectiveCamera(63,1.5,.1,360)
  const frustum=new T.Frustum()
  const matrix=new T.Matrix4()
  for(const [mesh,table] of [[chair,seats],[pole,lamps]] as const){
    for(const [x,z,yaw] of table){
      camera.position.fromArray(frame([x,z],yaw).p(0,1.71,4))
      camera.lookAt(x,1,z)
      camera.updateMatrixWorld()
      frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
      furniture.tick(camera,frustum,'low',true)
      let present=false
      for(let j=0;j<mesh.count;j++){
        mesh.getMatrixAt(j,matrix)
        const a=matrix.elements
        if(Math.hypot(a[12]-x,a[14]-z)<.001){
          assert.ok(Math.abs(a[13]-(mesh===chair?benchRise(x,z):0))<.00001)
          assert.ok(Math.abs(a[8]-Math.sin(yaw))<.00001)
          present=true
        }
      }
      assert.ok(present,mesh.name+' missing during motion at '+[x,z])
      const glow=furniture.root.children[2] as T.Points
      assert.equal(glow.geometry.drawRange.count,pole.count)
    }
  }
  camera.position.y=650
  furniture.tick(camera,frustum,'high',false)
  assert.deepEqual(furniture.count,{seats:0,lamps:0})
  console.log('Fast path retains all nearby fixtures in view and culls them at campus height.')
}
