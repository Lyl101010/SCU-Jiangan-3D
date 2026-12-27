/** Use the actual batched roof meshes as the measuring instrument. In
 * particular the screen above the roof is not a solid storey. */
import {strict as assert} from 'node:assert'
import * as T from 'three'
import type {Building,Campus,Vec} from '../src/core/types'
import {frame} from '../src/model/api'
import {inside} from '../src/core/polygon'
import {signedArea} from '../src/core/geometry'
import {Batch,release} from '../src/model/batch'
import {residence} from '../src/model/residence'
import {eastResidence} from '../src/model/eastResidences'
import {OrbitWalls} from '../src/navigation/orbitWalls'
import type {Materials} from '../src/world/materials'

const point=(p:Vec)=>new T.Vector3(...p)
function inspect(b:Building,detail:boolean,walls:OrbitWalls){
  const six=b.id==='w956998276',H=b.height
  const neutral=new T.MeshBasicMaterial({side:T.DoubleSide})
  const batch=new Batch({use:()=>neutral} as unknown as Materials)
  const box=batch.box.bind(batch),prism=batch.prism.bind(batch)
  const supports=new Map<number,T.Vector3[]>()
  const lids:T.Vector3[]=[],profile:Vec[]=[]
  let rims=0,rimArea=0,rimTop=0,triangulated=0
  batch.box=(centre,size,col,yaw=0,key)=>{
    const [x,y,z]=centre,[w,h,d]=size
    if(y>H+.4){
      profile.push(centre,size)
      if(d<1&&h>2){
        const row=supports.get(yaw)??[]
        row.push(point(centre))
        supports.set(yaw,row)
      }
      if(key==='roof'){
        lids.push(point(centre))
        const {q}=frame([x,z],yaw)
        for(const u of [-w/2,w/2])for(const v of [-d/2,d/2])
          assert.ok(inside(q(u,v),b.plan),'roof room overhangs the wall')
      }
    }
    box(centre,size,col,yaw,key)
  }
  batch.prism=(plan,base,h,col,key)=>{
    if(base>H-.05&&plan.length===2){
      rims++
      rimTop=base+h
      rimArea=Math.abs(signedArea(plan[0]))-Math.abs(signedArea(plan[1]))
      assert.ok(plan.every(r=>r.length===b.plan[0].length))
      assert.ok(b.plan[0].every(p=>inside(p,plan)),'open parapet corner')
    }
    prism(plan,base,h,col,key)
  }
  batch.sign=()=>{}
  ;(six?residence:eastResidence)(batch,b,detail)
  const root=batch.build(b.id)
  root.updateMatrixWorld()
  assert.equal(lids.length,1)
  assert.equal(rims,1)
  assert.equal(supports.size,2)
  let samples=0,triangles=0,rays=0,gaps=0
  // Check both the merged panel vertices and the corners of the actual
  // instance boxes. Skip steps below the minimum camera height.
  const p=new T.Vector3(),matrix=new T.Matrix4()
  root.traverse(o=>{
    if(!(o instanceof T.Mesh))return
    const g=o.geometry,pos=g.getAttribute('position'),index=g.getIndex()!
    const n=o instanceof T.InstancedMesh?o.count:1
    triangles+=n*index.count/3
    if(!(o instanceof T.InstancedMesh)&&o.name==='plaster'){
      for(let j=0;j<index.count;j+=3){
        const a=index.getX(j),b=index.getX(j+1),c=index.getX(j+2)
        if(![a,b,c].every(k=>Math.abs(pos.getY(k)-rimTop)<.00001))continue
        const area=(pos.getZ(b)-pos.getZ(a))*(pos.getX(c)-pos.getX(a))
          -(pos.getX(b)-pos.getX(a))*(pos.getZ(c)-pos.getZ(a))
        assert.ok(area>0,'inverted or degenerate parapet cap')
        triangulated+=area/2
      }
    }
    for(let i=0;i<n;i++){
      if(o instanceof T.InstancedMesh)o.getMatrixAt(i,matrix)
      else matrix.identity()
      for(let j=0;j<pos.count;j++){
        p.fromBufferAttribute(pos,j).applyMatrix4(matrix).applyMatrix4(o.matrixWorld)
        if(p.y<1.44)continue
        assert.ok(!walls.clear(p.toArray()),b.id+' unguarded '+o.name+' at '+p.toArray())
        samples++
      }
    }
  })
  assert.ok(Math.abs(rimArea-triangulated)<.02,'parapet cap area')
  const cast=(a:T.Vector3,c:T.Vector3)=>{
    const direction=c.clone().sub(a).normalize()
    const ray=new T.Raycaster(a,direction,0,a.distanceTo(c))
    return ray.intersectObject(root,true)[0]
  }
  const stop=(a:T.Vector3,c:T.Vector3,omitted=0)=>{
    const hit=cast(a,c)
    assert.ok(hit,b.id+' missing surface '+a.toArray())
    assert.ok(walls.clear(a.toArray()),b.id+' no starting clearance '+a.toArray())
    const pos=a.clone().lerp(c,walls.limit(a,c))
    const gap=hit.distance-a.distanceTo(pos)
    assert.ok(walls.clear(pos.toArray())&&Math.abs(gap-.52-omitted)<.001,b.id+' gap '+gap+' at '+a.toArray())
    rays++
  }
  const lid=lids[0]
  stop(lid.clone().setY(H+6),lid.clone().setY(H-1))
  for(const [yaw,posts] of supports){
    const u=new T.Vector3(Math.cos(yaw),0,-Math.sin(yaw))
    const out=new T.Vector3(Math.sin(yaw),0,Math.cos(yaw))
    posts.sort((a,b)=>a.dot(u)-b.dot(u))
    for(let i=1;i<posts.length;i++){
      const a=posts[i-1],c=posts[i]
      const mid=a.clone().lerp(c,.5).setY(H+(a.y>H+2?1.56:1.32))
      const left=mid.clone().addScaledVector(out,-1.08),right=mid.clone().addScaledVector(out,1.4)
      assert.ok(!cast(left,right),'solid wall between roof supports')
      assert.equal(walls.limit(left,right),1)
      assert.equal(walls.limit(right,left),1)
      gaps++
      const over=mid.clone().setY(H+6),rim=mid.clone().addScaledVector(out,-.172)
      stop(over,mid)
      stop(mid,over)
      stop(mid,a.clone().setY(mid.y))
      stop(mid,c.clone().setY(mid.y))
      stop(rim,rim.clone().setY(H-1))
    }
  }
  assert.equal(gaps,11)
  if(!six){
    const r=b.plan[0],i=b.id==='w956998274'?3:4
    const [x,z]=r[i],[u,v]=r[i+1]
    const {p}=frame([x,z],Math.atan2(z-v,u-x))
    const w=Math.hypot(u-x,v-z)
    const low=point(p(w/2,1.715,1.8)),high=low.clone().setY(4.6)
    assert.equal(walls.limit(point(p(w/2-4,1.715,1.8)),point(p(w/2+4,1.715,1.8))),1)
    // Far geometry omits a bracket and the glass above the metal shade.
    // Camera contact must stay at the same level across the LOD change.
    stop(low,high,detail?0:.0665)
    stop(high,low,detail?0:.048)
  }
  release(root)
  neutral.dispose()
  console.log('Tower clearance',b.id,detail?'near':'far',{triangles,samples,gaps,rays})
  return profile
}

export function checkRoofClearance(data:Campus){
  const walls=new OrbitWalls(data)
  const towers=data.buildings.filter(b=>/^w95699827[456]$/.test(b.id))
  assert.equal(towers.length,3)
  for(const b of towers){
    const near=inspect(b,true,walls)
    assert.deepEqual(inspect(b,false,walls),near,'roof silhouette changed with distance')
  }
}
