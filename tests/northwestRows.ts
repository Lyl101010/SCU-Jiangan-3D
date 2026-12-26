import {strict as assert} from 'node:assert'
import * as T from 'three'
import type {Building,Campus,Point,Vec} from '../src/core/types'
import {views} from '../src/core/views'
import {signedArea} from '../src/core/geometry'
import {Batch,release} from '../src/model/batch'
import {family} from '../src/model/registry'
import {northwestRow} from '../src/model/northwestRows'
import type {Ground} from '../src/navigation/ground'
import {approaches} from '../src/navigation/landings'
import {arcHeight,OrbitWalls} from '../src/navigation/orbitWalls'
import type {Materials} from '../src/world/materials'

const rows=['w599535946','w599535947']
const vector=(p:Vec)=>new T.Vector3(...p)

function checkCanopy(root:T.Group,walls:OrbitWalls,mid:T.Vector3,n:T.Vector3,width:number,eye:T.Vector3){
  const side=new T.Vector3(n.z,0,-n.x)
  const p=(u:number,y:number,d=.56)=>mid.clone().setY(y).addScaledVector(n,d).addScaledVector(side,u)
  const contact=(a:T.Vector3,b:T.Vector3)=>{
    const q=a.clone().lerp(b,walls.limit(a,b))
    assert.ok(walls.clear(q.toArray()))
    return q
  }
  // Independently raycast the underside and cap on both brackets and at
  // the centre. The orbit camera should stop 52 cm short in each direction.
  for(const u of [-width/2-.16,0,width/2+.16]){
    const a=p(u,1.715),b=p(u,4.2)
    for(const [from,to] of [[a,b],[b,a]]){
      const ray=new T.Raycaster(from,to.clone().sub(from).normalize())
      const hit=ray.intersectObject(root,true)[0]
      assert.ok(hit&&Math.abs(contact(from,to).distanceTo(hit.point)-.52)<.001)
    }
  }
  for(const from of [p(-3,3.15),p(3,3.15),p(0,3.15,2.4)]){
    const to=p(0,3.15)
    const ray=new T.Raycaster(from,to.clone().sub(from).normalize())
    const hit=ray.intersectObject(root,true)[0]
    assert.ok(hit&&Math.abs(contact(from,to).distanceTo(hit.point)-.52)<.001)
  }
  assert.equal(walls.limit(p(-3,1.715),p(3,1.715)),1)
  const below=p(0,1.715)
  for(const [a,b] of [[eye,below],[below,eye]]){
    const path=walls.arc(a,b)
    assert.ok(path)
    for(let i=0;i<=120;i++){
      const k=i/120,q=a.clone().lerp(b,k)
      q.y+=arcHeight(path,k)
      assert.ok(walls.clear(q.toArray()))
    }
  }
}

function measure(b:Building,detail:boolean,walls:OrbitWalls){
  const neutral=new T.MeshBasicMaterial({side:T.DoubleSide})
  const batch=new Batch({use:()=>neutral} as unknown as Materials)
  const holes:{a:Vec,b:Vec,d:Vec,key:string}[]=[]
  const panel=batch.quad.bind(batch),blockHeight=b.height
  let tone=0,covered=0
  batch.quad=(a,b,c,d,col,key)=>{
    if(key==='glass'||key==='lit'||key==='darkGlass')holes.push({a,b,d,key})
    // Both roof falls plus the four top coping strips must cover
    // exactly the OSM plan. Exclude the raised seam strips.
    const fall=key==='roof'&&vector(a).distanceTo(vector(b))>30
    const coping=key==='metal'&&[a,b,c,d].every(p=>p[1]===blockHeight)
    if(fall)tone=col
    if(coping||fall){
      const area=-signedArea([a,b,c,d].map(([x,,z]):Point=>[x,z]))
      assert.ok(area>0,'top face winding')
      covered+=area
    }
    panel(a,b,c,d,col,key)
  }
  batch.sign=()=>assert.fail('No verified sign')
  northwestRow(batch,b,detail)
  assert.ok(Math.abs(covered-Math.abs(signedArea(b.plan[0])))<1e-6,b.id+' roof closure')
  const root=batch.build(b.id)
  root.updateMatrixWorld()
  const box=new T.Box3().setFromObject(root,true)
  assert.ok(Math.abs(box.max.y-b.height)<.001&&Math.abs(box.min.y)<.001)
  let triangles=0
  root.traverse(o=>{
    if(!(o instanceof T.Mesh))return
    const geo=o.geometry,index=geo.getIndex()!,pos=geo.getAttribute('position')
    const vertex=(i:number)=>new T.Vector3().fromBufferAttribute(pos,index.getX(i))
    for(let j=0;j<index.count;j+=3)
      assert.ok(new T.Triangle(vertex(j),vertex(j+1),vertex(j+2)).getArea()>1e-7,b.id+' degenerate face')
    triangles+=index.count/3*(o instanceof T.InstancedMesh?o.count:1)
  })
  const {look}=approaches[b.id]
  const ray=new T.Raycaster()
  const signature=[]
  for(const {a,b:end,d,key} of holes){
    const width=vector(end).sub(vector(a)),up=vector(d).sub(vector(a))
    const n=width.clone().cross(up).normalize()
    const mid=vector(a).addScaledVector(width,.5)
    const point:Point=[mid.x,mid.z]
    const offset=Math.min(...b.plan[0].map((p,k)=>{
      const q=b.plan[0][(k+1)%4]
      return new T.Line3(vector([p[0],a[1],p[1]]),vector([q[0],a[1],q[1]]))
        .closestPointToPoint(mid,true,new T.Vector3()).distanceTo(mid)
    }))
    const door=key==='darkGlass'
    const plane=detail?(door?.231:.154):-.042
    assert.ok(Math.abs(offset-Math.abs(plane))<.0001)
    assert.ok(n.x*(point[0]-b.center[0])+n.z*(point[1]-b.center[1])>7,'outward wall')
    if(door)assert.ok(Math.hypot(mid.x-look[0],mid.z-look[1])<.24,'door centre')
    // An off-axis sample avoids the central stile and the horizontal transom.
    const p=vector(a).addScaledVector(width,.21).addScaledVector(up,.4)
    ray.set(p.clone().addScaledVector(n,1),n.clone().negate())
    const hit=ray.intersectObject(root,true)[0]
    assert.ok(hit?.object.name===key&&hit.point.distanceTo(p)<.001,b.id+' glass hidden behind wall')
    const wall=mid.clone().addScaledVector(n,plane)
    if(detail){
      const at=(d:number)=>wall.clone().addScaledVector(n,d).setY(wall.y+(door?1.615:.65))
      assert.ok(walls.clear(at(.53).toArray())&&!walls.clear(at(.51).toArray()))
      if(door){
        const eye=b.id===rows[0]?views.northwestNorth.eye:views.northwestMaterials.eye
        checkCanopy(root,walls,wall,n,width.length(),vector(eye))
      }
    }
    signature.push({key,wall,direction:n,width:width.length()})
  }
  assert.equal(holes.length,b.id===rows[0]?78:66)
  assert.equal(holes.filter(q=>q.key==='darkGlass').length,1)
  assert.ok(tone>0&&holes.some(q=>q.key==='lit'))
  release(root)
  neutral.dispose()
  return {triangles,signature,tone}
}

