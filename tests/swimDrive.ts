import assert from 'node:assert/strict'
import * as T from 'three'
import study from '../data/aquatic.json'
import west from '../data/aquatic-west.json'
import type {Ground} from '../src/navigation/ground'
import type {Campus,Point,Vec} from '../src/core/types'
import {Triangles,signedArea,inside} from '../src/core/geometry'
import {pavingLevel} from '../src/core/elevation'
import {asphaltEdge,driveEdge,poolStreetLevel,serviceLane,swimDrive} from '../src/model/swimDrive'
import {swimFrame,floor,lawn} from '../src/model/swimPlan'
import {swimStreet} from '../src/model/swimSite'

const {q,p}=swimFrame
const {right,left,top,corner,lip,planting}=serviceLane
type Ref=typeof study.summer|typeof study.opening

/** Measure 2D offsets with the original cameras. Never refit to the mesh. */
export function checkSwimStreet(data:Campus,ground:Ground,pixel:(ref:Ref,p:Vec)=>Point){
  const grade=pavingLevel.plaza
  for(const id of ['summer','opening'] as const){
    const image=study[id],obs=west[id]
    const dist=(a:Vec,b:Vec,list:number[][])=>{
      const [x,y]=pixel(image,a),[u,v]=pixel(image,b)
      return Math.max(...list.map(([i,j])=>Math.abs((i-x)*(v-y)-(j-y)*(u-x))/Math.hypot(x-u,y-v)))
    }
    const pt=pixel(image,p(right,top,corner))
    const delta=Math.hypot(pt[0]-obs.corner[0],pt[1]-obs.corner[1])
    const t=dist(p(right,top,-24),p(right,top,corner),obs.right)
    const b=dist(p(left,grade,-25),p(left,grade,30),obs.left)
    const seam=dist(p(right,grade,corner),p(asphaltEdge(39),grade,39),obs.seam)
    console.log('Swim drive',id,'right / left / corner / seam px',[t,b,delta,seam].map(x=>x.toFixed(2)))
    assert.ok(t<5.5&&b<5&&delta<10&&seam<(id==='summer'?18:10))
  }
  const apron=data.areas.find(a=>a.id==='swim-apron')!.plan
  const slabs=new Triangles(),road=new Triangles(),grass=new Triangles()
  swimDrive(apron,slabs,road,grass)
  const area=(g:Triangles)=>{
    let sum=0
    const {indices,positions}=g
    for(let i=0;i<indices.length;i+=3){
      const tri=indices.slice(i,i+3).map((j):Point=>[positions[3*j],positions[3*j+2]])
      const a=-signedArea(tri)
      assert(a>0,'Road with a downward or empty face')
      const centre=tri.reduce(([x,z],[a,b]):Point=>[x+a/3,z+b/3],[0,0])
      assert(inside(centre,apron),'Outside the sports plaza or inside the building')
      sum+=a
    }
    return sum
  }
  const original=apron.reduce((s,r,i)=>s+(i?-1:1)*Math.abs(signedArea(r)),0)
  const patches=[slabs,road,grass].map(area)
  const {street,bed}=swimStreet(apron)
  assert(Math.abs(Math.abs(signedArea(street))-patches[1])<.00001)
  assert(Math.abs(Math.abs(signedArea(bed))-patches[2])<.00001)
  assert(Math.abs(original-patches.reduce((a,b)=>a+b))<.00001)
  console.log('Swim plaza m²',original.toFixed(2),'stone, asphalt, verge',patches.map(a=>a.toFixed(2)))
  const mat=new T.MeshBasicMaterial()
  const meshes=[slabs,road,grass].map(g=>new T.Mesh(g.bake(),mat))
  const ray=new T.Raycaster(),down=new T.Vector3(0,-1,0)
  let samples=0
  for(let v=-47.03;v<50;v+=.49){
    const finish=asphaltEdge(v)
    const edge=(u:number,index:number)=>{
      assert.equal(inside(q(u,v),[street]),index===1,'road disagrees with 2D map')
      assert.equal(inside(q(u,v),[bed]),index===2,'grass disagrees with 2D map')
      ray.set(new T.Vector3(...p(u,.25,v)),down)
      const hits=ray.intersectObjects(meshes)
      assert.equal(hits.length,1,'Gap or overlap '+u+' '+v)
      assert(hits[0].object===meshes[index]&&Math.abs(hits[0].point.y-grade)<.0001)
      samples++
    }
    edge(finish+.03,0)
    edge(finish-.03,1)
    edge(left+.03,1)
    edge(left-.03,0)
    edge(planting[1]-.12,v>planting[2]&&v<planting[3]?2:0)
  }
  for(const m of meshes)m.geometry.dispose()
  mat.dispose()
  for(const u of [left+.49,(left+right)/2,right-.92]){
    for(const sign of [1,-1]){
      const start=q(u,-47*sign),end=q(u,49*sign)
      const reached=ground.move(start,end[0]-start[0],end[1]-start[1])
      assert(Math.hypot(reached[0]-end[0],reached[1]-end[1])<.015,'Blocked pool roadway')
    }
  }
  console.log('Service road',samples,'edge samples and 6 traversals')
}

export function checkSwimKerbs(root:T.Group,ground:Ground){
  const pieces=root.children.filter(o=>o.name==='stone'||o.name==='paving')
  const ray=new T.Raycaster(),down=new T.Vector3(0,-1,0)
  let count=0,high=0
  const check=(u:number,v:number,y:number)=>{
    const walk=ground.at(...q(u,v))
    // The last stones reach the front bed. A foot can meet
    // their tops while the camera centre still stops short of the hedge.
    const stop=u>lawn[0]-.315&&v>lawn[2]&&v<lawn[3]
    assert.equal(walk,stop?null:y,'Wrong grade at '+u+' '+v)
    assert.equal(poolStreetLevel(...q(u,v)),y)
    ray.set(new T.Vector3(...p(u,.36,v)),down)
    const hit=ray.intersectObjects(pieces,false)[0]
    assert(hit,'missing walk surface '+u+' '+v)
    high=Math.max(high,Math.abs(hit.point.y-y))
    count++
  }
  for(let i=1;i<driveEdge.length;i++){
    const [x,z]=driveEdge[i-1],[s,t]=driveEdge[i]
    const n=Math.ceil(Math.hypot(x-s,z-t)/.272)
    for(let j=0;j<n;j++){
      const f=(j+.57)/n
      check(x+(s-x)*f+lip/2,z+(t-z)*f,top)
    }
  }
  for(let v=planting[2]+.3;v<planting[3]-.1;v+=.366)check(left-lip/2,v,top)
  for(let v=-29.71;v<29.9;v+=.283)check(right+.693,v,floor)
  assert(high<.001)
  console.log('Pool west kerbs',count,'rays, max m',high.toFixed(5))
}
