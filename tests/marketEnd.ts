import {strict as assert} from 'node:assert'
import * as T from 'three'
import {views} from '../src/core/views'
import type {Campus,Vec} from '../src/core/types'
import {frame} from '../src/model/api'
import {Batch,release} from '../src/model/batch'
import {market,marketBarriers} from '../src/model/market'
import type {Ground} from '../src/navigation/ground'
import type {Materials} from '../src/world/materials'

export function checkMarketEnd(data:Campus,ground:Ground){
  const shops=data.buildings.filter(b=>/^w59958911[4567]$/.test(b.id))
  const plan=shops.find(b=>b.id==='w599589116')!.plan[0]
  const basis=(i:number)=>{
    const [x,z]=plan[i],dx=plan[i+1][0]-x,dz=plan[i+1][1]-z
    return {...frame(plan[i],Math.atan2(-dz,dx)),w:Math.hypot(dx,dz)}
  }
  const front=basis(16),side=basis(17)
  const {p,q,w}=front
  const walls=marketBarriers(shops)
  assert.equal(walls.length,71)
  for(const [r] of walls){
    const [x,z]=r[0]
    assert.equal(ground.at((x+r[2][0])*.5,(z+r[2][1])*.5),null)
  }
  for(const u of [0,1.1,w*.5,w-1,w])assert.equal(ground.at(...q(u,.15)),null)
  for(const detail of [false,true]){
    const mat=new T.MeshBasicMaterial({side:T.DoubleSide})
    const batch=new Batch({use:()=>mat,floor:()=>mat} as unknown as Materials)
    batch.sign=()=>{}
    const box=batch.box.bind(batch),coords:Vec[]=[]
    let high=0
    batch.box=(pos,size,c,yaw,s)=>{
      if(c===0x222326&&size[1]===4.55){
        const screen=frame([pos[0],pos[2]],yaw!)
        for(let i=-4;i<=4;i++)for(let j=-2;j<=2;j++)
          coords.push(screen.p(i*size[0]*.112,pos[1]+j*size[1]*.19,size[2]*.5))
      }
      if(c===0xe8e9e4)high=Math.max(high,pos[1]+size[1]*.5)
      box(pos,size,c,yaw,s)
    }
    market(batch,shops,detail)
    const group=batch.build('market')
    group.updateMatrixWorld(true)
    assert.ok(high>18&&high<19.5&&coords.length===45,'screen dimensions')
    const ray=new T.Raycaster()
    function cast(origin:Vec,target:Vec){
      const eye=new T.Vector3(...origin),d=new T.Vector3(...target).sub(eye)
      const distance=d.length()
      ray.set(eye,d.normalize())
      ray.far=distance+.03
      return {hit:ray.intersectObject(group,true)[0],distance}
    }
    for(const name of ['youthPhoto','westCafeStreet','marketEnd']){
      for(const target of coords){
        const {hit,distance}=cast(views[name].eye,target)
        assert.ok(hit&&Math.abs(hit.distance-distance)<.052,name+' obstructed screen')
      }
    }
    for(let i=0;i<=30;i++){
      const u=w*i/30
      const {hit}=cast(p(u,1.63,5),p(u,1.63,-.2))
      assert.ok(hit&&hit.distance>4.6,'path in front of screen')
      assert.ok(ground.at(...q(u,1.1))!==null)
    }
    // Ground-level arcade continuity below the new upper floors.
    for(const offset of [.74,1.09,1.28]){
      const end=side.w-.28
      const {hit}=cast(side.p(.28,1.68,offset),side.p(end,1.68,offset))
      assert.ok(!hit,'arcade '+offset)
      for(let i=0;i<80;i++)assert.ok(ground.at(...side.q(.28+i*(end-.28)/80,offset))!==null)
    }
    console.log('Shop corner',detail?'near':'far',walls.length,'barriers, 135 screen and 34 arcade rays')
    release(group)
    mat.dispose()
  }
}
