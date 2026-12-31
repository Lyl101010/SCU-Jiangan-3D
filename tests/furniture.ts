import assert from 'node:assert/strict'
import * as T from 'three'
import {StreetFurniture} from '../src/world/streetFurniture'
import {Streetlights} from '../src/world/lights'
import {conditions,type Materials} from '../src/world/materials'
import {frame} from '../src/model/api'
import {eastHead,eastReach,isEastPole,isEastSeat,eastSeatHeight} from '../src/model/eastFixtures'
import {seats,lamps,avenueLamps,woodLamps,woodHead,isWoodLamp,roadBulb,benchRise,benchHalf,benchFront,benchBack,lightBase} from '../src/model/streetFurniture'
import {Ground} from '../src/navigation/ground'
import {inside} from '../src/core/geometry'
import type {Campus} from '../src/core/types'
import type {Plant} from '../src/world/planting'

/** Check seat backs, both ends and the ground below each row. Compare
 * the navigable campus with the same ground prior to adding fixtures. */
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
  // For those posts alone, sample the grade without the planters.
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
  assert.equal(planted,3)
  checkInstances()
  assert.equal(raised,1)
  assert.equal(seats.length,483)
  assert.equal(avenueLamps.length,150)
  assert.equal(woodLamps.length,5)
  assert.equal(lamps.length,155)
  // The thin side of the base must also stop an oblique walker. The
  // clear strip both along the road and behind the lamp should stay open.
  for(const [x,z,a] of woodLamps){
    const {q,local}=frame([x,z],a)
    for(const side of [-1,1]){
      const start=q(side*.88,-.85)
      const end=ground.move(start,2*(x-start[0]),2*(z-start[1]))
      assert.ok(Math.hypot(end[0]-x,end[1]-z)>.46)
      const along=q(side*.82,-.92),other=q(side*.82,.92)
      const clear=ground.move(along,other[0]-along[0],other[1]-along[1])
      assert.ok(local(clear)[1]>.919)
    }
  }
  assert.equal(attempts,seats.length)
  console.log('Ground below street furniture',seats.length,'seats',lamps.length,'lamps',points,'probes, max rise',maximum.toFixed(3),attempts,'approaches')
}

