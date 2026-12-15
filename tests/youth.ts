import assert from 'node:assert/strict'
import * as T from 'three'
import study from '../data/west-cafe.json'
import {views} from '../src/core/views'
import type {Campus,Point,Vec} from '../src/core/types'
import {frame} from '../src/model/api'
import {Batch,release} from '../src/model/batch'
import {canteen} from '../src/model/commons'
import {publicPlaces} from '../src/model/landscape'
import {dining,portals,radius} from '../src/model/youthPlan'
import type {Ground} from '../src/navigation/ground'
import type {Materials} from '../src/world/materials'

const {p,q,local}=dining
function uv([x,,z]:Vec){return local([x,z])}
function project(marks:Record<string,Vec>,joints:Vec[],pillars:Vec[],sides:Vec[]){
  const {eye,aim,fov}=views.westCafePhoto,[w,h]=study.viewport
  const camera=new T.PerspectiveCamera(fov,w/h,.05,500)
  camera.position.set(...eye)
  camera.lookAt(...aim)
  camera.updateMatrixWorld()
  const dist=(pt:Vec,[x,y]:number[])=>{
    const v=new T.Vector3(...pt).project(camera)
    return Math.hypot((v.x+1)*w/2-x,(1-v.y)*h/2-y)
  }
  const horizontal=(a:Vec,b:Vec)=>uv(a)[0]-uv(b)[0]
  const adjacent=(a:Vec,b:Vec)=>Math.abs(uv(a)[0])-Math.abs(uv(b)[0])
  const bars=joints.sort(adjacent).slice(0,14).sort(horizontal)
  assert.equal(bars.length,14)
  assert.equal(pillars.length,4)
  const d=[...Object.entries(study.center).map(([k,xy])=>dist(marks[k],xy)),
    ...study.joints.map((xy,i)=>dist(bars[i],xy)),...study.portal.map((xy,i)=>dist(pillars[i],xy))]
  const mean=d.reduce((s,x)=>s+x,0)/d.length,max=Math.max(...d)
  const side=[dist(marks.first,study.side.first),dist(marks.last,study.side.last),
    dist(marks.wall,study.side.wall),dist(marks.left,study.side.farCanopies[0]),dist(marks.right,study.side.farCanopies[1]),
    ...study.side.flanking.map((xy,i)=>dist(sides.sort(horizontal)[i],xy))]
  assert.ok(mean<6&&max<12,'cafe front projections '+d.map(x=>x.toFixed(2)))
  assert.ok(Math.max(...side)<26,'cafe edge '+side)
  return d.length+' marks '+mean.toFixed(2)+'/'+max.toFixed(2)+' px, edge '+side.map(x=>x.toFixed(1)).join('/')
}

