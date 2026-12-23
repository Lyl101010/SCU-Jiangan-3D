import assert from 'node:assert/strict'
import * as T from 'three'
import type {Campus,Point,Ring} from '../src/core/types'
import {inside} from '../src/core/geometry'
import {wingAnchor} from '../src/ui/anchors'
import {views} from '../src/core/views'
import {OrbitWalls} from '../src/navigation/orbitWalls'
import {frame} from '../src/model/api'
import {Batch,release} from '../src/model/batch'
import {teachingWing} from '../src/model/wings'
import type {Ground} from '../src/navigation/ground'
import type {Materials} from '../src/world/materials'
import study from '../data/wing-courts.json'

const face=(a:Point,b:Point)=>{
  const axis=frame(a,Math.atan2(a[1]-b[1],b[0]-a[0]))
  return {...axis,w:axis.local(b)[0]}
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
        ray.ray.origin.fromArray(p(x,4.2*j+1.84,reach))
        const hit=ray.intersectObjects(root.children,false)[0]
        assert.ok(hit,'gap in glass at '+[i,j,x])
        assert.match(hit.object.name,/^(lit|glass|darkGlass)/,'wrong court material '+[i,j,x])
      }
    }
  }
  if(!isB)return
  const {q,p,w}=face(ring[2],ring[3])
  ray.ray.direction.set(0,-1,0)
  for(const [offset,height] of [[5.42,.07],[5.1,.15],[4.75,.214],[2,.214],[.6,.214]]){
    const x=w/2
    assert.equal(ground.at(...q(x,offset)),height,'B entry walking level at '+offset)
    if(offset>5.312)continue
    ray.ray.origin.fromArray(p(x,.8,offset))
    const hit=ray.intersectObjects(root.children,false)[0]
    assert.ok(hit&&Math.abs(hit.point.y-height)<.001,'B entry geometry differs from steps')
  }
}

export function checkWings(data:Campus,ground:Ground){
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
  const walls=new OrbitWalls(data)
  for(const key of ['wingB','wingEntry','wingGlass','wingGallery','wingLouvres','wingC','wingD']){
    const [x,y,z]=views[key].eye
    assert.ok(walls.clear([x,y,z]),key+' starts inside building')
    if(y<3)assert.notEqual(ground.at(x,z),null,key+' camera intersects a wall or tree')
  }
  mat.dispose()
}
