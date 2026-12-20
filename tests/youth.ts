import assert from 'node:assert/strict'
import * as T from 'three'
import study from '../data/west-cafe.json'
import {frameView,views} from '../src/core/views'
import type {Plant} from '../src/world/planting'
import type {Campus,Point,Vec} from '../src/core/types'
import {frame} from '../src/model/api'
import {Batch,release} from '../src/model/batch'
import {canteen} from '../src/model/commons'
import {publicPlaces} from '../src/model/landscape'
import {dining,diningYaw,portals,radius} from '../src/model/youthPlan'
import {plazaUV} from '../src/world/youthPaving'
import {Grove} from '../src/world/grove'
import {apronLevel,displays,noticeRow,signBed,yellowCycles,youthBeds} from '../src/model/youthPlan'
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

export function checkYouth(data:Campus,ground:Ground,trees:Plant[]){
  checkHedgeVisits()
  for(const bed of youthBeds)assert.equal(ground.at(...q(bed.x,bed.v)),null)
  for(const u of [-37,-34,-29])assert.equal(ground.at(...q(u,signBed.v)),null)
  for(const a of displays){
    assert.equal(ground.at(...q((radius+.46)*Math.sin(a),(radius+.46)*Math.cos(a))),null)
  }
  const {u:line,first,pitch,total}=noticeRow
  for(let i=0;i<total;i++){
    const v=first+i*pitch
    assert.equal(ground.at(...q(line,v)),null,'panels')
    for(const du of [-1,1])assert.ok(ground.at(...q(line+du,v))!==null,'display aisle')
  }
  const cafe=data.buildings.find(b=>b.id==='w599571305')!
  const walk=(a:Point,b:Point)=>{
    for(const [x,z] of [[a,b],[b,a]]){
      const end=ground.move(x,z[0]-x[0],z[1]-x[1])
      assert.ok(Math.hypot(end[0]-z[0],end[1]-z[1])<.01,'flag route '+local(end))
    }
  }
  for(const u of [line-1,line+1,-49.31])walk(q(u,30),q(u,74))
  // Keep the first display clear of the turn towards the southern exit.
  // Same curve and offsets as via-youth in scripts/geo/audit.py.
  for(const s of [-1,0,1]){
    walk([-615+s*.72151,358-s*.58816],[-610+s*.82732,362-s*.50351])
  }
  walk(q(-58,22),q(-23,22))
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
    let label:Vec[]=[]
    batch.sign=(text,xyz,w,h,yaw)=>{
      if(text!=='西\n园\n一\n餐\n厅')return
      const face=frame([xyz[0],xyz[2]],yaw)
      label=[]
      for(let i=-2;i<=2;i++)for(let j=-4;j<=4;j++)for(const k of [-1,0,1])
        label.push(face.p(k*w*.27,xyz[1]+(i+j*.071)*h/5,0))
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
    const walkable=group.children.filter(o=>['stone','paving','youthPaving','plaster-instances'].includes(o.name))
    const tiles=group.children.find(o=>o.name==='youthPaving') as T.Mesh
    const {position,uv:coords}=tiles.geometry.attributes
    for(let i=0;i<position.count;i++){
      assert.equal(position.getX(i),coords.getX(i))
      assert.equal(position.getZ(i),coords.getY(i))
    }
    const atlasUV=plazaUV()
    for(const u of [-11.08,0,11.08])for(let i=0;i<16;i++){
      const uv=new T.Vector2(...q(u,28.24+i*4.81)).applyMatrix3(atlasUV)
      assert.ok(Math.abs(uv.x-u/11.08)<.00001&&Math.abs(uv.y-i*.5)<.00001,'drift in paving UV')
    }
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
    let apronCount=0
    for(let i=0;i<23;i++)for(let j=0;j<=4;j++){
      const u=-54.83+1.37*i,v=19.52+1.04*j
      if(ground.at(...q(u,v))===null)continue
      assert.equal(ground.at(...q(u,v)),apronLevel)
      sample(u,v)
      apronCount++
    }
    assert.ok(apronCount>100)
    for(const [u,v,turn] of yellowCycles){
      const pos=frame(q(u,v),diningYaw+turn)
      assert.equal(ground.at(...pos.q(0,0)),null,'parked cycle')
      // Probe the bottom segment of each 10 or 18 sided wheel.
      for(const z of [-.527,.527]){
        ray.set(new T.Vector3(...pos.p(0,apronLevel+.09,z)),down)
        const hits=ray.intersectObject(group,true)
        assert.ok(hits.some(a=>a.object.name==='youthPaving'&&Math.abs(a.point.y-apronLevel)<.001))
        assert.ok(hits.some(a=>a.object.name==='metal-instances'&&Math.abs(a.point.y-apronLevel)<.008),
          'wheel gap '+JSON.stringify(hits.slice(0,12).map(h=>[h.object.name,h.point.y])))
      }
    }
    assert.equal(label.length,135)
    const narrow=frameView('westCafe',.46)!
    for(const view of [views.westCafePhoto,narrow]){
      const eye=new T.Vector3(...view.eye)
      for(const pt of label){
        const direction=new T.Vector3(...pt).sub(eye)
        ray.far=direction.length()-.005
        ray.set(eye,direction.normalize())
        const obstacle=ray.intersectObjects(group.children,false)[0]
        assert.ok(!obstacle,'letter occluded by '+obstacle?.object.name+' at '+pt[1])
      }
    }
    // A clear line through the building geometry alone can still pass
    // through a canopy. Keep the full inscription away from the tree row.
    const [ex,,ez]=narrow.eye
    const nearby=trees.filter(([x,z])=>Math.hypot(x-ex,z-ez)<64)
    for(const [u,,v] of label){
      const dx=u-ex,dz=v-ez
      for(const [x,z,h] of nearby){
        const t=((x-ex)*dx+(z-ez)*dz)/(dx*dx+dz*dz)
        if(t>0&&t<1)assert.ok(Math.hypot(x-ex-t*dx,z-ez-t*dz)>.4*h,'tree in front of cafe lettering')
      }
    }
    for(const ratio of [.38,.46,.6,.94,1.09]){
      const view=frameView('westCafe',ratio)!
      const camera=new T.PerspectiveCamera(view.fov,ratio,.05,500)
      camera.position.set(...view.eye)
      camera.lookAt(...view.aim)
      camera.updateMatrixWorld()
      for(const pt of label){
        const {x,y,z}=new T.Vector3(...pt).project(camera)
        assert.ok(Math.abs(x)<.85&&Math.abs(y)<.7&&Math.abs(z)<1,'cafe inscription cropped at '+ratio)
      }
    }
    ray.far=Infinity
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

/** The youth-plaza and east-gate visits alternate between two distant
 * beds. Never format a whole Three.js scene graph in a failed assertion. */
export function checkHedgeVisits(){
  const atlas=new T.Texture(),groundMap=new T.Texture()
  const grove=new Grove({groundMap,env:{}} as unknown as Materials,[],()=>0)
  Object.assign(grove,{state:'ready',leafAtlas:atlas})
  const camera=new T.PerspectiveCamera(53,1.5,.1,1100)
  const visit=(eye:Vec,place:string,fast=false)=>{
    camera.position.fromArray(eye)
    grove.tick(camera,'medium',fast,()=>{})
    const hedges=grove.root.children
    assert.equal(hedges.length,place?1:0)
    if(!place)return
    assert.ok(hedges[0].name.startsWith(place),'visible hedge at '+place+' is '+hedges[0].name)
    return hedges[0] as T.Mesh<T.BufferGeometry,T.ShaderMaterial>
  }
  const watch=(eye:Vec,place:string,min:number,max:number)=>{
    const mesh=visit(eye,place)!
    let released=0
    mesh.geometry.addEventListener('dispose',()=>released++)
    mesh.material.addEventListener('dispose',()=>released++)
    const shoots=mesh.geometry.index!.count/6
    assert.ok(shoots>min&&shoots<max,place+' sprays '+shoots)
    return {mesh,shoots,disposed:()=>assert.equal(released,2)}
  }
  const a=watch(views.gate.eye,'东大门',5100,23100)
  assert.ok(visit(views.eastPortal.eye,'东大门')===a.mesh)
  const b=watch(views.youthWalk.eye,'青春广场',3500,11100)
  a.disposed()
  assert.ok(visit(views.westCafePhoto.eye,'青春广场')===b.mesh)
  assert.ok(visit(views.westCafe.eye,'青春广场',true)===b.mesh)
  assert.equal(grove.root.visible,false)
  assert.ok(visit(views.westCafe.eye,'青春广场')===b.mesh)
  assert.equal(grove.root.visible,true)
  const c=watch(views.gate.eye,'东大门',5100,23100)
  b.disposed()
  assert.ok(c.mesh!==a.mesh&&c.shoots===a.shoots)
  const d=watch(views.youthWalk.eye,'青春广场',3500,11100)
  c.disposed()
  assert.ok(d.mesh!==b.mesh&&d.shoots===b.shoots)
  visit(views.overview.eye,'')
  d.disposed()
  console.log('Youth and entrance hedges',b.shoots,a.shoots,'sprays, released and rebuilt')
  atlas.dispose();groundMap.dispose()
}
