import assert from 'node:assert/strict'
import type {Campus,Point,Vec} from '../src/core/types'
import {gradeAt,slopeArea} from '../src/core/grades'
import {signedArea,Triangles} from '../src/core/geometry'
import {inside} from '../src/core/polygon'
import {lakeLevel} from '../src/core/elevation'
import {riverSite,firstPost,coping,crossPoint,along,type Section} from '../src/model/riverPlan'
import {riverMeshes} from '../src/model/riverSurface'
import {riverRailing} from '../src/model/riverRail'
import {frame,type Model} from '../src/model/api'
import {catalog} from '../src/navigation/places'
import {riverBulbs,riverside} from '../src/model/riverGarden'
import garden from '../data/river-garden.json'
import {plantRoots,type Plant} from '../src/world/planting'
import type {Ground} from '../src/navigation/ground'

const flat=(a:Vec):Point=>[a[0],a[2]]
const distance=(a:Point,b:Point)=>Math.hypot(a[0]-b[0],a[1]-b[1])
const path=(r:Section):Point=>[(r.points[4][0]+r.points[5][0])/2,(r.points[4][2]+r.points[5][2])/2]

function checkRiverside(data:Campus,ground:Ground,trees:Plant[]){
  const roots=plantRoots(data)
  const {walkable}=riverSite(data)
  const wet=data.areas.find(a=>a.id==='w291753949')!.channel!
  for(const [x,z,h,k] of garden.trees){
    assert(trees.some(a=>a[0]===x&&a[1]===z&&a[2]===h&&a[3]===k))
    assert.equal(ground.at(x,z),null)
    assert.equal(roots(x,z),gradeAt(walkable,x,z))
    assert(roots(x,z)>-.68&&roots(x,z)<.13)
  }
  for(const [x,z] of garden.beds)assert.equal(ground.at(x,z),null)
  for(const [x,z,yaw] of [...garden.lamps,...garden.benches,...garden.markers]){
    assert.equal(ground.at(x,z),null)
    const f=frame([x,z],yaw)
    for(const u of [-.815,0,.815])assert(ground.at(...f.q(u,.738))!==null)
  }
  // Check the luminous parts of both versions against the actual source
  // positions used for halos and canopy shading.
  for(const detail of [false,true]){
    const lights=riverBulbs(data)
    const m:Pick<Model,'box'|'beam'|'quad'|'cylinder'>={
      box(){},beam(){},quad(){},
      cylinder(p,_r,_h,_c,key){
        if(key!=='lit')return
        const i=lights.findIndex(b=>Math.hypot(b[0]-p[0],b[1]-p[1],b[2]-p[2])<.0001)
        assert(i>=0)
        lights.splice(i,1)
      }
    }
    riverside(m as Model,data,detail)
    assert.equal(lights.length,0)
  }
  const entry=catalog(data).find(p=>p.id==='w291753949')!
  assert(inside(entry.point,[wet]),'river label not over water')
  const a=entry.walk!,b=entry.look!
  const end=ground.move(a,b[0]-a[0],b[1]-a[1])
  assert(distance(end,b)<.001)
  assert(Math.abs(ground.at(...a)!+.812)<.001)
  assert(Math.abs(ground.at(...b)!+.816)<.001)
}

