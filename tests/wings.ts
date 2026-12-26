import assert from 'node:assert/strict'
import * as T from 'three'
import type {Campus,Point,Ring} from '../src/core/types'
import {inside} from '../src/core/geometry'
import {wingAnchor} from '../src/ui/anchors'
import {views} from '../src/core/views'
import {OrbitWalls} from '../src/navigation/orbitWalls'
import {frame} from '../src/model/api'
import {Batch,release} from '../src/model/batch'
import {quaySections} from '../src/model/quay'
import {wingFrame} from '../src/model/wingFrame'
import {serviceRun} from '../src/model/wingService'
import {checkLakeEntrance} from './wingLanding'
import {checkTerrace} from './wingPaving'
import {checkGallery,checkLongWalk} from './wingGallery'
import {checkPorch} from './wingEntry'
import {checkArrival} from './wingArrival'
import {checkLink} from './wingBridge'
import {checkRoofEquipment,checkWingRoof} from './wingRoof'
import {teachingWing} from '../src/model/wings'
import type {Ground} from '../src/navigation/ground'
import type {Materials} from '../src/world/materials'
import study from '../data/wing-courts.json'

const face=(a:Point,b:Point)=>{
  const axis=frame(a,Math.atan2(a[1]-b[1],b[0]-a[0]))
  return {...axis,w:axis.local(b)[0]}
}

function checkService(ring:Ring,ground:Ground,walls:OrbitWalls){
  const {loop}=serviceRun(ring)
  // Continuity on both sides of each bend, including the two end returns.
  let tested=0
  for(let i=1;i<loop.length;i++){
    const {p,q,w}=face(loop[i-1],loop[i])
    for(let j=0;j<40;j++){
      const x=w*(j+.5)/40
      assert.equal(ground.at(...q(x,-.59)),null,'walk behind service fence')
      assert.equal(ground.at(...q(x,.21)),null,'walk into thin mesh')
      assert.ok(!walls.clear(p(x,1.73,-.39)),'orbit through cabinets')
      if(i===1||i===loop.length-1)continue
      for(const d of [.44,.7,1.21]){
        assert.ok((ground.at(...q(x,d))??0)>=.069,'blocked or unpaved public path')
        tested++
      }
    }
  }
  assert.equal(tested,720)
}

function checkBay(root:T.Group,ring:Ring,ground:Ground,isB:boolean){
  const ray=new T.Raycaster()
  ray.far=.84
  for(const i of [2,3]){
    const {p,q,w}=face(ring[i],ring[i+1])
    // At the 1.4 m return on B a longer ray starts behind the neighbouring arc.
    const reach=i===3&&isB?.265:.8
    const axis=new T.Vector3(...p(0,0,0)).sub(new T.Vector3(...p(0,0,1)))
    ray.ray.direction.copy(axis)
    for(const x of [w*.283,w*.681]){
      assert.equal(ground.at(...q(x,-.1)),null)
      for(let j=0;j<5;j++){
        // Sample the second storey just below the support girder.
        const y=isB&&i===2&&j===1?5.19:4.2*j+1.84
        ray.ray.origin.fromArray(p(x,y,reach))
        const hit=ray.intersectObjects(root.children,false)[0]
        assert.ok(hit,'gap in glass at '+[i,j,x])
        assert.match(hit.object.name,/^(lit|glass|darkGlass|atriumGlass)/,'wrong court material '+[i,j,x])
      }
    }
  }
  if(!isB)return
  const {q,p,w}=face(ring[2],ring[3])
  ray.ray.direction.set(0,-1,0)
  for(const [offset,height] of [[7.02,.07],[6.625,.15],[6.351,.301],[3,.301],[.7,.419],[.42,.54]]){
    const x=w/2
    assert.equal(ground.at(...q(x,offset)),height,'B entry walking level at '+offset)
    if(offset>6.9)continue
    ray.ray.origin.fromArray(p(x,.8,offset))
    const hit=ray.intersectObjects(root.children,false)[0]
    assert.ok(hit&&Math.abs(hit.point.y-height)<.001,'B entry geometry differs from steps')
  }
}