export function checkYouth(data:Campus,ground:Ground){
  const cafe=data.buildings.find(b=>b.id==='w599571305')!
  const walk=(a:Point,b:Point)=>{
    for(const [x,z] of [[a,b],[b,a]]){
      const end=ground.move(x,z[0]-x[0],z[1]-x[1])
      assert.ok(Math.hypot(end[0]-z[0],end[1]-z[1])<.01,'flag route '+local(end))
    }
  }
  for(const side of [-1,1]){
    for(const x of [3.9,4.65,5.4])walk(q(side*x,28),q(side*x,103))
    assert.equal(ground.at(...q(side*16.1,67.65)),null,'bench')
    assert.equal(ground.at(...q(side*10.84,35.3)),null,'flower bed')
  }
  for(const v of [29.5,49.44,78.49,95.4])walk(q(-7.4,v),q(7.4,v))
  assert.equal(ground.at(...q(.68,69.15)),null,'flag')
  for(const a of portals){
    const at=(r:number)=>q(r*Math.sin(a),r*Math.cos(a))
    assert.equal(ground.at(...at(radius+.46)),null,'walk through door')
    assert.equal(ground.at(...at(radius+.86)),.212,'entry tread')
  }
  for(const detail of [false,true]){
    const mat=new T.MeshBasicMaterial({side:T.DoubleSide})
    const batch=new Batch({use:()=>mat,floor:()=>mat} as unknown as Materials)
    const box=batch.box.bind(batch),prism=batch.prism.bind(batch),quad=batch.quad.bind(batch)
    const marks:Record<string,Vec>={},pillars:Vec[]=[],joints:Vec[]=[],sides:Vec[]=[]
    batch.sign=(text,xyz,_,h)=>{
      if(text!=='西\n园\n一\n餐\n厅')return
      marks.first=[xyz[0],xyz[1]+.4*h,xyz[2]]
      marks.last=[xyz[0],xyz[1]-.4*h,xyz[2]]
    }
    batch.prism=(plan,y,h,c,s)=>{
      const near=plan[0].reduce((a,b)=>local(a)[1]>local(b)[1]?a:b)
      const v=local(near)[1]
      if(v>26.4&&v<26.7&&y>11.42&&y<11.49)marks.eave=p(0,y+h,v)
      if(y===.01&&v>26.6)marks.step=p(0,.07,v)
      prism(plan,y,h,c,s)
    }
    batch.quad=(a,b,c,d,t,s)=>{
      if(s==='cafeGlass'&&uv(a)[0]<0&&uv(b)[0]>0&&c[1]>10)marks.soffit=p(0,c[1],uv(c)[1])
      quad(a,b,c,d,t,s)
    }
    batch.box=(xyz,size,c,yaw,s)=>{
      const [u,v]=uv(xyz),[w,h,d]=size,y=xyz[1]
      const f=frame([xyz[0],xyz[2]],yaw!)
      if(w===.114&&h===.105&&y>9&&y<9.3)joints.push(xyz)
      if(w===.397&&v>25&&Math.abs(u)<3){
        const x=Math.sign(u)*w/2
        pillars[u<0?0:1]=f.p(x,y+h/2,d/2)
        pillars[u<0?2:3]=f.p(x,y-h/2,d/2)
      }
      if(w===5.27&&v>27)marks.canopy=f.p(0,y+h/2,d/2)
      if(w===5.27&&Math.abs(u)>18)marks[u<0?'left':'right']=f.p(0,y+h/2,d/2)
      if(y===16.63&&u< -27)marks.wall=f.p(-w/2,y+h/2,d/2)
      if(w===5.26&&Math.abs(u)>8&&Math.abs(u)<12)sides.push(f.p(0,.36,d/2))
      box(xyz,size,c,yaw,s)
    }
    canteen(batch,cafe,detail)
    publicPlaces(batch,data,detail,'youth')
    const group=batch.build(cafe.id)
    group.updateMatrixWorld(true)
    const ray=new T.Raycaster(),down=new T.Vector3(0,-1,0)
    const walkable=group.children.filter(o=>['stone','paving','plaster-instances'].includes(o.name))
    let n=0,stairs=0
    function sample(u:number,v:number){
      const expected=ground.at(...q(u,v))
      assert.ok(expected!==null,'blocked at '+[u,v])
      ray.set(new T.Vector3(...p(u,1,v)),down)
      const hit=ray.intersectObjects(walkable,false)[0]
      assert.ok(hit&&Math.abs(hit.point.y-expected)<.001,'paving '+[u,v,expected,hit?.point.y])
      n++
    }
    for(const u of [-5.14,0,4.65]){
      for(let i=0;i<=152;i++){
        const v=26.84+i*.5
        if(!u&&Math.abs(v-69.15)<2.1)continue
        sample(u,v)
      }
      for(let j=0;j<16;j++){
        const v=28.24+4.81*j
        if(u||Math.abs(v-69.15)>2.1)sample(u,v)
      }
    }
    for(let i=-40;i<=40;i++){
      const a=i*.027
      for(const r of [radius+.54,radius+.83]){
        const u=r*Math.sin(a),v=r*Math.cos(a)
        if(ground.at(...q(u,v))!==null){sample(u,v);stairs++}
      }
    }
    assert.ok(stairs>=85)
    const glass=group.children.find(o=>o.name==='cafeGlass')
    assert.equal(!!glass,detail)
    if(glass){
      assert.equal(glass.castShadow,false)
      const inside=group.children.filter(o=>o.name.startsWith('hall'))
      for(const a of portals){
        const origin=new T.Vector3(...p(33*Math.sin(a),2.17,33*Math.cos(a)))
        ray.set(origin,new T.Vector3(...p(0,2.17,0)).sub(origin).normalize())
        const hit=ray.intersectObject(glass,false)
        const back=ray.intersectObjects(inside,false)[0]
        assert.ok(hit.length&&hit.every(k=>Math.abs(k.distance-7.22)<.02),'overlapping door leaves')
        assert.ok(back&&back.distance>hit[0].distance+1.2,'no depth behind portal')
      }
    }
    console.log('Youth plaza',n,'rays',stairs,'on steps',detail?project(marks,joints,pillars,sides):'far')
    release(group)
    mat.dispose()
  }
}
