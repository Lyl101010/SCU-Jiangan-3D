import assert from 'node:assert/strict'
import * as T from 'three'
import control from '../data/arena-wing.json'
import study from '../data/arena.json'
import {views} from '../src/core/views'
import {frame} from '../src/model/api'
import {wingClearance,wingReport} from './arenaWing'
import {OrbitWalls} from '../src/navigation/orbitWalls'
import {arena} from '../src/model/arena'
import {stadium,gymApproach,stairPost,wingBottom} from '../src/model/arenaPlan'
import {Batch,release} from '../src/model/batch'
import type {Campus,Point,Vec} from '../src/core/types'
import type {Materials} from '../src/world/materials'
import type {Ground} from '../src/navigation/ground'

const {p,q,local}=stadium

// Read the elevations, post faces, stair landings and roof tip from the
// primitives sent to Batch. Do not use the spreadsheet of inferred levels.
function report(posts:Point[],levels:Record<string,number>,landings:Vec[],parts:Vec[][],highest:number){
  const view=views.gymPhoto,[w,h]=study.viewport
  const eye=new T.PerspectiveCamera(view.fov,w/h,.1,720)
  eye.position.set(...view.eye)
  eye.lookAt(...view.aim)
  eye.updateMatrixWorld()
  const pixel=(pt:Vec):Point=>{
    const v=new T.Vector3(...pt).project(eye)
    return [(v.x+1)*w/2,(1-v.y)*h/2]
  }
  const error=(pt:Vec,[x,y]:number[])=>{
    const [u,v]=pixel(pt)
    return Math.hypot(u-x,v-y)
  }
  const exclude=study.exclude as Record<string,number[]>
  assert.equal(posts.length,5)
  posts.sort((a,b)=>local(a)[0]-local(b)[0])
  const distances:number[]=[]
  for(const [key,row] of Object.entries(study.posts)){
    for(const [i,pix] of row.entries()){
      if(exclude[key]?.includes(i))continue
      const [x,z]=posts[i]
      distances.push(error([x,levels[key],z],pix))
    }
  }
  assert.equal(distances.length,30)
  const mean=distances.reduce((x,y)=>x+y,0)/distances.length,max=Math.max(...distances)
  assert(mean<3.4&&max<6.2,'arena face error '+mean+' / '+max)
  assert.equal(landings.length,12)
  landings.sort((a,b)=>a[1]-b[1]||local([a[0],a[2]])[0]-local([b[0],b[2]])[0])
  const controls=[control.stairs.outside,control.stairs.start,control.stairs.end]
  const stairs=landings.map((pt,i)=>error(pt,controls[i%3][Math.floor(i/3)]))
  assert(Math.max(...stairs)<3,'arena stairs '+stairs)
  const [roof,lip,face,foot]=parts
  return '30 pts '+mean.toFixed(2)+'/'+max.toFixed(2)+' px, stairs '+stairs.map(x=>x.toFixed(1)).join(' ')+
    ' wing '+wingReport(roof,lip,face,foot,pixel,highest)
}

