import assert from 'node:assert/strict'
import * as T from 'three'
import type {Building,Vec} from '../src/core/types'
import type {Ground} from '../src/navigation/ground'
import {hallFrame} from '../src/model/auditoriumPlan'
import {lakeLens} from './lakeLens'
import references from '../data/qiming.json'
import bank from '../data/qiming-bridge-study.json'
import observations from '../data/qiming-hall-study.json'

const {p,q,local}=hallFrame

// SCU 34850 and 35321 show one side. SCU 35749 shows the opposite wall.
// Project the *outer* reveals, excluding the casements projecting out of
// them. The two openings nearest the classroom share an image column.
export function checkHallWindows(near:Vec[][],far:Vec[][],side:Vec[]){
  assert.equal(side.length,4)
  side.sort((a,b)=>b[1]-a[1])
  const depth=([x,,z]:Vec)=>local([x,z])[1]
  for(const group of [near,far]){
    assert.equal(group.length,14)
    assert.ok(group.every(quad=>quad.length===4))
    group.sort((a,b)=>{
      const gap=(depth(b[0])+depth(b[2])-depth(a[0])-depth(a[2]))*.5
      return Math.abs(gap)<.1?b[1][1]-a[1][1]:gap
    })
  }
  const errors:string[]=[]
  for(const name of ['hall','hallBank','hallGlass'] as const){
    const v=lakeLens(name)
    const ref=name==='hallBank'?bank:references[name]
    const [w,h]=ref.viewport
    const c=new T.PerspectiveCamera(v.fov,w/h,.1,900)
    c.position.fromArray(v.eye)
    c.lookAt(...v.aim)
    c.rotateZ(T.MathUtils.degToRad(v.roll??0))
    c.updateMatrixWorld(true)
    const project=(pt:T.Vector3)=>{
      const a=pt.project(c)
      return new T.Vector2((1+a.x)*w/2,(1-a.y)*h/2)
    }
    const group=name==='hallGlass'?near:far
    const offsets=ref.slots.map(([x,y,width,height],i)=>{
      const pts=group[i].map(pt=>new T.Vector3(...pt))
      const centre=pts.reduce((a,b)=>a.add(b),new T.Vector3()).multiplyScalar(.25)
      const delta=project(centre).distanceTo(new T.Vector2(x,y))
      const dims=new T.Box2().setFromPoints(pts.map(project)).getSize(new T.Vector2())
      assert.ok(Math.abs(dims.x-width)<3&&Math.abs(dims.y-height)<3,'opening size '+[name,i,dims.x,dims.y])
      return delta
    })
    const mean=offsets.reduce((a,b)=>a+b,0)/offsets.length
    const peak=Math.max(...offsets)
    assert.ok(mean<3&&peak<5.5,'opening centre '+[name,mean,peak])
    errors.push(mean.toFixed(2)+'/'+peak.toFixed(2))
    if(name==='hallGlass')continue
    const points=observations.sideLights[name==='hall'?'hall':'bank']
    for(const [i,[x,y]] of points.entries()){
      const v=project(new T.Vector3(...side[i]))
      assert.ok(v.distanceTo(new T.Vector2(x,y))<16,'return light '+[name,i,v.x,v.y])
    }
  }
  console.log('Hall 39 openings and 8 gold return points, window mean/max px',...errors)
}

