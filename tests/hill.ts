import assert from 'node:assert/strict'
import * as T from 'three'
import {Batch,release} from '../src/model/batch'
import {catalog} from '../src/navigation/places'
import {hillBeds} from '../src/model/hillBeds'
import type {Materials} from '../src/world/materials'
import type {Campus,Point} from '../src/core/types'
import {views} from '../src/core/views'
import {inside} from '../src/core/polygon'
import {frame,type Model} from '../src/model/api'
import {hillGarden,hillBulb,hillPalms} from '../src/model/hillGarden'
import {hillFrame,hillGround,hillYaw,hillSlope,hillSpec as spec,lawnEdge,hillWalk,startU,endU} from '../src/model/hillPlan'
import {hillLawn,hillPavers} from '../src/model/hillSurface'
import {whiteWalks,whiteFrame} from '../src/model/whitePlan'
import {lamps} from '../src/model/streetFurniture'
import {plantRoots,type Plant} from '../src/world/planting'
import type {Ground} from '../src/navigation/ground'
import {MovingLandmarks} from '../src/world/movingLandmarks'
import {SampleCoverage} from '../src/world/sampleCoverage'

const {q,local}=hillFrame
const dist=([x,z]:number[],[u,v]:number[])=>Math.hypot(x-u,z-v)

export function checkHill(data:Campus,ground:Ground,trees:Plant[]){
  const road=data.ways.find(w=>w.id===spec.road)!
  const [north,end]=road.path.slice(-2)
  assert.deepEqual(end,spec.origin)
  assert.ok(dist(north,q(Math.hypot(...spec.edge),0))<.001)
  const lawn=hillLawn()
  const {floor,beds}=hillPavers()
  const routes=data.areas.filter(a=>a.layer==='path'||a.layer==='road').filter(a=>
    a.plan[0].some(([x,z])=>x< -580&&x> -656&&z< -58&&z> -140))
  const verdure=plantRoots(data)
  let delta=0,samples=0,walkable=0
  // Test every grass triangle. Points under the surrounding ground are
  // expected at the rim. Palms and stones will obstruct some walking rays.
  for(let i=0;i<lawn.indices.length;i+=3){
    const [a,b,c]=lawn.indices.slice(i,i+3).map(j=>3*j)
    const mean=(j:number)=>(lawn.positions[a+j]+lawn.positions[b+j]+lawn.positions[c+j])/3
    const x=mean(0),y=mean(1),z=mean(2)
    const h=hillGround(x,z)
    delta=Math.max(delta,Math.abs(Math.max(0,y)-h))
    assert.ok(!routes.some(area=>inside([x,z],area.plan)))
    assert.ok(Math.abs(h-verdure(x,z))<.001)
    const rise=ground.at(x,z)
    if(rise!==null){
      assert.ok(Math.abs(rise-h)<.002)
      walkable++
    }
    samples++
  }
  assert.ok(delta<.012&&samples>5000&&walkable>samples*.76)
  for(const [set,count] of [[floor,160],[beds,4]] as const){
    assert.ok(set.indices.length>=count*3)
    assert.ok(set.positions.every(Number.isFinite))
    for(let i=0;i<set.positions.length;i+=3){
      const [x,y,z]=set.positions.slice(i,i+3)
      if(y>=hillWalk-.005)assert.ok(Math.abs(hillGround(x,z)-hillWalk)<.003)
    }
  }
  // Close the seam to the paving. The top of the old woodland polygon is
  // 14 mm above the datum. Check the moving grass mesh itself over this band.
  const mesh=new T.Mesh(lawn.bake(),new T.MeshBasicMaterial({side:T.DoubleSide}))
  const ray=new T.Raycaster(new T.Vector3(),new T.Vector3(0,-1,0))
  let verge=0
  for(let u=9;u<=28;u+=.25)for(const depth of [.02,.25,.6,.98,1.3]){
    const [x,z]=q(u,lawnEdge(u)-depth)
    ray.ray.origin.set(x,1,z)
    const [hit]=ray.intersectObject(mesh)
    assert(hit&&hit.point.y>.015,'Bare band by the footpath')
    assert(Math.abs(hillGround(x,z)-hit.point.y)<.009)
    verge++
  }
  mesh.material.dispose()
  mesh.geometry.dispose()
  console.log('Bugaoshan covered verge',verge)
  for(const [u,v] of spec.wells){
    const root=q(u,v)
    const match=trees.filter(t=>dist(t,root)<.01)
    assert.equal(match.length,1)
    assert.equal(ground.at(...root),null)
    assert.ok(Math.abs(verdure(...root)-hillWalk)<.003)
  }
  for(const [u,v] of spec.lamps){
    const root=q(u,v)
    assert.equal(lamps.filter(t=>dist(t,root)<.01).length,1)
    assert.equal(ground.at(...root),null)
  }
  for(const v of [-7.88,-8.09,-8.515,-8.79]){
    const a=q(5,v),b=q(30,v)
    for(const [start,end] of [[a,b],[b,a]]){
      const p=ground.move(start,end[0]-start[0],end[1]-start[1])
      assert.ok(dist(p,end)<.001,'Hill entrance blocked at '+local(p))
    }
  }
  const last=whiteWalks[0].at(-1)!
  for(const ratio of [.42,.5,.58,.64]){
    const bridge=whiteFrame.q(last[0],last[1]+ratio*(last[2]-last[1]))
    assert.ok(Math.abs(local(bridge)[0]-startU)<.1)
    const middle=q(endU-.4,-7.94)
    for(const [from,to] of [[bridge,middle],[middle,bridge]]){
      const through=ground.move(from,to[0]-from[0],to[1]-from[1])
      assert.ok(dist(through,to)<.001,'Bridge exit blocked at '+local(through))
    }
  }
  checkStone(ground)
  checkCrown(data,ground)
  for(const name of ['hillWalk','hillCarving','hillPhoto','hillStone','hillNorth','hillSouth','hillEast']){
    const [x,y,z]=views[name].eye
    assert.ok(Math.abs(y-ground.at(x,z)!-1.64)<.001)
  }
  console.log('Bugaoshan slope',samples,'triangles, walkable',walkable,'max height error',delta.toFixed(4))
}