function checkInstances(){
  const env=conditions()
  const furniture=new StreetFurniture({env,groundMap:new T.Texture()} as Materials,new Streetlights(env))
  const chair=furniture.root.children[0] as T.InstancedMesh
  const pole=furniture.root.children[1] as T.InstancedMesh
  const block=furniture.root.getObjectByName('东园嵌木矮凳') as T.InstancedMesh
  const stem=furniture.root.getObjectByName('东园弧臂灯') as T.InstancedMesh
  const park=furniture.root.getObjectByName('林缘白灯') as T.InstancedMesh
  const posts=lamps.filter(isEastPole),paired=seats.filter(isEastSeat)
  assert.equal(posts.length,3)
  assert.equal(paired.length,3)
  assert.equal(paired.filter(([x,z])=>benchRise(x,z)!==0).length,0)
  for(const mesh of [chair,pole,block,stem,park]){
    mesh.geometry.computeBoundingBox()
    assert.ok(mesh.geometry.boundingBox!.min.y<0)
    assert.ok(mesh.geometry.index!.count<3*600)
  }
  for(const mesh of [chair,block]){
    const {min,max}=mesh.geometry.boundingBox!
    assert.ok(min.x>=-benchHalf-.001&&max.x<=benchHalf+.001)
    assert.ok(min.z>=benchBack-.001&&max.z<=benchFront+.001)
    if(mesh===block)assert.ok(Math.abs(max.y-eastSeatHeight)<1e-6)
  }
  // At seated height the timber, front and rear plinth should be solid.
  // Single-sided rays also catch inverted winding on the new bevels.
  const geometry=new T.Mesh(block.geometry,new T.MeshBasicMaterial())
  const ray=new T.Raycaster()
  for(const sign of [-1,1])for(const x of [-.79,-.25,.25,.79]){
    for(const y of [.091,.19,.411]){
      ray.set(new T.Vector3(x,y,sign*1),new T.Vector3(0,0,-sign))
      const hit=ray.intersectObject(geometry,false)[0]
      const halfDepth=y<.12?(Math.abs(x)>.55?.251:.233):y>.3&&Math.abs(x)<.72?.272:.267
      assert.ok(hit&&Math.abs(hit.point.z+.012-sign*halfDepth)<.0001,'open bench face '+[sign,x,y])
    }
    ray.set(new T.Vector3(x,1,0),new T.Vector3(0,-1,0))
    const top=ray.intersectObject(geometry,false)[0]
    assert.ok(top&&Math.abs(top.point.y-eastSeatHeight)<.005)
  }
  geometry.material.dispose()
  const {finish,position}=stem.geometry.attributes
  const emitter=new T.Box3(),pt=new T.Vector3()
  for(let i=0;i<finish.count;i++)if(finish.getW(i)>1.5)emitter.expandByPoint(pt.fromBufferAttribute(position,i))
  assert.ok(emitter.getCenter(pt).distanceTo(new T.Vector3(eastReach,eastHead,0))<1e-5)
  const cap=new T.Box3(), finishPark=park.geometry.attributes.finish
  for(let i=0;i<finishPark.count;i++)if(finishPark.getW(i)>1.5)
    cap.expandByPoint(pt.fromBufferAttribute(park.geometry.attributes.position,i))
  assert.ok(!cap.isEmpty()&&cap.getCenter(pt).distanceTo(new T.Vector3(0,woodHead,0))<1e-5)
  const testPole=new T.Mesh(park.geometry,new T.MeshBasicMaterial())
  for(const y of [.06,.21,.38,.6,1.71,3.12,4.71,5.24,5.36,5.54]){
    for(let i=0;i<12;i++){
      const x=Math.cos(i*Math.PI/6+.12),z=Math.sin(i*Math.PI/6+.12)
      ray.set(new T.Vector3(x,y,z),new T.Vector3(-x,0,-z))
      const hit=ray.intersectObject(testPole,false)[0]
      assert.ok(hit&&hit.distance>.78&&hit.distance<.97,'gap in the park lamp at '+y)
    }
  }
  const glow=furniture.root.children[2] as T.Points
  const offsets=glow.geometry.attributes.position
  const registry=new Map(lamps.map(f=>[Math.round(f[0]*100)*1e6+Math.round(f[1]*100),f]))
  const matchLights=()=>{
    assert.equal(furniture.count.seats,chair.count+block.count)
    assert.equal(glow.geometry.drawRange.count,pole.count+stem.count+park.count)
    const ids=new Set<number>()
    for(const light of [pole,stem,park])for(let j=0;j<light.count;j++){
      light.getMatrixAt(j,matrix)
      const k=Math.round(matrix.elements[12]*100)*1e6+Math.round(matrix.elements[14]*100)
      const base=registry.get(k)!
      assert.ok(base&&!ids.has(k))
      ids.add(k)
      assert.equal(light===stem,isEastPole(base))
      assert.equal(light===park,isWoodLamp(base))
      const offset=light===pole?0:light===stem?pole.count:pole.count+stem.count
      pt.fromBufferAttribute(offsets,offset+j)
      assert.ok(pt.distanceTo(new T.Vector3(...roadBulb(base)))<.00015,'halo offset from lamp')
    }
  }
  const camera=new T.PerspectiveCamera(63,1.5,.1,360)
  const frustum=new T.Frustum()
  const matrix=new T.Matrix4()
  for(const [mesh,table] of [[chair,seats.filter(s=>!isEastSeat(s))],[pole,avenueLamps.filter(s=>!isEastPole(s))],[park,woodLamps],
    [block,paired],[stem,posts]] as const){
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
          assert.ok(Math.abs(a[13]-(mesh===chair||mesh===block?benchRise(x,z):0))<.00001)
          assert.ok(Math.abs(a[8]-Math.sin(yaw))<.00001)
          present=true
        }
      }
      assert.ok(present,mesh.name+' missing during motion at '+[x,z])
      matchLights()
    }
  }
  camera.position.set(12,16,97)
  camera.lookAt(38,1,151)
  camera.updateMatrixWorld()
  frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
  furniture.tick(camera,frustum,'medium',false)
  assert.equal(park.count,5)
  matchLights()
  console.log('Park lamp triangles',park.geometry.index!.count/3,'vertices',finishPark.count)
  // Ordinary lamps are more than 260 m away. Use the elevated, high
  // quality tier to make both instance ranges share the same halo array.
  camera.position.set(158,215,-408)
  camera.lookAt(158,0,-404)
  camera.updateMatrixWorld()
  frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
  furniture.tick(camera,frustum,'high',false)
  assert.ok(pole.count&&stem.count,'missing view combining the two lamp designs')
  matchLights()
  console.log('East furniture triangles',block.geometry.index!.count/3,stem.geometry.index!.count/3)
  camera.position.y=650
  furniture.tick(camera,frustum,'high',false)
  assert.deepEqual(furniture.count,{seats:0,lamps:0})
  console.log('Fast path retains all nearby fixtures in view and culls them at campus height.')
}
