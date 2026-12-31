import {readFileSync} from 'node:fs'
import {landing,replay} from './routeSteps'
import {OrbitWalls} from '../src/navigation/orbitWalls'
import type {Ground} from '../src/navigation/ground'
import {Network,plan,separation} from '../src/navigation/router'
import {furnitureObstacles} from '../src/model/streetFurniture'
import {DoubleSide} from 'three'
import {Batch} from '../src/model/batch'
import type {Materials} from '../src/world/materials'
import type {Car} from '../src/model/islandParking'
import {parkedCar} from '../src/model/campusCar'
import {strict as assert} from 'node:assert'
import {Mesh,MeshBasicMaterial,Raycaster,Vector3} from 'three'
import type {Campus,Point} from '../src/core/types'
import {nearSegment,Triangles,touches} from '../src/core/geometry'
import {gradeShoulder,islandProfile,islandShoulder,roadGrade} from '../src/model/plazaIsland'
import {islandCars} from '../src/model/islandParking'

export function checkDriveSupport(data:Campus){
  const profile=islandProfile(data)!
  const {x,z,radius}=profile
  const shoulder=islandShoulder(data,profile)!
  const drive=data.areas.find(a=>a.layer==='road'&&a.plan.includes(shoulder[0]))!
  const road=new Triangles()
  gradeShoulder(road,drive.plan,profile,shoulder,roadGrade.drive,0xffffff)
  const surface=new Mesh(road.bake(),new MeshBasicMaterial())
  const cast=new Raycaster(new Vector3(),new Vector3(0,-1,0),0,2)
  const cars=islandCars(data)
  assert.equal(cars.length,4)
  let probes=0,rays=0,near=0,far=0
  for(const car of cars){
    for(const detail of [true,false]){
      const shape=checkShell(car,detail)
      rays+=shape.rays
      if(detail)near+=shape.triangles
      else far+=shape.triangles
    }
    const ring=car.footprint[0]
    for(let i=0;i<ring.length;i++){
      const a=ring[i],b=ring[(i+1)%ring.length]
      assert.ok(!nearSegment(x,z,a,b,radius+1.43+.63),'bumper too close to the kerb')
      assert.ok(Math.hypot(a[0]-x,a[1]-z)<radius+9.21-1.7,'car in middle course')
    }
    assert.equal(car.wheels.length,4)
    for(const wheel of car.wheels){
      // Check the centre and both edges of the contact patch. A wheel
      // must never stand on the sloping return or inner stone ledge.
      for(const u of [-.096,0,.096])for(const v of [-.052,0,.052]){
        const [x,h,z]=wheel.point(u,0,v)
        cast.ray.origin.set(x,1,z)
        const [hit]=cast.intersectObject(surface)
        assert.ok(hit&&Math.abs(h-hit.point.y)<1e-5,'tyre not on the drive at '+[x,z])
        probes++
      }
      const [u,y,v]=car.body(wheel.side*car.track,car.tyre,wheel.v)
      assert.ok(Math.hypot(...wheel.point(0,car.tyre,0).map((p,i)=>p-[u,y,v][i]))<.005)
    }
  }
  surface.geometry.dispose()
  surface.material.dispose()
  assert.ok(near<12500&&far<5300)
  console.log('Island drive',cars.length,'cars,',probes,'wheel supports,',rays,'body rays,',near,far,'triangles')
}