export function checkNorthwestRows(data:Campus,ground:Ground){
  const walls=new OrbitWalls(data)
  const blocks=data.buildings.filter(b=>family(b)==='northwest-rows')
  assert.deepEqual(blocks.map(b=>b.id).sort(),rows)
  const tones:number[]=[]
  for(const [i,id] of rows.entries()){
    const b=blocks.find(b=>b.id===id)!
    assert.equal(b.name,i?'材料实验室':'')
    assert.equal(b.certainty,i?'inferred':'unnamed')
    assert.equal(b.floors,3)
    assert.equal(b.height,12.85)
    assert.equal(ground.at(...b.center),null)
    const {walk,look}=approaches[id]
    const view=i?views.northwestMaterials:views.northwestNorth
    assert.deepEqual(view.eye,[walk![0],1.715,walk![1]])
    assert.deepEqual([view.aim[0],view.aim[2]],look)
    const far=measure(b,false,walls),near=measure(b,true,walls)
    for(const [x,z] of [...b.plan[0],b.center]){
      assert.ok(walls.clear([x,b.height+.53,z])&&!walls.clear([x,b.height+.51,z]))
    }
    for(const [x,z] of b.plan[0]){
      const out=new T.Vector3(x-b.center[0],0,z-b.center[1]).normalize()
      const at=(r:number)=>new T.Vector3(x,1.715,z).addScaledVector(out,r)
      assert.ok(walls.clear(at(.53).toArray())&&!walls.clear(at(.51).toArray()))
    }
    for(const [j,pane] of near.signature.entries()){
      const other=far.signature[j]
      assert.equal(pane.key,other.key)
      assert.ok(pane.wall.distanceTo(other.wall)<1e-6&&pane.direction.distanceTo(other.direction)<1e-6)
      assert.ok(Math.abs(pane.width-other.width)<1e-6)
    }
    assert.equal(near.tone,far.tone)
    assert.ok(near.triangles>far.triangles&&far.triangles<450)
    tones.push(near.tone)
    const reverse=b.plan[0].slice().reverse()
    const backwards={...b,plan:[[...reverse.slice(1),reverse[0]]]}
    assert.deepEqual(measure(backwards,true,walls),near)
    console.log(id,'far / near triangles',far.triangles,near.triangles,'openings',near.signature.length)
  }
  assert.ok(tones[0]<tones[1])
  const a=approaches[rows[0]].look,b=approaches[rows[1]].look
  const len=Math.hypot(a[0]-b[0],a[1]-b[1])
  const dx=(b[0]-a[0])/len,dz=(b[1]-a[1])/len
  for(const u of [-1.4,0,1.4]){
    const p=(t:number):Point=>[a[0]+t*dx+u*dz,a[1]+t*dz-u*dx]
    for(const t of [.22,len-.22])assert.equal(ground.at(...p(t)),null)
    for(let k=0;k<=150;k++)assert.equal(ground.at(...p(.52+(len-1.04)*k/150)),.075)
    for(const sign of [-1,1]){
      const start=p(sign===1?.52:len-.52)
      const target=p(sign===1?len-.52:.52)
      const end=ground.move(start,target[0]-start[0],target[1]-start[1])
      assert.ok(Math.hypot(end[0]-target[0],end[1]-target[1])<.01)
    }
  }
}
