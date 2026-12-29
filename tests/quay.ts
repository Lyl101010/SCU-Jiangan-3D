import assert from 'node:assert/strict'
import * as T from 'three'
import { lakeLevel } from '../src/core/elevation'
import { inside } from '../src/core/geometry'
import type { Campus,Point } from '../src/core/types'
import { Batch,release } from '../src/model/batch'
import { quayBeds,quayLamps,quayRails,quaySections } from '../src/model/quay'
import { shoreline } from '../src/model/shore'
import type { Ground } from '../src/navigation/ground'
import type { Materials } from '../src/world/materials'
import { QuaySprays,quayLeaves,quayRanges,quayWindow } from '../src/world/quayLeaves'

/** Check actual decoded vertex bounds, then leave and return via the
 * scene object's ordinary update path. The shared atlas must survive. */
function checkSprays(data:Campus){
  const group=new T.Group(),atlas=new T.Texture(),m={quayLight:'',env:{}} as unknown as Materials
  const beds=quayRanges(data),sprays=new QuaySprays(group,data,atlas,m)
  assert.equal(beds.length,8)
  const ref=quayLeaves(beds,atlas,m),g=ref.geometry,index=g.index!
  const {position,uv,color}=g.attributes
  const bytes=Object.values(g.attributes).reduce((n,a)=>n+a.array.byteLength,index.array.byteLength)
  assert.ok(bytes<630700&&index.count/3<15000)
  const v=new T.Vector3(),at=new T.Vector3()
  let low=Infinity,cursor=0
  for(const {p,a,b,z,bounds,start,end} of beds){
    assert.equal(start,cursor)
    assert.ok(end>start&&end%6===0)
    cursor=end
    const [u,,w]=p(0,0,0),[u1,,w1]=p(1,0,0),dx=u1-u,dz=w1-w
    for(let j=start;j<end;j++){
      const i=index.getX(j)
      v.fromBufferAttribute(position,i)
      assert.ok(bounds.containsPoint(v))
      // No tip projects into either end passage or through the planter.
      const s=(v.x-u)*dx+(v.z-w)*dz,t=-(v.x-u)*dz+(v.z-w)*dx
      assert.ok(s>a-.06&&s<b+.06&&Math.abs(t-z)<.79)
      low=Math.min(low,v.y)
      assert.ok(uv.getX(i)>0&&uv.getX(i)<.75&&uv.getY(i)>.5&&uv.getY(i)<1)
      assert.ok(color.getY(i)>0&&color.getY(i)<.7)
    }
  }
  assert.equal(cursor,index.count)
  assert.ok(low>.30)
  assert.equal(group.children.length,0)
  // At the first hedge, the opposite end is too far even for a single
  // opaque fragment. Test the threshold on both sides of the whole bank.
  const start=beds[0].bounds.center
  const here=()=>group.children[0] as T.Mesh<T.BufferGeometry,T.ShaderMaterial>
  sprays.update(at.set(0,1.7,0),true)
  assert.equal(group.children.length,0)
  sprays.update(start,true)
  const initial=here()
  assert.ok(initial.geometry.drawRange.count<index.count)
  let disposed=0,textures=0
  atlas.addEventListener('dispose',()=>textures++)
  for(const a of [initial.geometry,initial.material])a.addEventListener('dispose',()=>disposed++)
  let partial=0
  for(let t=-62;t<=161;t++){
    at.lerpVectors(start,beds[7].bounds.center,t/100)
    at.y=1.7
    const {first,last}=quayWindow(beds,at)
    sprays.update(at,true)
    assert.equal(here(),initial)
    assert.equal(initial.visible,!!first)
    if(first&&last){
      const range=initial.geometry.drawRange
      assert.equal(range.start,first.start)
      assert.equal(range.count,last.end-first.start)
      if(range.count<index.count)partial++
    }
    for(const bed of beds){
      const d=bed.bounds.distanceToPoint(at)
      if(d<=49)assert.ok(first&&last&&bed.start>=first.start&&bed.end<=last.end)
    }
  }
  assert.ok(partial>80)
  // Keep a hidden mesh for a small return, release on a longer departure.
  sprays.update(at.copy(start).setY(62),true)
  assert.equal(here(),initial)
  assert.ok(!initial.visible)
  sprays.update(start,true)
  assert.ok(initial.visible)
  sprays.update(at.set(0,1.7,0),true)
  assert.equal(disposed,2)
  assert.equal(group.children.length,0)
  sprays.update(start,true)
  assert.notEqual(here(),initial)
  assert.deepEqual(here().geometry.attributes.position.array,position.array)
  assert.equal(here().material.uniforms.atlas.value,atlas)
  sprays.update(start,false)
  assert.equal(group.children.length,0)
  assert.equal(textures,0)
  g.dispose();ref.material.dispose();atlas.dispose()
  console.log('Quay sprays',index.count/3,'triangles,',bytes,'bytes,',partial,'of 224 views reduced, lowest card',low.toFixed(3))
}