function checkStone(ground:Ground){
  const [u,v,r,expectedHeight]=spec.stem
  const f=frame(q(u,v),hillYaw+r)
  const [x,,z]=views.hillWalk.eye
  const a:Point=[x,z],b=f.q(0,0)
  const forward=ground.move(a,(b[0]-x)*1.26,(b[1]-z)*1.26)
  const [offset,front]=f.local(forward)
  assert.ok(Math.abs(offset)<.092&&front>.315&&front<.45)
  assert.ok(ground.at(...forward)!>.59)
  const back=ground.move(forward,x-forward[0],z-forward[1])
  assert.ok(dist(back,a)<.001)
  for(const [s,t] of [spec.stem,spec.slab,spec.pole,spec.low])assert.equal(ground.at(...q(s,t)),null)
  for(const detail of [false,true]){
    const letters=new Set<number>()
    let peak=0,stone=0,lights=0
    const cutoff=hillSlope(u,v)
    const m:Pick<Model,'box'|'beam'|'cylinder'|'quad'>={
      box(){},beam(){},
      cylinder(p,_r,_d,_c,k){
        if(k==='lit'){assert.deepEqual(p,hillBulb);lights++}
      },
      quad(a,b,c,d,t,k){
        if(k!=='plaster')return
        for(const [x,h,z] of [a,b,c,d]){
          const [i,j]=f.local([x,z])
          if(i< -1.5){stone=Math.max(stone,h);continue}
          peak=Math.max(peak,h)
          if(t!==0xd51e19)continue
          assert(Math.abs(i)<.354&&j>.007&&j<.028)
          const y=h-cutoff
          const index=[[.74,1.29],[1.49,2.51],[2.77,3.45]].findIndex(([lo,hi])=>y>lo&&y<hi)
          assert(index>=0)
          letters.add(index)
        }
      }
    }
    hillGarden(m as Model,detail)
    assert.equal(lights,1)
    assert.equal(letters.size,3)
    assert(Math.abs(peak-cutoff-expectedHeight)<.02)
    assert(stone>1.49&&stone<1.68)
  }
}

function checkMovingFronds(root:T.Group,detail:boolean){
  const leaves=root.children.filter((o):o is T.Mesh=>o instanceof T.Mesh&&/^(扇状叶 |羽状叶)/.test(o.name))
  assert.equal(leaves.length,detail?4:2)
  for(const o of leaves){
    assert.equal(!!o.userData.motionFronds,!detail)
    assert(!o.userData.fixedSurface,'Wind must be free to move the resting leaves')
  }
  if(detail)return
  const originals=leaves.map(m=>m.geometry.index!.array.slice())
  const full=originals.reduce((n,a)=>n+a.length/3,0)
  const lens=views.home,w=529,h=330
  const camera=new T.PerspectiveCamera(lens.fov,w/h,2.574,4700)
  camera.position.fromArray(lens.eye)
  camera.lookAt(...lens.aim)
  camera.updateMatrixWorld()
  const matrix=new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
  const clip=new T.Frustum().setFromProjectionMatrix(matrix)
  const coverage=new SampleCoverage().prepare(matrix,w,h,camera.projectionMatrix.elements[5])
  const trim=new MovingLandmarks([root])
  const returned=()=>leaves.forEach((m,i)=>{
    assert(m.visible)
    assert.equal(m.geometry.drawRange.count,Infinity)
    assert.deepEqual(m.geometry.index!.array,originals[i])
  })
  trim.select(clip,coverage)
  const triangles=leaves.reduce((n,m)=>n+(m.visible?m.geometry.drawRange.count/3:0),0)
  assert(triangles>0&&triangles<full/2,'Expected sparse frond coverage from home')
  trim.select(clip)
  returned()
  trim.select(clip,coverage)
  const close=views.hillPhoto
  camera.fov=close.fov!
  camera.position.fromArray(close.eye)
  camera.lookAt(...close.aim)
  camera.updateMatrixWorld()
  camera.updateProjectionMatrix()
  const near=new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
  trim.select(new T.Frustum().setFromProjectionMatrix(near),
    new SampleCoverage().prepare(near,w,h,camera.projectionMatrix.elements[5]))
  returned()
  trim.select(clip,coverage)
  assert(leaves.some(m=>m.geometry.drawRange.count<Infinity))
  trim.restore()
  returned()
  console.log('Home fronds',triangles,'of',full,'restored for shadows and wind')
}