function checkPaving(data:Campus,ground:Ground){
  const area=data.areas.find(s=>s.id==='wing-plaza')!
  assert.equal(data.areas.filter(s=>s.id==='wing-plaza').length,1)
  const {q}=wingFrame
  const rim=data.areas.find(s=>s.id==='r9454822')!.plan[0]
  const quay=quaySections(rim).at(-1)!
  const [a,b]=[0,1].map(t=>wingFrame.local(quay.q(t,0))[0])
  let visits=0
  for(let u=172;u<=231;u+=.5){
    const t=(u-a)/(b-a)
    const [,edge]=wingFrame.local(quay.q(t,0))
    assert.equal(ground.at(...quay.q(t,-.49)),null,'guard at lake')
    assert.notEqual(ground.at(...quay.q(t,-.86)),null,'path at lake')
    for(let v=1;v<edge-.86;v+=.33){
      const x=q(u,v)
      const y=ground.at(...x)
      assert.ok(y!==null&&y>=.069,'break in paving at '+[u,v,y])
      visits++
    }
  }
  for(const u of [181,185,189]){
    let last=.07
    for(let i=0;i<=350;i++){
      const x=q(u,-31+i*.1)
      const y=ground.at(...x)
      assert.ok(y!==null&&y>=.069&&Math.abs(y-last)<.18,'blocked court at '+x)
      last=y
    }
  }
  assert.ok(inside(q(186,4),area.plan))
  console.log('Lake paving',visits,'locations plus 3 paths from B')
}

export function checkWings(data:Campus,ground:Ground){
  checkPaving(data,ground)
  checkLongWalk(ground)
  const walls=new OrbitWalls(data)
  const wings=data.buildings.filter(b=>b.kind==='wing')
  assert.equal(wings.length,3)
  const mat=new T.MeshBasicMaterial({side:T.DoubleSide})
  for(const b of wings){
    const spec=study.wings[b.id as keyof typeof study.wings]
    assert.ok(spec)
    const r=b.plan[0],{local}=face(r[r.length-1],r[0])
    assert.equal(r.length,spec.vertices+4-spec.endEdge)
    const corner=local(r[3])
    assert.ok(Math.hypot(corner[0]-spec.corner[0],corner[1]-spec.corner[1])<.03)
    assert.ok(Math.abs(local(r[2])[0]-spec.startX)<.03)
    assert.ok(Math.abs(local(r[4])[1]-spec.corner[1])<.03)
    const dot=wingAnchor(b)
    const view=views['wing'+spec.name]
    for(const camera of [view,views.wingCourts,views.wingSkylight]){
      const [x,y,z]=camera.eye
      if(y<=dot[1])continue
      // Looking from above, the ray through the red dot must hit its own roof.
      const t=(b.height-y)/(dot[1]-y)
      assert.ok(inside([x+t*(dot[0]-x),z+t*(dot[2]-z)],b.plan))
    }
    const triangles=[]
    for(const detail of [false,true]){
      const model=new Batch({use:()=>mat,floor:()=>mat} as unknown as Materials)
      model.sign=()=>{}
      teachingWing(model,b,detail)
      const root=model.build(b.id)
      root.updateMatrixWorld(true)
      checkBay(root,r,ground,spec.name==='B')
      const k=spec.name as 'D'|'C'|'B'
      checkWingRoof(root,k,detail)
      checkLink(root,k,r,walls,ground)
      checkArrival(root,b,walls,ground)
      checkGallery(root,k,r,ground,walls)
      checkRoofEquipment(root,r,k,walls)
      if(spec.name==='B'){
        checkPorch(root,r,ground)
        checkLakeEntrance(root,r,ground)
        checkTerrace(root,ground,walls)
        const vent=root.children.find(m=>m.name==='courtVent') as T.Mesh|undefined
        if(detail)assert.equal(vent!.geometry.attributes.position.count/4,24+14*4)
        else assert.equal(vent,undefined)
      }
      triangles.push(root.children.reduce((n,o)=>{
        const g=(o as T.Mesh).geometry
        assert.ok(g.attributes.position.array.every(Number.isFinite))
        if(o instanceof T.InstancedMesh)assert.ok(o.instanceMatrix.array.every(Number.isFinite))
        return n+(g.index!.count/3)*(o instanceof T.InstancedMesh?o.count:1)
      },0))
      release(root)
    }
    console.log('Qiming',spec.name,triangles.join('/'),'triangles, glazed corner and ground')
  }
  checkService(wings.find(b=>b.id==='w604436543')!.plan[0],ground,walls)
  for(const key of ['wingAutumn','wingPorch','wingPortal','wingLinkB','wingLinkC','wingLinkD','wingB','wingEntry','wingGlass','wingGallery','wingLouvres','wingLakeDoor','wingRamp','wingPlaza','wingStairs','wingTurn','wingFoyer','wingAccess','wingThreshold','wingMast','wingRoofC','wingRoofB','wingStreet','wingC','wingD']){
    const [x,y,z]=views[key].eye
    assert.ok(walls.clear([x,y,z]),key+' starts inside building')
    if(y<3)assert.notEqual(ground.at(x,z),null,key+' camera intersects a wall or tree')
  }
  mat.dispose()
}
