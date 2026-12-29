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
