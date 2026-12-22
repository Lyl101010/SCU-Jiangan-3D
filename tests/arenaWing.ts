import assert from 'node:assert/strict'
import * as T from 'three'
import type {Point,Vec} from '../src/core/types'
import controls from '../data/arena-wing.json'
import {stadium} from '../src/model/arenaPlan'
import {OrbitWalls} from '../src/navigation/orbitWalls'

type Sample=Record<keyof typeof controls.matches,Vec>
type Side=Record<keyof typeof controls.edges,[Vec,Vec]>

// Evaluate the actual mesh corners against image points in two panoramas.
// The second camera includes a small roll. Its row axes point right,
// down and forward in the same coordinate system as the mesh vertices.
function canal(p:Vec):Point{
  const {eye,axes,focal,viewport}=controls.canal
  const [x,y,d]=axes.map(row=>row.reduce((s,f,i)=>s+f*(p[i]-eye[i]),0))
  assert.ok(d>0)
  return [x*focal/d+viewport[0]/2,y*focal/d+viewport[1]/2]
}

function residual([a,b]:Point[],[x,y]:number[]){
  const dx=b[0]-a[0],dy=b[1]-a[1]
  const d=Math.hypot(dx,dy)
  assert(d>0)
  const along=((x-a[0])*dx+(y-a[1])*dy)/d
  return Math.hypot((dx*(y-a[1])-dy*(x-a[0]))/d,Math.max(0,-along,along-d))
}

export function wingReport(roof:Vec[],lip:Vec[],face:Vec[],foot:Vec[],
  photo:(v:Vec)=>Point,highest:number){
  assert.equal(roof.length,3)
  assert.equal(lip.length,3)
  assert.equal(face.length,4)
  assert.equal(foot.length,4)
  const span=(v:Vec)=>stadium.local([v[0],v[2]])[0]
  const [tip,east,south]=roof.sort((a,b)=>span(a)-span(b))
  const [under,back,far]=lip.sort((a,b)=>span(a)-span(b))
  const [outer,pierTop]=face.filter(v=>v[1]>20).sort((a,b)=>a[2]-b[2])
  const [bottom,pierBase]=foot.filter(v=>v[1]<.2).sort((a,b)=>a[2]-b[2])
  assert.equal(tip[1],highest,'label height')
  const points:Sample={tip,lip:under,pierTop,pierOuter:outer,pierBase}
  const sides:Side={cap:[tip,south],bottom:[under,far],rearUnder:[under,back],
    rearTop:[tip,east],pierIn:[pierBase,pierTop],pierOut:[bottom,outer]}
  const list=Object.keys as <T extends object>(x:T)=>(keyof T)[]
  const err:number[]=[],lines:number[]=[]
  for(const [i,screen] of [photo,canal].entries()){
    for(const k of list(points)){
      const [x,y]=controls.matches[k][i],[u,v]=screen(points[k])
      err.push(Math.hypot(x-u,y-v))
    }
    for(const k of list(sides)){
      const edge=sides[k].map(screen)
      for(const pixel of controls.edges[k][i])lines.push(residual(edge,pixel))
    }
  }
  const avg=lines.reduce((a,b)=>a+b,0)/lines.length
  assert.equal(lines.length,39)
  // The inner lip in the plaza is extrapolated behind the lamp head.
  const lipIndex=list(points).indexOf('lip')
  assert.ok(err.every((e,i)=>e<(i===lipIndex?6:4)),'two views, points '+err)
  assert.ok(avg<2.5&&Math.max(...lines)<6,'two views, edges '+lines)
  return 'points '+err.map(e=>e.toFixed(1)).join(' ')+' edges '+lines.length+' '+
    avg.toFixed(2)+'/'+Math.max(...lines).toFixed(2)+' px'
}

export function wingClearance(group:T.Group,walls:OrbitWalls){
  const {p}=stadium
  const mesh=group.children.filter(o=>o.name==='metal'||o.name==='roof')
  const up=new T.Vector3(0,1,0),ray=new T.Raycaster()
  let count=0
  for(let u=-49;u<=-38;u++)for(let v=25;v<=31;v++){
    const a=new T.Vector3(...p(u,1.73,v)),b=a.clone().setY(32)
    ray.set(a,up)
    const top=ray.intersectObjects(mesh,false)[0]
    assert.ok(top&&top.point.y>21,'open gym bay '+u+','+v)
    const max=a.clone().lerp(b,walls.limit(a,b)).y
    assert.ok(max>20&&max<top.point.y&&top.point.y-max<1.2,'gym upward orbit '+u+','+v)
    ray.set(b,up.clone().negate())
    const roof=ray.intersectObjects(mesh,false)[0]
    const min=b.clone().lerp(a,walls.limit(b,a)).y
    assert.ok(min>roof.point.y&&min-roof.point.y<1.2,'gym descent '+u+','+v)
    assert.ok(!walls.clear(roof.point.toArray()),'roof surface not blocked')
    count++
  }
  assert.equal(count,84)
}
