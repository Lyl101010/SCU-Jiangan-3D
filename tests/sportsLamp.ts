import assert from 'node:assert/strict'
import * as T from 'three'
import lampStudy from '../data/sports-lamps.json'
import hall from '../data/arena.json'
import swim from '../data/aquatic.json'
import {views} from '../src/core/views'
import {inside} from '../src/core/polygon'
import {sportsMasts,sportsMast} from '../src/model/sportsLamp'
import {Batch,release} from '../src/model/batch'
import {OrbitWalls} from '../src/navigation/orbitWalls'
import {poolPixel} from './aquatic'
import type {Campus,Point,Vec} from '../src/core/types'
import type {Materials} from '../src/world/materials'
import type {Ground} from '../src/navigation/ground'

function arenaPixel(p:Vec):Point{
  const {eye,aim,fov}=views.gymPhoto,[w,h]=hall.viewport
  const c=new T.PerspectiveCamera(fov,w/h,.1,500)
  c.position.set(...eye)
  c.lookAt(...aim)
  c.updateMatrixWorld()
  const a=new T.Vector3(...p).project(c)
  return [(1+a.x)*w/2,(1-a.y)*h/2]
}

function projection(photo:keyof typeof lampStudy,marks:Record<string,Vec>,housings:Vec[]){
  const pixel=(xyz:Vec)=>photo==='arena'?arenaPixel(xyz):poolPixel(swim[photo],xyz)
  const heads=housings.map(pixel).sort((a,b)=>a[0]-b[0])
  const errors:number[]=[]
  const check=([x,y]:Point,[u,v]:number[])=>errors.push(Math.hypot(x-u,y-v))
  for(const [k,points] of Object.entries(lampStudy[photo])){
    if(k==='calibration')continue
    if(k==='housings')(points as number[][]).forEach((pt,i)=>check(heads[i],pt))
    else check(pixel(marks[k]),points as number[])
  }
  const mean=errors.reduce((a,b)=>a+b,0)/errors.length,high=Math.max(...errors)
  assert.ok(mean<3.6&&high<7.5,photo+' '+errors)
  return errors.length
}

export function checkSportsMasts(data:Campus,ground:Ground){
  const walls=new OrbitWalls(data),down=new T.Vector3(0,-1,0)
  const mat=new T.MeshBasicMaterial({side:T.DoubleSide})
  const ray=new T.Raycaster()
  let photos=0,lenses=0
  for(const key of ['arena','aquatic'] as const){
    const post=sportsMasts[key],[x,z]=post.foot
    const id=key==='arena'?'arena-apron':'swim-apron'
    const apron=data.areas.find(f=>f.id===id)!
    assert.ok(inside(post.foot,apron.plan))
    assert.equal(ground.at(x,z),null)
    assert.equal(walls.clear([x,1.70,z]),false)
    for(let j=0;j<32;j++){
      const a=j*Math.PI/16,c=Math.cos(a),s=Math.sin(a)
      assert.equal(ground.at(x+.49*c,z+.49*s),null)
      assert.equal(ground.at(x+.85*c,z+.85*s),.07)
      assert.ok(walls.clear([x+c,1.70,z+s]))
    }
    for(const detail of [false,true]){
      const batch=new Batch({use:()=>mat} as unknown as Materials)
      const marks:Record<string,Vec>={}
      const solid=batch.cylinder.bind(batch)
      batch.cylinder=(p,r,h,...rest)=>{
        if(r===.236)marks.foot=[p[0],p[1]-h/2+.016,p[2]]
        if(r===.128)marks.hub=[p[0],p[1]-h/2+.194,p[2]]
        if(r===.439)marks.cap=[p[0],p[1]+h/2,p[2]]
        if(r===.027)marks.tip=[p[0],p[1]+h/2,p[2]]
        solid(p,r,h,...rest)
      }
      sportsMast(batch,post,detail)
      const group=batch.build(key)
      group.updateMatrixWorld(true)
      assert.ok(Math.abs(marks.foot[1]-.056)<1e-6)
      assert.ok(Math.abs(marks.tip[1]-10.646)<1e-6)
      const heads:Vec[]=[]
      for(const [i,bulb] of post.bulbs.entries()){
        const [bx,by,bz]=bulb
        assert.equal(walls.clear(bulb),false)
        const t=Math.atan2(bz-z,bx-x)
        const origin=new T.Vector3(x+post.throwDistance*Math.cos(t),.056,z+post.throwDistance*Math.sin(t))
        const direction=new T.Vector3(...bulb).sub(origin).normalize()
        assert.ok(direction.dot(down)<-.91)
        ray.set(origin,direction)
        const hit=ray.intersectObjects(group.children,false)[0]
        assert.equal(hit?.object.name,'opal',key+' lens '+i)
        assert.ok(hit.point.distanceTo(new T.Vector3(...bulb))<.05)
        heads.push(hit.point.clone().addScaledVector(direction,detail?.288:.318).toArray())
        lenses++
      }
      if(key==='arena')photos+=projection('arena',marks,heads)
      else for(const view of ['summer','opening'] as const)photos+=projection(view,marks,heads)
      release(group)
    }
  }
  mat.dispose()
  assert.equal(lenses,16)
  assert.equal(photos,34)
  console.log('Plaza masts',photos,'photo projections,',lenses,'lamp faces, 64 radial clearance checks')
}
