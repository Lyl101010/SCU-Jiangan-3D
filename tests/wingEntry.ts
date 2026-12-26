import assert from 'node:assert/strict'
import * as T from 'three'
import {frame} from '../src/model/api'
import type {Ring} from '../src/core/types'
import type {Ground} from '../src/navigation/ground'
import {views} from '../src/core/views'
import study from '../data/wing-entry-study.json'

/** Check the finished glass geometry at the two panoramas' original
 * crops. A mullion, an opaque wall or a gap in the wrong bay must fail. */
export function checkPorch(root:T.Group,ring:Ring,ground:Ground){
  const [a,b]=ring.slice(2,4)
  const {p,q,local}=frame(a,Math.atan2(a[1]-b[1],b[0]-a[0]))
  const w=local(b)[0]
  const glass=root.children.find(o=>o.name==='atriumGlass') as T.Mesh
  const attr=glass.geometry.attributes.position
  const v=Array.from({length:attr.count},(_,i)=>new T.Vector3().fromBufferAttribute(attr,i))
  const nearest=(x:number,y:number)=>{
    const target=new T.Vector3(...p(x,y,.036))
    const point=v.reduce((a,b)=>a.distanceToSquared(target)<b.distanceToSquared(target)?a:b)
    assert.ok(point.distanceTo(target)<.08,'absent corner at '+[x,y])
    return point
  }
  let n=0
  const errors=[]
  const names=['wingPorch','wingPortal']
  for(const [i,view] of study.views.entries()){
    const shot=views[names[i]],cam=new T.PerspectiveCamera(shot.fov,1280/848,.1,4600)
    cam.position.fromArray(shot.eye)
    cam.lookAt(...shot.aim)
    cam.rotateZ(T.MathUtils.degToRad(shot.roll??0))
    cam.updateMatrixWorld()
    const points:number[]=[]
    for(const [key,row] of Object.entries(view.marks)){
      if(!row)continue
      const [u,t,d]=key==='rim'?view.auxCrop:view.crop
      for(const [j,px,py] of row){
        const x=w*j/12
        const y={sill:.54,tape:1.724,header:3.204,lower:3.62,crown:4.611,rim:21.115}[key]!
        const sample=key==='tape'?new T.Vector3(...p(x,y,.084)):
          key==='lower'&&j>4&&j<8?nearest(x,4.611).clone().setY(y):nearest(x,y)
        const pos=sample.clone().project(cam)
        points.push(Math.hypot(805+640*pos.x-(u+d*px),540-424*pos.y-(t+d*py)))
      }
    }
    assert.equal(points.length,i?33:38)
    const mean=points.reduce((a,b)=>a+b)/points.length,max=Math.max(...points)
    errors.push([mean.toFixed(2),max.toFixed(2)])
    assert.ok(mean<5&&max<13,'wing entry '+names[i]+' pixels '+JSON.stringify(errors))
  }
  const ray=new T.Raycaster()
  const pane=(x:number,y:number)=>{
    // The X-rod and one post stand in front of the wall. Check
    // glazing from just behind the rod, preserving the mullion face.
    ray.ray.origin.set(...p(x,y,.192))
    ray.ray.direction.set(...p(x,y,-.093)).sub(ray.ray.origin).normalize()
    ray.far=.253
    n++
    return ray.intersectObject(root)[0]
  }
  for(let i=0;i<12;i++){
    const x=w*(i+.5)/12
    for(const y of [1.127,1.93,2.785,5.23,6.38,7.11,9.14,10.12,11.17,12.19,12.94,14.29,15.31,17.46,18.23,19.57]){
      assert.ok(pane(x,y)?.object===glass,'pane at '+[i,y])
    }
    if(i>0)assert.equal(pane(w*i/12,5.14).object.name,'metal')
    for(const y of [4.022,8.05,16.424,20.49])assert.equal(pane(x,y).object.name,'metal','louvre '+[i,y])
    // Glazing has a room behind it. The outer shell is cut away, not
    // hidden immediately behind the transparent surface.
    ray.ray.origin.set(...p(x,1.788,-.016))
    ray.far=8
    const hit=ray.intersectObject(root)[0]
    assert.ok(hit&&hit.object.name==='hall'&&hit.distance>1.42,'room behind '+i+' '+hit?.object.name)
    n++
  }
  for(const j of [5,6]){
    const x=w*(j+.4)/12
    assert.equal(pane(x,1.728).object.name,'metal')
    assert.ok(pane(x,1.814).object===glass)
  }
  let samples=0
  ray.ray.direction.set(0,-1,0)
  ray.far=1.09
  for(const x of [7.94,9.42,10.94,12.47]){
    let last=.07
    for(let i=0;i<98;i++){
      const z=7.234-.069*i
      const h=ground.at(...q(x,z))
      assert.ok(h!==null,'B door blocked at '+[x,z])
      assert.ok(Math.abs(h-last)<.161,'large drop toward door '+[x,z,last,h])
      last=h
      if(z>6.993)continue
      ray.ray.origin.set(...p(x,.984,z))
      const hit=ray.intersectObject(root)[0]
      if(h===.07){assert.ok(!hit,'step outside walking surface');continue}
      assert.ok(hit&&Math.abs(hit.point.y-h)<.012,'walking on slab '+[x,z,h,hit?.point.y])
      samples++
    }
  }
  assert.equal(samples,366)
  console.log('B entry',n,'rays,',samples,'treads, 71 frame px',errors)
}
