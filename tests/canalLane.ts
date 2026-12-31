import {strict as assert} from 'node:assert'
import {Mesh,MeshBasicMaterial,Raycaster,Vector3} from 'three'
import {parkEdging} from '../src/model/parkEdging'
import {Triangles} from '../src/core/geometry'
import section from '../data/canal-lane.json'
import type {Campus,Point} from '../src/core/types'
import {inside} from '../src/core/polygon'
import {woodLamps} from '../src/model/streetFurniture'
import type {Ground} from '../src/navigation/ground'

// Walk across both curved sections. Sample both road edges away from
// the two existing intersection flares, including the middle of the bends.
export function checkCanalLane(data:Campus,ground:Ground){
  const way=data.ways.find(w=>w.id===section.way)!
  assert.equal(way.width,section.width)
  assert.equal(way.path.length,21)
  const drive=data.areas.filter(a=>a.layer==='road')
  const curb=data.areas.filter(a=>a.layer==='curb')
  const lane=(p:Point)=>drive.some(a=>inside(p,a.plan))
  const lip=(p:Point)=>curb.some(a=>inside(p,a.plan))
  const lengths=way.path.slice(1).map(([x,z],i)=>Math.hypot(x-way.path[i][0],z-way.path[i][1]))
  const length=lengths.reduce((a,b)=>a+b)
  const at=(s:number,d:number):Point=>{
    let i=0
    while(i+1<lengths.length&&s>lengths[i])s-=lengths[i++]
    const [x,z]=way.path[i],to=way.path[i+1]
    const dx=(to[0]-x)/lengths[i],dz=(to[1]-z)/lengths[i]
    return [x+dx*s+dz*d,z+dz*s-dx*d]
  }
  const h=way.width*.5
  let walked=0,sections=0
  for(const offset of [0,.91*h,-.91*h]){
    let p=at(0,offset)
    for(let i=1;i<=720;i++){
      const q=at(i*length/720,offset)
      const g=ground.move(p,q[0]-p[0],q[1]-p[1])
      assert.ok(Math.hypot(g[0]-q[0],g[1]-q[1])<1e-5,'blocked at '+q)
      assert.ok(lane(g),'outside lane at '+g)
      p=q
      walked++
    }
  }
  const strip=new Triangles()
  const pair=curb.filter(a=>a.id==='canal-edging')
  assert.equal(pair.length,2)
  for(const p of pair)parkEdging(strip,p.plan)
  const mesh=new Mesh(strip.bake(),new MeshBasicMaterial())
  const ray=new Raycaster()
  function depth([x,z]:Point){
    ray.set(new Vector3(x,1,z),new Vector3(0,-1,0))
    return ray.intersectObject(mesh,false)[0]?.point.y??0
  }
  for(let s=13;s<length-section.last-6;s+=.5){
    for(const dir of [-1,1]){
      const inner=at(s,dir*(h-.08))
      const edge=at(s,dir*(h+.17))
      const grass=at(s,dir*(h+.72))
      assert.ok(lane(inner)&&!lip(inner),'asphalt at '+inner)
      assert.ok(!lane(edge)&&lip(edge),'edging at '+edge)
      assert.ok(!lane(grass)&&!lip(grass),'lawn at '+grass)
      assert.ok(depth(edge)>.078&&depth(grass)===0)
      for(const delta of [.0,.016,.03])assert.ok(depth(at(s,dir*(h+delta)))>.044,
        'open gap at '+[dir,s,delta])
      sections++
    }
  }
  for(const [i,[x,z,yaw]] of woodLamps.entries()){
    const s=section.stations[i]
    const [a,b]=at(s,0)
    const l=Math.hypot(x-a,z-b)
    assert.ok(l>h+section.border+.33&&l<h+section.border+section.flare+.38)
    assert.ok(Math.hypot((a-x)/l-Math.cos(yaw),(b-z)/l+Math.sin(yaw))<.003)
    assert.ok(!lane([x,z])&&!lip([x,z])&&ground.at(x,z)===null)
  }
  console.log('Park bend',length.toFixed(2),'m',walked,'walk steps',sections,'half-width checks')
}