export function checkQuay(data:Campus,ground:Ground){
  checkSprays(data)
  const lake=data.areas.find(a=>a.id==='r9454822')!.plan
  const spans=quaySections(lake[0])
  const mat=new T.MeshBasicMaterial({side:T.DoubleSide})
  assert.equal(spans.length,6)
  const axes=quayRails(data)
  assert.equal(axes.length,spans.length*4)
  assert.deepEqual(quayRails({...data,areas:[]}),new Float32Array(24))
  assert.ok(Math.abs(spans.reduce((s,p)=>s+p.width,0)-191.4)<.1)
  const distance=(a:Point,b:Point)=>Math.hypot(a[0]-b[0],a[1]-b[1])
  const move=(a:Point,b:Point)=>assert.ok(distance(ground.move(a,b[0]-a[0],b[1]-a[1]),b)<.008,'blocked by quay '+b)
  const beds=quayBeds(data),heights:number[]=[]
  assert.equal(beds.length,8)
  assert.equal(quayLamps(data).length,6)
  for(const {i,a,b,z} of beds){
    const {q}=spans[i].local
    assert.equal(ground.at(...q((a+b)/2,z)),null)
    // Walk both ways from the promenade through the gaps by each end.
    for(const x of [a-1,b+1]){
      let last=q(x,-1.15)
      assert.notEqual(ground.at(...last),null)
      for(let k=1;k<=16;k++){
        const next=q(x,-1.15-.16*k)
        assert.notEqual(ground.at(...next),null)
        move(last,next);move(next,last)
        last=next
      }
    }
  }
  for(const detail of [false,true]){
    const m=new Batch({use:()=>mat,floor:()=>mat} as unknown as Materials)
    shoreline(m,data,detail,'quay')
    const root=m.build('shore-quay')
    root.updateMatrixWorld(true)
    const ray=new T.Raycaster()
    const down=new T.Vector3(0,-1,0)
    const rods=root.children.filter(o=>o.name==='metal')
    const posts=root.children.filter(o=>o.name==='stone')
    // Trace all three bars from the path. Check that the endpoints sent
    // to the non-shadow tier run through the real bars and fence posts.
    for(const [i,{p,width}] of spans.entries()){
      const [ax,az,bx,bz]=axes.slice(i*4,i*4+4)
      const n=Math.round(Math.hypot(bx-ax,bz-az)/3.03)
      assert.equal(n,Math.round(width/3.03))
      for(let j=0;j<=n;j++){
        const t=j/n
        ray.set(new T.Vector3(ax+t*(bx-ax),1.6,az+t*(bz-az)),down)
        const post=ray.intersectObjects(posts,false)[0]
        assert.ok(post&&post.point.y>1.18&&post.point.y<1.29,'missing post '+i+' / '+j)
      }
      for(const y of [.461,.759,1.056]){
        const a=new T.Vector3(...p(.45,y,-.88))
        const b=new T.Vector3(.55*ax+.45*bx,y,.55*az+.45*bz)
        ray.set(a,b.clone().sub(a).normalize())
        const hit=ray.intersectObjects(rods,false)[0]
        assert.ok(hit&&hit.point.distanceTo(b)<.05,'missing bar '+i+' / '+y)
      }
    }
    const walls=root.children.filter(o=>o.name==='ashlar')
    assert.equal(walls.length,1)
    assert.ok(walls[0] instanceof T.Mesh)
    const {position,uv}=walls[0].geometry.attributes
    assert.ok(position.count<1400)
    let run=0
    for(let k=0;k<position.count;k+=4){
      const a=new T.Vector3().fromBufferAttribute(position,k)
      const b=new T.Vector3().fromBufferAttribute(position,k+1)
      const c=new T.Vector3().fromBufferAttribute(position,k+2)
      assert.ok(Math.abs(uv.getX(k)-run)<.0001,'discontinuous stone at '+k)
      assert.ok(Math.abs(uv.getX(k+1)-run-a.distanceTo(b))<.0001)
      assert.ok(Math.abs(uv.getY(k+2)-uv.getY(k+1)-b.distanceTo(c))<.0001)
      run=uv.getX(k+1)
    }
    assert.ok(Math.abs(run-191.4)<.2)
    const floor=root.children.filter(o=>o.name==='paving')
    const hedge=root.getObjectByName('foliage')
    assert.ok(hedge instanceof T.Mesh)
    assert.ok(hedge.geometry.index.count/3<(detail?3400:950))
    let crown=0,delta=0
    for(const [index,{a,b,z,p}] of beds.entries()){
      for(let j=0;j<=32;j++){
        const x=a+.24+(b-a-.48)*j/32
        ray.set(new T.Vector3(...p(x,4,z)),down)
        const y=ray.intersectObject(hedge,false)[0]?.point.y
        assert.ok(index<5?y>.80&&y<1.26:y>1.85&&y<2.56,'lost crown in bed '+(index+1))
        if(detail)delta=Math.max(delta,Math.abs(heights[crown]-y))
        else heights.push(y)
        crown++
      }
    }
    assert.ok(delta<.051,'hedge height changes while moving '+delta)
    if(detail)console.log('Quay crowns',crown,'samples, maximum change',delta.toFixed(4),'m')
    let samples=0,last:Point|undefined
    for(const {q,p,width} of spans){
      const n=Math.ceil(width/.153)
      for(let j=0;j<=n;j++){
        const t=j/n
        const pt=q(t,-1.186)
        const y=ground.at(...pt)
        assert.notEqual(y,null,'blocked centre '+pt)
        assert.ok(Math.abs(y!-.098)<.00001,'incorrect floor '+pt)
        assert.equal(ground.at(...q(t,-.49)),null,'leak through quay guard')
        assert.ok(!inside(pt,lake))
        if(last){move(last,pt);move(pt,last)}
        last=pt
        samples++
        if(!j||j===n||j%6)continue
        ray.set(new T.Vector3(...p(t,.68,-1.186)),down)
        const hit=ray.intersectObjects(floor,false)[0]
        assert.ok(hit&&Math.abs(hit.point.y-y!)<.00001)
        const out=q(t,.766)
        assert.ok(inside(out,lake))
        for(const h of [lakeLevel+.039,-1.33,-.081]){
          const start=new T.Vector3(...p(t,h,.766))
          ray.set(start,new T.Vector3(...p(t,h,0)).sub(start).normalize())
          const contact=ray.intersectObjects(walls,false)[0]
          assert.ok(contact&&contact.distance<.81,'gap in stone at '+pt)
        }
      }
    }
    console.log('Quay',detail?'near':'far',samples,'bidirectional samples, stone and paving aligned')
    release(root)
  }
  mat.dispose()
}