// Project the actual skylight corners into both crops. The second is a
// rotation of the panorama and only cross-checks spans. It cannot supply
// independent depth. Probe the meshes at both levels of detail.
export function checkHallRoof(root:T.Group,detail:boolean,strips:Vec[][],centres:Vec[]){
  assert.equal(strips.length,3)
  const ray=new T.Raycaster()
  let rays=0
  const down=(u:number,v:number,y:number,surface?:string)=>{
    ray.set(new T.Vector3(...p(u,33,v)),new T.Vector3(0,-1,0))
    const h=ray.intersectObjects(root.children,false)[0]
    assert.ok(h&&Math.abs(h.point.y-y)<.011,'roof surface '+[u,v,y,h?.point.y,h?.object.name])
    if(surface)assert.equal(h.object.name.split('-')[0],surface)
    rays++
  }
  for(const u of [144.75,165.83]){
    for(let j=0;j<12;j++){
      down(u,.57+(j+.5)*17.21/12,15.45,'skylight')
      if(j&&detail)down(u,.57+j*17.21/12,15.488,'metal')
    }
  }
  for(const u of [140,151,158,169,175])down(u,-22,17.602,'skylight')
  for(const [u,v,y] of [[148.45,1.68,15.13],[161.94,1.71,15.13],[164.09,-16.25,17.06]]){
    for(const sign of [-1,1])down(u+sign*.544,v+.2,y+1.014,'metal')
  }
  down(145,-10,19.624,'roof')
  down(152,17.4,15.13,'roof')
  down(149,-15,17.06,'roof')
  for(let i=0;i<4;i++){
    for(const [x,z] of [[167.19,-11.95+i*1.26],[168.68+i*1.26,-15.93]]){
      down(x,z,detail?19.687:19.575,'metal')
    }
  }
  const errors:string[]=[]
  for(const key of ['a','b'] as const){
    const angles=lakeLens(key==='a'?'hallA4':'hallB8')
    const [w,h]=observations.air4.image
    const {left,right,scale,origin:[x,y]}=observations.roof[key]
    const camera=new T.PerspectiveCamera(angles.fov,w/h,.1,900)
    camera.position.fromArray(angles.eye)
    camera.lookAt(...angles.aim)
    camera.rotateZ(T.MathUtils.degToRad(angles.roll??0))
    camera.updateMatrixWorld(true)
    const delta=[left,right].flatMap((ref,k)=>ref.map(([u,v],j)=>{
      const a=new T.Vector3(...strips[k][j]).project(camera)
      return new T.Vector2((1+a.x)*w/2-x-u/scale,(1-a.y)*h/2-y-v/scale)
    }))
    const centre=delta.reduce((a,b)=>a.add(b),new T.Vector2()).multiplyScalar(1/8)
    const mean=delta.reduce((a,b)=>a+b.length(),0)/8
    const peak=Math.max(...delta.map(a=>a.length()))
    const shape=Math.max(...delta.map(a=>a.distanceTo(centre)))
    const aligned=key==='a'
    assert.ok(mean<(aligned?2:12)&&peak<(aligned?3:14)&&shape<2.6,'strip corners '+[key,mean,peak,shape])
    errors.push([mean,peak,shape].map(n=>n.toFixed(2)).join('/'))
  }
  assert.equal(centres.length,2)
  centres.sort((a,b)=>b[1]-a[1])
  // From outside both end walls. A blind surface, frame or filled recess
  // must not hide the inset glass. The probe to its side must hit plaster.
  for(const [x,y,z] of [[134.575,26.5,-7.36],[135.1,22.83,-12.29]]){
    for(const offset of [0,1.76]){
      const start=new T.Vector3(...p(x+.5,y,z+offset))
      ray.set(start,new T.Vector3(...p(x,y,z+offset)).sub(start).normalize())
      const h=ray.intersectObjects(root.children,false)[0]
      assert.equal(h.object.name.split('-')[0],offset?'plaster':'glass')
      assert.ok(Math.abs(h.distance-(offset?.5:.652))<.001)
      rays++
    }
  }
  for(const name of ['hall','bank'] as const){
    const v=lakeLens(name==='hall'?'hall':'hallBank')
    const [w,h]=(name==='hall'?references.hall:bank).viewport
    const cam=new T.PerspectiveCamera(v.fov,w/h,.1,900)
    cam.position.fromArray(v.eye)
    cam.lookAt(...v.aim)
    cam.rotateZ(T.MathUtils.degToRad(v.roll??0))
    cam.updateMatrixWorld(true)
    const deviations=observations.endWindows[name].windows.map(([x,y],i)=>{
      const a=new T.Vector3(...centres[i]).project(cam)
      return Math.hypot((1+a.x)*w/2-x,(1-a.y)*h/2-y)
    })
    assert.ok(Math.max(...deviations)<5.5,'end windows '+[name,...deviations])
    errors.push(deviations.map(a=>a.toFixed(2)).join('/'))
  }
  console.log('Hall roof and end wall',rays,'rays, skylight mean/max/centred and two end windows px',...errors)
}