export function checkArena(data:Campus,ground:Ground){
  const building=data.buildings.find(b=>b.kind==='arena')!
  assert.equal(building.id,'w573621755')
  function pass(a:Point,b:Point){
    for(const [from,to] of [[a,b],[b,a]]){
      const end=ground.move(from,to[0]-from[0],to[1]-from[1])
      assert(Math.hypot(end[0]-to[0],end[1]-to[1])<.011,'blocked arena route '+local(end))
    }
  }
  pass(gymApproach,q(4.05,47.54))
  pass(q(-4.1,64.9),q(-4.1,47.54))
  pass(q(-56,29.36),q(-32.98,29.36))
  pass(q(-38.5,23.2),q(-38.5,46))
  pass(q(-30.3,32.4),q(-30.3,44))
  // The old square post is now an oblique blade with an open aisle on each side.
  pass(q(-51.2,40),q(-46.1,40))
  pass(q(-51.2,39.4),q(-50.25,41.1))
  pass(q(-47.7,39),q(-42,45))
  const aisle=q(-52.5,41),across=q(-48.5,46)
  assert.ok(ground.at(...aisle)!==null&&ground.at(...across)!==null)
  for(const [a,b] of [[aisle,across],[across,aisle]]){
    const stop=ground.move(a,b[0]-a[0],b[1]-a[1])
    assert.ok(Math.hypot(stop[0]-b[0],stop[1]-b[1])>1,'diagonal through oblique pier')
  }
  for(const [x,z] of [[-50.8,44.6],[-38,21.3],[-38,12.7],[-.67,49],[.36,46.1],[1.54,50.25],[7.26,50.39]]){
    assert.equal(ground.at(...q(x,z)),null,'arena obstruction '+x+','+z)
  }
  const walls=new OrbitWalls(data)
  for(const detail of [false,true]){
    const mat=new T.MeshBasicMaterial({side:T.DoubleSide})
    const batch=new Batch({use:()=>mat,floor:()=>mat} as unknown as Materials)
    const box=batch.box.bind(batch),prism=batch.prism.bind(batch),quad=batch.quad.bind(batch)
    const levels:Record<string,number>={}
    const roof:Vec[]=[],lip:Vec[]=[],face:Vec[]=[],foot:Vec[]=[]
    const posts:Point[]=[],landings:Vec[]=[]
    batch.box=(xyz,size,c,yaw,s)=>{
      const [x,y,z]=xyz,[u,v]=local([x,z]),[w,h,d]=size
      if(w===.64&&d===1.06&&h>17&&v>37){
        posts.push(frame([x,z],yaw!).q(0,d/2))
        levels.base=y-h/2
      }
      if(Math.abs(d-5.35)<.001&&h===.314&&u< -35){
        landings.push(p(u-w/2,y+h/2,v+d/2))
        if(u< -43)landings.push(p(u+w/2,y+h/2,v+d/2))
      }
      box(xyz,size,c,yaw,s)
    }
    batch.prism=(plan,y,h,c,s)=>{
      if(plan[0].length>44){
        if(s==='darkGlass')levels.lintel=y+h
        if(s==='metal'&&y>3&&y<4)levels.balcony=y+h
        if(s==='metal'&&y>5&&y<6)levels.upper=y+h
        if(s==='roof')levels.roof=y
        if(plan.length===2&&h>1)levels.beam=y
        if(plan.length===2&&h<1)levels.crown=y+h
      }
      prism(plan,y,h,c,s)
    }
    batch.quad=(a,b,c,d,t,s)=>{
      if(s==='roof')roof.push(a)
      const span=(x:Vec,y:Vec)=>Math.hypot(x[0]-y[0],x[2]-y[2])
      // Three broad underside panels, not the tall narrow strips on the edge.
      if(s==='metal'&&a[1]>19&&b[1]>19&&span(a,c)>30&&span(b,c)>8)lip.push(d)
      if(a[2]+8<b[2]&&Math.abs(a[0]-b[0])<1e-4&&a[0]>433&&a[2]< -161){
        if(s==='metal'&&c[1]-a[1]>15)face.push(a,b,c,d)
        if(s==='stone'&&c[1]-a[1]>2)foot.push(a,b,c,d)
      }
      if(s==='darkGlass'&&a[1]>10&&a[1]<12)levels.clerestory=(a[1]+c[1])/2
      quad(a,b,c,d,t,s)
    }
    batch.sign=()=>{}
    arena(batch,building,detail)
    const group=batch.build(building.id)
    group.updateMatrixWorld(true)
    const [u,v]=stairPost
    const rayOut=new T.Raycaster(new T.Vector3(...p(u,1,v+.36)),
      new T.Vector3(...p(u,1,v)).sub(new T.Vector3(...p(u,1,v+.36))).normalize())
    const metal=group.children.filter(o=>o.name==='metal-instances')
    for(let i=0;i<30;i++){
      rayOut.ray.origin.y=.2+(wingBottom(u,v)-.38)*i/29
      const hit=rayOut.intersectObjects(metal,false)[0]
      assert(hit&&hit.distance<.3,'discontinuous stair post '+rayOut.ray.origin.y)
    }
    const targets=group.children.filter(o=>o.name==='paving')
    const ray=new T.Raycaster(),down=new T.Vector3(0,-1,0)
    let n=0
    function checkLevel(u:number,v:number){
      const level=ground.at(...q(u,v))
      ray.set(new T.Vector3(...p(u,2,v)),down)
      const hit=ray.intersectObjects(targets,false)[0]
      assert.ok(hit&&level!==null&&Math.abs(hit.point.y-level)<.002,'arena floor '+u+'/'+v)
      n++
    }
    for(let i=0;i<=34;i++)for(let j=0;j<=12;j++)checkLevel(-51+i*.5,26+j*.5)
    for(let i=0;i<=19;i++)for(let j=0;j<=4;j++)checkLevel(-30.6+i*.2,37.21+.279*j)
    console.log('Arena',detail?'near':'far',n,'floor samples',report(posts,levels,landings,[roof,lip,face,foot],building.height))
    wingClearance(group,walls)
    release(group)
    mat.dispose()
  }
}