export function checkRiver(data:Campus,ground:Ground,trees:Plant[]){
  checkRiverside(data,ground,trees)
  const area=data.areas.find(a=>a.id==='w291753949')!
  const [rim]=area.plan,wet=area.channel!
  assert.equal(wet.length,rim.length)
  const {banks,walkable}=riverSite(data)
  assert.equal(banks.length,2)
  const {stone,lawn}=riverMeshes(data)
  let total=0,faces=0,checked=0,routes=0,length=0
  for(const mesh of [stone,lawn]){
    const p=mesh.positions,ix=mesh.indices
    const point=(k:number):Vec=>p.slice(3*ix[k],3*ix[k]+3) as Vec
    for(let i=0;i<ix.length;i+=3){
      const a=point(i),b=point(i+1),c=point(i+2)
      const area2=-slopeArea(a,b,c)
      assert(area2>=0,'reversed bank triangle')
      total+=area2/2;faces++
      if(area2<.000001)continue
      const x=(a[0]+b[0]+c[0])/3,z=(a[2]+b[2]+c[2])/3
      assert(inside([x,z],area.plan)&&!inside([x,z],[wet]),'bank outside original margin')
      const h=gradeAt(walkable,x,z)
      if(h!==undefined){
        checked++
        assert(Math.abs(h-(a[1]+b[1]+c[1])/3)<.000001,'grade differs from visible slope')
      }
    }
  }
  assert(checked>5000&&faces<12500)
  assert(Math.abs(total-(signedArea(wet)-signedArea(rim)))<.0001,'missing or overlapping bank')
  const open=new Triangles()
  open.face([wet],lakeLevel,0)
  let surface=0
  for(let k=0;k<open.indices.length;k+=3){
    const [a,b,c]=open.indices.slice(k,k+3).map(i=>wet[i])
    surface+=Math.abs((b[0]-a[0])*(c[1]-a[1])-(c[0]-a[0])*(b[1]-a[1]))/2
  }
  assert(Math.abs(surface+signedArea(wet))<.00001)
  let posts=0
  for(const {rows,walk} of banks){
    const {lane}=walk
    // Stakes land inside the actual cap on both banks. Keep the whole
    // path clear even at corners, not just the exact station centres.
    for(const [j,r] of lane.entries()){
      const socket=along(walk,walk.marks[j])
      assert(distance(socket.p,crossPoint(r,5.42))<1e-7)
      assert.equal(r.points[5][1],coping)
      assert.equal(r.points[6][1],coping)
    }
    for(const [j,post] of walk.posts.entries()){
      const s=firstPost+walk.pitch*j
      const aligned=along(walk,s,4.76)
      assert.equal(ground.at(...post.p),null)
      assert(ground.at(...aligned.p)!==null,'lost clearance along river posts')
      if(j)assert(Math.abs(distance(walk.posts[j-1].p,post.p)-2.21)<.07)
      posts++
    }
    for(const r of rows){
      assert.equal(r.points[0][1],0)
      assert.equal(r.points[9][1],lakeLevel)
    }
    assert(lane.length>20)
    for(const r of lane){
      assert.equal(ground.at(...flat(r.points[8])),null,'access to submerged slope')
      let at=flat(r.points[0])
      const mid=path(r)
      // Walk down all the way from the field, including the join at the
      // old polygon. Test the collision limit separately from the mesh.
      const dx=mid[0]-at[0],dz=mid[1]-at[1]
      at=ground.move(at,dx,dz)
      assert(distance(at,mid)<.002,'closed bank access '+mid)
      const tip=flat(r.points[9])
      const end=ground.move(at,tip[0]-at[0],tip[1]-at[1])
      assert(distance(end,tip)>1.8,'walk into water')
    }
    for(const direction of [lane,lane.slice().reverse()]){
      let prev=path(direction[0]),run=0
      for(const r of direction.slice(1)){
        const next=path(r),len=distance(prev,next)
        const dx=next[0]-prev[0],dz=next[1]-prev[1]
        for(let j=0;j<=Math.ceil(len*10);j++){
          const f=j/Math.ceil(len*10)
          const y=ground.at(prev[0]+dx*f,prev[1]+dz*f)
          assert(y!==null&&Math.abs(y+.815)<.006,'blocked riverside walk '+prev)
          routes++
        }
        const target=ground.move(prev,dx,dz)
        assert(distance(target,next)<.002)
        run+=len;prev=next
      }
      assert(run>120)
      length+=run/2
    }
  }
  assert.equal(posts,120)
  // Check the true rope geometry at the holes on both sides of a post.
  // Test the middle of each span too, so a missing section or a straight
  // substitute for the lower cable cannot pass unnoticed.
  const sockets:Vec[]=[],lines:Vec[][]=[]
  const fixture:Pick<Model,'box'|'beam'|'quad'>={
    box(p,size,c,yaw,surface){
      if(surface!=='metal')return
      const f=frame(flat(p),yaw??0)
      for(const sign of [-1,1])sockets.push(f.p(sign*(size[0]/2-.013),p[1],0))
    },
    beam(a,b){lines.push([a,b])},
    quad(){assert.fail('unexpected face in the detailed rope run')}
  }
  riverRailing(fixture,data,true)
  assert.equal(sockets.length,posts*4)
  const dist=(a:Vec,b:Vec)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2])
  const take=(p:Vec)=>{
    const n=sockets.findIndex(s=>dist(s,p)<.00001)
    assert(n>=0,'rope end not inside ferrule')
    sockets.splice(n,1)
  }
  assert.equal(lines.length,(posts-2)*12)
  for(let i=0;i<lines.length;i+=6){
    const a=lines[i][0],b=lines[i+5][1]
    take(a);take(b)
    const sag=a[1]-lines[i+3][0][1]
    assert(sag>.11&&sag<.18&&a[1]===b[1])
    for(let k=i;k<i+5;k++)assert(dist(lines[k][1],lines[k+1][0])<1e-8)
  }
  assert.equal(sockets.length,8,'two free ends on each shore, two ropes')
  console.log('Jiang’an river',posts,'bollards',faces,'triangles',total.toFixed(2),'m² of bank,',
    checked,'heights, both ways',routes,'samples on',length.toFixed(1),'m of walks')
}