// Inspect the same indexed buffers as the renderer, including the low
// model used while walking on a software renderer. Ray tests go through
// the bonnet, roof, window pillars, boot and both sides below the windows.
function checkShell(car:Car,detail:boolean){
  const material=new MeshBasicMaterial({side:DoubleSide})
  const batch=new Batch({use:()=>material} as unknown as Materials)
  parkedCar(batch,car,detail)
  const group=batch.build('island-cars')
  assert.equal(group.children.length,1)
  const mesh=group.children[0] as Mesh
  const g=mesh.geometry,index=g.index!,{position,normal}=g.attributes
  const a=new Vector3(),b=new Vector3(),c=new Vector3()
  let low=Infinity,high=-Infinity,bad=0,minArea=Infinity
  for(let i=0;i<position.count;i++){
    a.fromBufferAttribute(position,i)
    b.fromBufferAttribute(normal,i)
    assert.ok(Number.isFinite(a.lengthSq()+b.lengthSq()))
    if(b.lengthSq()<.99)bad++
    const [u,v]=car.local([a.x,a.z])
    assert.ok(Math.abs(u)<car.w+.19&&Math.abs(v)<car.l+.041)
    low=Math.min(low,a.y);high=Math.max(high,a.y)
  }
  for(let i=0;i<index.count;i+=3){
    a.fromBufferAttribute(position,index.getX(i))
    b.fromBufferAttribute(position,index.getX(i+1)).sub(a)
    c.fromBufferAttribute(position,index.getX(i+2)).sub(a)
    minArea=Math.min(minArea,b.cross(c).length()*.5)
  }
  const down=new Raycaster(new Vector3(),new Vector3(0,-1,0),0,2.99)
  let gaps=0,rays=0
  for(let j=-80;j<=80;j++){
    const v=car.l*j/81
    for(const u of [-.69,-.47,.013,.533,.69]){
      const [x,z]=car.q(u,v)
      down.ray.origin.set(x,3,z)
      const [hit]=down.intersectObject(mesh)
      if(!hit||hit.point.y<.5)gaps++
      rays++
    }
    for(const side of [-1,1]){
      // The bonnet drops below the upper body line at the nose.
      const y=v>.84*car.l?.575:.714
      const ray=new Raycaster(new Vector3(...car.body(side*2,y,v)),new Vector3(...car.body(0,y,v)),0,1.4)
      ray.ray.direction.sub(ray.ray.origin).normalize()
      if(!ray.intersectObject(mesh).length)gaps++
      rays++
    }
  }
  assert.equal(bad,0,'invalid vertex normals')
  assert.ok(minArea>1e-8,'collapsed face')
  assert.ok(Math.abs(low-roadGrade.drive)<1e-5&&high>car.height&&high<car.top)
  for(const wheel of car.wheels){
    const point=wheel.point(0,0,0)
    let nearest=Infinity
    for(let i=0;i<position.count;i++){
      a.fromBufferAttribute(position,i)
      if(Math.abs(a.y-point[1])<1e-5)
        nearest=Math.min(nearest,Math.hypot(a.x-point[0],a.z-point[2]))
    }
    assert.ok(nearest<.1,'missing tyre contact')
  }
  assert.equal(gaps,0,'visible gap in body')
  g.dispose()
  material.dispose()
  return {triangles:index.count/3,rays}
}

// Test on-foot motion, orbit motion, path finding and the turn-by-turn
// replay against the same four temporary obstacles. Do not allow orbit
// clearance to turn the gaps between neighbouring cars into a solid wall.
export async function checkIslandRoutes(data:Campus,ground:Ground){
  const cars=islandCars(data),walls=new OrbitWalls(data)
  const graph=new Network(JSON.parse(readFileSync('public/data/walk.json','utf8')))
  const fixtures=[...furnitureObstacles()]
  let metres=0,steps=0,paths=0
  for(const {centre:[x,z],q,l,w,top,footprint} of cars){
    assert.equal(ground.at(x,z),null)
    assert.ok(!walls.clear([x,1.65,z])&&walls.clear([x,top+.53,z]))
    for(const shape of fixtures){
      for(const pt of shape[0])assert.ok(!touches(pt,footprint,.7),'too close to street furniture')
      for(const pt of footprint[0])assert.ok(!touches(pt,shape,.7),'too close to seat or lamp')
    }
    for(const sign of [-1,1])for(const side of [true,false]){
      const d=(side?w:l)+2
      const a=sign*d
      const start=landing(ground,side?q(a,0):q(0,a)),end=landing(ground,side?q(-a,0):q(0,-a))
      const [ax,az]=start.point,[bx,bz]=end.point
      const stop=ground.move(start.point,bx-ax,bz-az)
      assert.ok(Math.abs(separation(stop,start.point)-(2-.315))<.002,'walked into parked car')
      const part=walls.limit(new Vector3(ax,1.5,az),new Vector3(bx,1.5,bz))
      assert.ok(Math.abs(part*2*d-(2-.52))<.002,'orbit crossed parked car')
      const detour=await plan(graph,ground,start,end)
      assert.ok(detour&&detour.length>2*d+.3&&detour.length<16)
      paths++
      metres+=detour.length
      steps+=replay(ground,detour,start,end,.135)
    }
  }
  const {x,z}=islandProfile(data)!
  for(const i of [0,2]){
    const a=cars[i].centre,b=cars[i+1].centre
    const u=(a[0]+b[0])/2,v=(a[1]+b[1])/2
    const d=Math.hypot(u-x,v-z)
    const at=(k:number):Point=>[u+(u-x)*k/d,v+(v-z)*k/d]
    const [ax,az]=at(-2.65),[bx,bz]=at(2.65)
    assert.ok(separation(ground.move([ax,az],bx-ax,bz-az),[bx,bz])<.001)
    assert.equal(walls.limit(new Vector3(ax,1.46,az),new Vector3(bx,1.46,bz)),1)
  }
  console.log('Island detours',paths,metres.toFixed(1),'m,',steps,'steps and both passages open')
}