// Sample across the *entire* beam, including the old daylight gap.
// Rays at the same heights on the two sides must find glass only
// around the corner. Check the public map and the walk beneath the hall.
export function checkHallReturn(root:T.Group,b:Building,ground:Ground){
  const ray=new T.Raycaster()
  ray.far=2.7
  let rays=0
  const probe=(a:Vec,b:Vec)=>{
    ray.ray.origin.fromArray(a)
    ray.ray.direction.fromArray(b).sub(ray.ray.origin).normalize()
    const hit=ray.intersectObjects(root.children,false)[0]
    assert.ok(hit,'hole in return '+a)
    rays++
    return hit
  }
  for(const y of [16.78,17.09,17.28,17.55,18.42]){
    for(let i=0;i<=87;i++){
      const x=135.2+i*.471
      const face=probe(p(x,y,1),p(x,y,-1))
      assert.ok(Math.abs(face.distance-.57)<.003,'broken gold face '+[x,y,face.distance])
    }
  }
  for(let i=0;i<4;i++){
    const y=4+i*3.85
    const solid=probe(p(174.29,y,1),p(174.29,y,-1))
    assert.equal(solid.object.name.split('-')[0],'facingPanel')
    for(const z of [-5.18,-4.63]){
      const pane=probe(p(177,y,z),p(176,y,z))
      assert.ok(['lit','darkGlass'].includes(pane.object.name.split('-')[0]))
      assert.ok(pane.distance>.8&&pane.distance<.86,'window flush with stone')
    }
    for(const z of [-5.56,-4.19]){
      const jamb=probe(p(177,y,z),p(176,y,z))
      assert.ok(Math.abs(jamb.distance-.52)<.002)
    }
  }
  const outline=b.plan[0].map(local)
  for(const [x,z] of [[135.1,0],[143.1,25.19],[167.38,25.19],[176.48,.43],[176.48,-5.93]]){
    assert.ok(outline.some(([u,v])=>Math.hypot(x-u,z-v)<.01),'map edge '+[x,z])
  }
  assert.equal(ground.at(...q(175,.19)),null)
  assert.equal(ground.at(...q(160,-1.31)),null)
  // The two lanes pass either side of the existing planters and follow
  // the bend of the shore. Walking straight through the beds must fail.
  for(const [u,v] of [[145,1.62],[158,1.62],[171,2.11]]){
    assert.equal(ground.at(...q(u,v)),null,'crossed a built planter')
  }
  for(const lakeside of [false,true]){
    const route=(u:number)=>q(u,lakeside
      ?3.17+Math.min(.94,Math.max(0,u-165.2)*.085)
      :.04+Math.min(1,Math.max(0,u-165)*.2))
    let a=route(139)
    for(let i=1;i<=248;i++){
      const next=route(139+i*.17)
      const b=ground.move(a,next[0]-a[0],next[1]-a[1])
      const y=ground.at(...next)
      assert.ok(y!==null&&y>=.069&&Math.hypot(next[0]-b[0],next[1]-b[1])<.01,
        'under hall at '+[i,lakeside,y,...local(next)])
      a=next
    }
  }
  console.log('Hall lintel, side lights, map edge and walk',rays,'rays, 496 steps')
}
