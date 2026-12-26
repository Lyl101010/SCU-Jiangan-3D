import assert from 'node:assert/strict'
import * as T from 'three'
import type {Ring} from '../src/core/types'
import {views} from '../src/core/views'
import {hallBay} from '../src/model/auditoriumPlan'
import type {Wing} from '../src/model/wingRoof'
import type {OrbitWalls} from '../src/navigation/orbitWalls'
import type {Ground} from '../src/navigation/ground'
import study from '../data/wing-bridges-study.json'
import autumn from '../data/qiming-walk-study.json'

/** Locate the crossing in each finished building, including the distant
 * version. The test does not call the model's line intersection routine. */
export function checkLink(group:T.Group,k:Wing,ring:Ring,walls:OrbitWalls,ground:Ground){
  const mesh=group.children.find(o=>o.name==='skylight') as T.Mesh
  const vertices=mesh.geometry.getAttribute('position')
  const links=Array.from({length:vertices.count},(_,i)=>new T.Vector3().fromBufferAttribute(vertices,i))
    .filter(p=>p.y<16&&p.y>10)
  assert.equal(links.length,4)
  const [a,b,c,d]=links
  const ends=group.getObjectByName('linkGlass') as T.Mesh
  assert.ok(ends&&!ends.castShadow)
  const sides=ends.geometry.getAttribute('position')
  assert.equal(sides.count,8)
  for(let i=0;i<8;i+=4){
    const [lo,near,head,hi]=Array.from({length:4},(_,j)=>new T.Vector3().fromBufferAttribute(sides,i+j))
    assert.ok(Math.abs(lo.y-8.768)<.001&&Math.abs(hi.y-12.137)<.001)
    assert.ok(Math.abs(head.y-hi.y)<.001&&Math.abs(near.y-lo.y)<.001)
    assert.ok(Math.abs(lo.distanceTo(near)-(k==='B'?1.462:1.652))<.014)
    assert.ok(new T.Line3(b,c).closestPointToPoint(head.clone().setY(b.y),true,new T.Vector3())
      .distanceTo(head.clone().setY(b.y))<.004)
  }
  const pt=(x:number,t:number)=>a.clone().lerp(d,x).lerp(b.clone().lerp(c,x),t)
  assert.ok(Math.abs(a.distanceTo(d)-3.72)<.02&&Math.abs(c.distanceTo(b)-3.7)<.12)
  assert.ok(Math.abs(pt(.5,0).distanceTo(pt(.5,1))-23.6)<.41)
  const edge=new T.Line3(...ring.slice(0,2).map(([x,z])=>new T.Vector3(x,12.24,z)))
  for(const corner of [a,d])assert.ok(edge.closestPointToPoint(corner,true,new T.Vector3()).distanceTo(corner)<.002)
  if(k==='B'){
    // Keep the near roof edge clear of the silver shafts beside the lobby.
    const line=new T.Line3(d,c)
    for(const u of [7.82,9.21]){
      const axis=new T.Vector3(...hallBay.returnFace.p(u,12.24,.117))
      const gap=line.closestPointToPoint(axis,true,new T.Vector3()).distanceTo(axis)-.32
      assert.ok(gap>.055,'roof clearance to column '+gap)
    }
  }
  // View from the other direction. Check that the A-side edge of
  // each built bridge matches the post line used to fit the long lens.
  const narrow=autumn.bridges.find(o=>o.wing===k)
  if(narrow){
    const view=views.wingAutumn
    const [width,height]=autumn.size
    const lens=new T.PerspectiveCamera(view.fov,width/height,.1,4600)
    lens.position.fromArray(view.eye)
    lens.lookAt(...view.aim)
    lens.rotateZ(T.MathUtils.degToRad(view.roll!))
    lens.updateMatrixWorld()
    const errors=narrow.marks.map(([y,i,j])=>{
      const screen=b.clone().setY(y).project(lens)
      return Math.hypot((screen.x+1)*width*.5-i,(1-screen.y)*height*.5-j)
    })
    assert.ok(Math.max(...errors)<6.6,'autumn bridge '+k+' '+errors)
  }
  const ref=study.aerial[k],shot=k==='B'?views.wingSkylight:views.wingCourts
  const cam=new T.PerspectiveCamera(shot.fov,1280/848,.1,4600)
  cam.position.fromArray(shot.eye)
  cam.lookAt(...shot.aim)
  cam.rotateZ(T.MathUtils.degToRad(shot.roll??0))
  cam.updateMatrixWorld()
  const [a0,b0,c0,d0]=links.map(point=>{
    const {x,y}=point.clone().project(cam)
    return new T.Vector3(805+640*x,540-424*y,0)
  })
  const [l,r,s,t]=ref.edge.map(([x,y])=>new T.Vector3(x,y,0)
    .multiplyScalar(ref.width[0]/ref.width[1]).add(new T.Vector3(...ref.corner,0)))
  const dist=(u:T.Vector3,v:T.Vector3,q:T.Vector3)=>
    new T.Line3(u,v).closestPointToPoint(q,true,new T.Vector3()).distanceTo(q)
  const err=[l.distanceTo(a0),r.distanceTo(d0),dist(a0,b0,s),dist(d0,c0,t)]
  assert.ok(Math.max(...err)<2.65,k+' aerial corner and edges '+err)
  const ray=new T.Raycaster()
  const height=(point:T.Vector3,y:number,sign:number)=>{
    ray.ray.origin.set(point.x,y,point.z)
    ray.ray.direction.set(0,sign,0)
    ray.far=7
    return ray.intersectObject(group)[0]?.point.y??NaN
  }
  let samples=0
  for(const x of [.21,.5,.79])for(const t of [.075,.249,.48,.731,.936]){
    const v=pt(x,t)
    assert.ok(Math.abs(height(v,6.8,1)-8.14)<.044,'under deck')
    assert.ok(Math.abs(height(v,10,-1)-8.72)<.018,'on deck')
    assert.ok(Math.abs(height(v,14,-1)-12.24)<.036,'on roof')
    // The covered pavement now occupies the 6.7 m camera margin.
    // Test the centre of the remaining gap between awning and deck.
    // At B and C both outer rays at the last section pass beside
    // the shafts. There is air above and below the beam, but less than
    // 52 cm on the sides. Only the middle camera fits there.
    const nextToPier=k!=='D'&&t===.936&&x!==.5
    assert.equal(walls.clear([v.x,7.15,v.z]),!nextToPier,'pier clearance '+[k,x,t])
    assert.ok(walls.clear([v.x,13.2,v.z]))
    for(const y of [8.22,10,12.21])assert.ok(!walls.clear([v.x,y,v.z]))
    samples+=3
  }
  for(const t of [.33,.47,.61,.73]){
    const start=pt(-.72,t),end=pt(1.72,t)
    for(const [a,b] of [[start,end],[end,start]]){
      const pos=ground.move([a.x,a.z],b.x-a.x,b.z-a.z)
      assert.ok(Math.hypot(pos[0]-b.x,pos[1]-b.z)<.01,'walking below the bridge')
    }
    ray.ray.origin.set(start.x,2.04,start.z)
    ray.ray.direction.copy(end).sub(start).normalize()
    ray.far=start.distanceTo(end)
    assert.equal(ray.intersectObject(group).length,0,'obstruction at head height')
    samples++
  }
  console.log('Wing link',k,samples,'rays, 8 walks, px',err.map(n=>n.toFixed(2)).join(' / '))
}