function checkCrown(data:Campus,ground:Ground){
  const place=catalog(data).find(p=>p.id==='w681334505')!
  const [x,y,z]=views.hillWalk.eye,eye=new T.Vector3(x,y,z)
  const [u,v,r]=spec.stem
  const f=frame(q(u,v),hillYaw+r)
  assert.deepEqual(place.walk,[x,z])
  assert(dist(place.look!,f.q(0,0))<.001)
  for(const {root:[x,y,z]} of hillPalms()){
    assert.equal(ground.at(x,z),null)
    assert(Math.abs(y-hillGround(x,z))<.0001)
  }
  const beds=hillBeds()
  for(const [x,y,z,,,dx,dz] of beds){
    assert(Math.abs(y-hillGround(x,z))<.012&&Math.hypot(dx,dz)<.27)
  }
  const mat=new T.MeshBasicMaterial({side:T.DoubleSide})
  for(const detail of [false,true]){
    const batch=new Batch({use:()=>mat} as unknown as Materials)
    hillGarden(batch,detail)
    const group=batch.build('hill')
    group.updateMatrixWorld()
    const rock=group.getObjectByName('plaster') as T.Mesh
    assert(rock)
    let leaves=0,triangles=0
    const matrix=new T.Matrix4(),point=new T.Vector3()
    for(const obj of group.children as T.Mesh[]){
      const g=obj.geometry
      const total=obj instanceof T.InstancedMesh?obj.count:1
      triangles+=g.index!.count/3*total
      if(!['扇状叶','羽状叶','foliage'].some(k=>obj.name.startsWith(k)))continue
      const a=g.getAttribute('position')
      matrix.identity()
      for(let j=0;j<total;j++){
        if(obj instanceof T.InstancedMesh)obj.getMatrixAt(j,matrix)
        for(let k=0;k<a.count;k++){
          const p=point.fromBufferAttribute(a,k).applyMatrix4(matrix)
          const [i,d]=f.local([p.x,p.z])
          assert(p.y>hillGround(p.x,p.z)+.1,'Leaf below ground')
          assert(Math.abs(i)>1.02||d>0.18||d< -1.334||p.y>5.12,'Frond and stone overlap')
        }
        assert.equal(obj instanceof T.InstancedMesh,detail)
        if(!detail)assert.equal(a.count%32,0)
        leaves+=detail?1:a.count/32
      }
    }
    // Four detailed groups at rest, two cut-down meshes in motion.
    assert(triangles<(detail?180000:11000))
    assert.equal(leaves,detail?735:372)
    checkMovingFronds(group,detail)
    const a=rock.geometry.getAttribute('position'),col=rock.geometry.getAttribute('color')
    const index=rock.geometry.index!,ray=new T.Raycaster()
    for(const mid of [1.02,2.03,3.115]){
      let best=Infinity
      const target=new T.Vector3(),b=new T.Vector3()
      for(let i=0;i<index.count;i+=3){
        const n=index.getX(i)
        if(col.getY(n)>.066||col.getX(n)<.47)continue
        b.set(0,0,0)
        for(let j=0;j<3;j++)b.add(point.fromBufferAttribute(a,index.getX(i+j)))
        b.multiplyScalar(1/3)
        const dist=Math.abs(b.y-hillSlope(u,v)-mid)
        if(dist<best){target.copy(b);best=dist}
      }
      assert(best<.16)
      ray.set(eye,point.copy(target).sub(eye).normalize())
      const [hit]=ray.intersectObject(group,true)
      assert(hit?.object===rock&&hit.point.distanceTo(target)<.01,'Blocked inscription')
    }
    console.log('Bugaoshan',detail?'detailed':'far',triangles,'triangles, fronds',leaves,'tufts',beds.length)
    release(group)
  }
  mat.dispose()
}
