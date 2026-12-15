import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import * as T from 'three'
import type {Campus,Point} from '../src/core/types'
import {inside} from '../src/core/geometry'
import {Batch,release} from '../src/model/batch'
import {benches,front,hedge,inStair,last,left,libraryStair,right,stairs,terraceFrame} from '../src/model/libraryTerrace'
import {views} from '../src/core/views'
import {sideFlights,centreFlight,upperSection as upper,shoulder,libraryUpper,tallPalm} from '../src/model/libraryUpper'
import {shoulderBeds} from '../src/model/terraceBeds'
import {vergeRoot,vergeSprays} from '../src/model/terraceTree'
import {lowCrowns,lakeBeds,rootY,post} from '../src/model/libraryHedges'
import {shoreHeight} from '../src/model/shore'
import type {Ground} from '../src/navigation/ground'
import type {Materials} from '../src/world/materials'

/** A visitor must be able to descend and return to grade, but cannot step
 * off the sides onto a steep bank or cut through the seats or hedge. */
export function checkTerrace(data:Campus,ground:Ground,soil:T.Mesh){
  const water=data.areas.find(a=>a.id==='r9454822')!.plan
  const mat=new T.MeshBasicMaterial({side:T.DoubleSide})
  const ray=new T.Raycaster(),down=new T.Vector3(0,-1,0)
  const {p,q}=terraceFrame
  assert.equal(stairs.length,9)
  assert.ok(Math.abs(shoreHeight(vergeRoot[0],vergeRoot[2])!-vergeRoot[1])<.001)
  assert.equal(ground.at(vergeRoot[0],vergeRoot[2]),null)
  assert.equal(vergeSprays.length,164)
  for(const [x,,z,h] of vergeSprays)
    assert.ok(!inStair(x,z,.66*h),'branch across terrace')
  const {plants}=JSON.parse(readFileSync('public/data/tiles/-1_0.json','utf8'))
  for(const [x,z,h] of plants){
    const [u,v]=terraceFrame.local([x,z])
    const d=Math.hypot(Math.max(right-u,0,u-left),Math.max(front-v,0,v-last))
    assert.ok(d>.77*h+.08,'shrub over stone '+[x,z,h])
  }
  for(const detail of [false,true]){
    const m=new Batch({use:()=>mat,floor:()=>mat} as unknown as Materials)
    libraryStair(m,detail)
    const pieces=m.build('shore-library')
    pieces.updateMatrixWorld(true)
    const stone=pieces.children.filter(o=>o.name==='stone')
    let margin=10,max=0,count=0
    for(const {v,y,run} of stairs){
      for(let j=0;j<=48;j++){
        const u=right+.17+j*(left-right-.34)/48
        for(const f of [.031,.5,.965]){
          const b=v+run*f
          const [x,z]=q(u,b)
          assert.ok(inStair(x,z)&&!inside([x,z],water),'step in lake')
          ray.set(new T.Vector3(...p(u,3,b)),down)
          const floor=ray.intersectObjects(stone,false)[0]
          const slope=ray.intersectObject(soil,false)[0]
          assert.ok(slope&&floor&&Math.abs(floor.point.y-y)<.009,'missing stone at '+[u,b])
          const contact=shoreHeight(x,z)
          assert.ok(contact!==undefined)
          margin=Math.min(margin,floor.point.y-slope.point.y)
          max=Math.max(max,Math.abs(floor.point.y-contact))
          count++
        }
      }
    }
    console.log('Terrace',detail?'near':'far',count,'rays, soil clearance',margin.toFixed(3),'foot delta',max.toFixed(3))
    assert.ok(margin>.014&&max<.097)
    release(pieces)
  }
  const move=(a:Point,b:Point)=>{
    const end=ground.move(a,b[0]-a[0],b[1]-a[1])
    assert.ok(Math.hypot(end[0]-b[0],end[1]-b[1])<.005,'stair movement '+[a,b,end])
  }
  for(const u of [-26.13,-23.24,-20.41,-17.68,-13.55]){
    const bottom=q(u,front+.148),upper=q(u,last+.35)
    assert.ok(ground.at(...bottom)!< -1.3)
    move(upper,bottom);move(bottom,upper)
    assert.equal(ground.at(...q(u,front-.11)),null)
    const lake=q(u,front-8)
    const result=ground.move(upper,lake[0]-upper[0],lake[1]-upper[1])
    assert.ok(inStair(...result)&&!inside(result,water))
  }
  for(const u of benches)assert.equal(ground.at(...q(u,stairs[2].v+.63)),null)
  assert.equal(ground.at(...q((hedge[0]+hedge[1])/2,hedge[2])),null)
  for(const u of [left+.16,right-.16])
    for(const step of stairs.slice(0,5))assert.equal(ground.at(...q(u,step.v+.15)),null)
  assert.ok(Math.abs(shoreHeight(tallPalm[0],tallPalm[2])!-tallPalm[1])<.001)
  assert.equal(ground.at(tallPalm[0],tallPalm[2]),null,'palm stem')
  const planted=shoulderBeds(shoreHeight)
  assert.ok(planted.length>350)
  for(const [x,y,z,h] of planted){
    const [u]=terraceFrame.local([x,z])
    assert.ok(Math.abs(u-upper.mid)>upper.pathWidth/2+.8*h)
    assert.ok(h>0&&Math.abs(shoreHeight(x,z)!-y)<.0001)
  }
  const {start,wall,mid,slope,landing,lawn,toe,west,east,second,grassEnd}=upper
  for(const detail of [false,true]){
    const m=new Batch({use:()=>mat,floor:()=>mat} as unknown as Materials)
    libraryUpper(m,detail)
    const parts=m.build('shore-library')
    parts.updateMatrixWorld(true)
    let delta=0,count=0
    const sample=(u:number,v:number,y:number)=>{
      ray.set(new T.Vector3(...p(u,4.8,v)),down)
      const hit=ray.intersectObjects(parts.children.filter(o=>o.name==='stone'||o.name==='grass'),false)[0]
      const collision=ground.at(...q(u,v))
      assert.ok(hit&&collision!==null,'missing upper surface '+[u,v,y])
      const soilY=ray.intersectObject(soil,false)[0]?.point.y??0
      assert.ok(Math.abs(hit.point.y-y)<.0161,'upper stone or grass '+[u,v,y,hit.point.y])
      delta=Math.max(delta,Math.abs(Math.max(hit.point.y,soilY)-collision))
      count++
    }
    for(const {a,b,at,n,depth,top} of [...sideFlights,centreFlight]){
      for(let i=0;i<n;i++)for(let k=0;k<9;k++)for(const t of [.072,.5,.924])
        sample(a+.41+(b-a-.82)*k/8,at+depth*(i+t),top-(n-i-1)*.18)
    }
    for(let i=0;i<=24;i++){
      const u=west+.45+i*(east-west-.9)/24
      sample(u,wall+1,upper.deck)
      sample(u,(landing+slope)/2,lawn)
      for(let j=0;j<upper.pathCount;j++)for(const t of [.08,.5,.92]){
        const u2=mid+(i/24-.5)*(upper.pathWidth-.3)
        sample(u2,slope+(j+t)*(toe-slope)/upper.pathCount,lawn+j*(grassEnd-lawn)/upper.pathCount)
      }
    }
    for(const side of [-1,1])for(let i=1;i<14;i++)for(let j=1;j<=5;j++){
      const [x,y,z]=shoulder(side,i/14,j/6)
      const [u,v]=terraceFrame.local([x,z])
      sample(u,v,y)
    }
    console.log('Upper terrace',detail?'near':'far',count,'rays, foot delta',delta.toFixed(3))
    assert.ok(delta<.094)
    release(parts)
  }
  const centre=q(mid,wall+1.7),path=q(mid,-105)
  for(const {a,b} of sideFlights){
    const u=(a+b)*.5
    const low=q(u,start-.74),turn=q(u,wall+1.7)
    move(low,turn);move(turn,centre);move(centre,turn);move(turn,low)
    assert.equal(ground.at(...q(u,second+.35)),null,'planter')
  }
  move(centre,path);move(path,centre)
  assert.equal(ground.at(...q(mid,wall)),null,'retaining wall')
  assert.equal(ground.at(...q(east,slope)),null,'side edge')
  for(const k of ['libraryStepBank','libraryStepView','libraryStepUp','libraryHalfway',
    'libraryRetaining','libraryLookout','libraryRearSlope','libraryDeck','libraryShore','libraryBankRear',
    'libraryGrove','libraryNeedles','libraryFans','libraryWalkTrees','libraryBank','libraryBroad','libraryBroadLow']){
    const [x,y,z]=views[k].eye,foot=ground.at(x,z)
    assert.ok(foot!==null&&Math.abs(y-foot-1.64)<.003,'camera landing '+k)
  }
  for(const [x,z,r] of lowCrowns){
    const y=rootY(shoreHeight,x,z)
    assert.equal(ground.at(x,z),null)
    for(let j=0;j<16;j++){
      const a=2*Math.PI*j/16
      assert.ok(Math.abs(rootY(shoreHeight,x+r*Math.cos(a),z+r*Math.sin(a))-y)<.205)
    }
  }
  for(const {x,from,to,width,lip} of lakeBeds){
    for(let i=0;i<=20;i++){
      const z=from+(to-from)*i/20
      assert.equal(ground.at(x,z),null)
      for(const sign of [-1,1]){
        const height=rootY(shoreHeight,x+sign*width/2,z)
        assert.ok(height>=0&&height<lip-.11)
      }
    }
  }
  assert.equal(ground.at(...post),null)
  for(let j=0;j<=124;j++){
    const z=33+j/4
    assert.notEqual(ground.at(-207.73,z),null,'clear behind hedges')
  }
  mat.dispose()
}
