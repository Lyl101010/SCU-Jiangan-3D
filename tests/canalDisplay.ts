import assert from 'node:assert/strict'
import * as T from 'three'
import {frameView} from '../src/core/views'
import {woodHead,woodLamps} from '../src/model/streetFurniture'
import {span,depth,peak,fall,overhang} from '../data/canal-display.json'
import {displayRow,canalDisplay,displayPictures} from '../src/model/canalDisplay'
import {Batch,release} from '../src/model/batch'
import {OrbitWalls} from '../src/navigation/orbitWalls'
import type {Campus} from '../src/core/types'
import type {Ground} from '../src/navigation/ground'
import type {Plant} from '../src/world/planting'
import type {Materials} from '../src/world/materials'

export function checkPanel(layout:Campus,ground:Ground,trees:Plant[]){
  const {p,q,local}=displayRow, walls=new OrbitWalls(layout)
  const reach=span/3
  for(const name of ['canalDisplay','canalShade','canalNorth','canalBend','canalVerge'])for(const ratio of [1.57,.46]){
    const {eye:[x,y,z],aim}=frameView(name,ratio)!
    const height=ground.at(x,z)
    assert(height!==null&&Math.abs(y-height-1.64)<.03&&walls.clear([x,y,z]),name+' view')
    const d=2.3/Math.hypot(aim[0]-x,aim[2]-z)
    const [u,v]=ground.move([x,z],(aim[0]-x)*d,(aim[2]-z)*d)
    assert(Math.hypot(x-u,z-v)>2.299,name+' approach')
  }
  // Both ends of the display and the light facing it should be in frame
  // at both starts. Check the narrowest phone and the tablet breakpoint.
  for(const name of ['canalBend','canalVerge'])for(const ratio of [.4,.46,.75,1.099,1.1,1.4,1.57,1.8]){
    const {eye,aim,fov}=frameView(name,ratio)!
    const camera=new T.PerspectiveCamera(fov,ratio,.1,400)
    camera.position.set(...eye)
    camera.lookAt(...aim)
    camera.updateMatrixWorld()
    const [x,z]=woodLamps[name==='canalBend'?2:1]
    const marks=[new T.Vector3(x,woodHead,z)]
    for(const s of [-1,1])for(const u of [-overhang,span+overhang]){
      marks.push(new T.Vector3(...p(u,peak-fall,s*depth*.5)))
    }
    for(const mark of marks){
      mark.project(camera)
      assert(Math.abs(mark.x)<.94&&Math.abs(mark.y)<.84&&Math.abs(mark.z)<1,name+' framing '+ratio)
    }
  }
  const next=(x:number,z:number,u:number,v:number)=>{
    const a=q(x,z),b=q(u,v)
    return local(ground.move(a,b[0]-a[0],b[1]-a[1]))
  }
  // No walking route through the cases. Both long faces and both
  // edges stay open even underneath the eaves.
  for(const s of [-1,1]){
    for(let i=0;i<=60;i++){
      const x=span*i/60
      assert.equal(ground.at(...q(x,0)),null)
      assert.notEqual(ground.at(...q(x,s*.81)),null)
      assert(!walls.clear(p(x,1.7,0)))
      assert(walls.clear(p(x,1.7,s*.81)))
      assert(!walls.clear(p(x,peak-.12,s*.6)))
      assert(walls.clear(p(x,peak+.74,s*.6)))
      assert(s*next(x,s*1.2,x,-s*.8)[1]>.18)
    }
    for(const z of [-.81,.81]){
      const a=s<0?-1:span+1,b=span-a
      const [u,v]=next(a,z,b,z)
      assert(Math.hypot(u-b,v-z)<.0001,'Obstruction beside case')
      const [x,y]=next(a,-1.6,a,1.6)
      assert(Math.hypot(x-a,y-1.6)<.0001,'Obstruction at end')
    }
  }
  for(const [x,z] of trees){
    const [u,v]=local([x,z])
    const gap=Math.hypot(Math.max(-.21-u,u-span-.21,0),Math.max(Math.abs(v)-depth*.5,0))
    assert(gap>1.5,'Stem beneath roof')
  }
  const ray=new T.Raycaster()
  for(const detail of [false,true]){
    const material=new T.MeshBasicMaterial({side:T.DoubleSide})
    const print=new T.MeshBasicMaterial({map:new T.Texture()})
    print.userData.local=true
    let calls=0,freed=0
    print.addEventListener('dispose',()=>freed++)
    print.map!.addEventListener('dispose',()=>freed++)
    const use=(key:string)=>{
      if(key!=='canalPrint')return material
      calls++
      return print
    }
    const m=new Batch({use} as unknown as Materials)
    canalDisplay({m,detail})
    const group=m.build('park-display')
    assert.equal(calls,0)
    const graphics=new Batch({use} as unknown as Materials)
    displayPictures(graphics)
    const pictures=graphics.build('park-pictures')
    group.add(pictures)
    group.updateMatrixWorld()
    assert.equal(calls,1)
    let triangles=0,shots=0
    group.traverse(mesh=>{
      if(mesh instanceof T.Mesh)triangles+=mesh.geometry.index.count/3*(mesh instanceof T.InstancedMesh?mesh.count:1)
    })
    for(let i=0;i<42;i++){
      const u=(i+.45)*span/42
      for(const s of [-1,1]){
        const v=depth*.345*s
        ray.ray.origin.set(...p(u,6,v))
        ray.ray.direction.set(0,-1,0)
        const hit=ray.intersectObject(group)[0]
        const roof=peak-(s<0?.075:1)*fall*.69
        assert(hit&&Math.abs(hit.point.y-roof)<.075,'Missing folded roof')
        shots++
      }
    }
    for(let i=0;i<3;i++)for(const s of [-1,1])for(const t of [1.15,2.25,3.35]){
      const u=reach*i+t
      assert(walls.clear(p(u,2.60,0)))
      for(const y of [.81,1.21,1.75,2.60]){
        ray.ray.origin.set(...p(u,y,s))
        ray.ray.direction.set(...p(u,y,0)).sub(ray.ray.origin).normalize()
        ray.far=1.1
        const hit=ray.intersectObject(group)[0]
        if(y>2)assert(!hit,'Gap above the panel has closed')
        else{
          assert(hit&&hit.distance>.78&&hit.distance<.95,'Missing panel face')
          if(y<1.6){
            assert.equal((hit.object as T.Mesh).material,print,'Printed face hidden or reversed')
            assert.equal(Math.floor(hit.uv!.x*3),i,'Wrong illustration')
          }
        }
        shots++
      }
    }
    ray.far=Infinity
    assert(triangles<(detail?2800:720))
    console.log('Covered panels',detail?'near':'far',triangles,'triangles,',shots,'rays')
    material.dispose()
    release(group)
    assert.equal(freed,2)
  }
}
