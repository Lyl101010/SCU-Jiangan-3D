import {strict as assert} from 'node:assert'
import {Mesh,MeshBasicMaterial,Raycaster,Vector3} from 'three'
import type {Campus} from '../src/core/types'
import {nearSegment,Triangles} from '../src/core/geometry'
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
  let probes=0
  for(const car of cars){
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
  console.log('Island drive',cars.length,'cars,',probes,'wheel contact rays')
}
