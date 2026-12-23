import assert from 'node:assert/strict'
import * as T from 'three'
import type {Campus,Point,Vec} from '../src/core/types'
import {inside} from '../src/core/geometry'
import {frameView,views} from '../src/core/views'
import {slopeArea} from '../src/core/grades'
import {bankPlants} from '../src/model/bankPlants'
import {lawnPlan} from '../src/model/lawnStair'
import {shoreHeight,shoreSlopes} from '../src/model/shore'
import {eyeLevel,type Ground} from '../src/navigation/ground'
import spec from '../data/lawn-steps.json'

const mix=([a,b]:Point,[c,d]:Point,t:number):Point=>[a+t*(c-a),b+t*(d-b)]
const line=(edge:Point[],i:number,t:number)=>mix(edge[i],edge[i+1],t)
const {low,high,toe,heel,treads,turf,lip}=lawnPlan
const run=(a:Point,b:Point)=>Math.hypot(a[0]-b[0],a[1]-b[1])

/** Probe rendered triangles, check both directions of travel on the
 * offset path and cross all four runs of steps, including the short one. */
export function checkLawnStair(data:Campus,ground:Ground,parts:T.Object3D,detail:boolean){
  const lake=data.areas.find(a=>a.id==='r9454822')!.plan
  const probe=new T.Raycaster(),down=new T.Vector3(0,-1,0)
  parts.updateMatrixWorld(true)
  let count=0,max=0,walk=0
  function measure(p:Point){
    assert.ok(!inside(p,lake))
    probe.set(new T.Vector3(p[0],2.1,p[1]),down)
    const hit=probe.intersectObject(parts,true)[0]
    const at=shoreHeight(...p)
    assert.ok(hit&&at!==undefined,'missing surface '+p)
    max=Math.max(max,Math.abs(hit.point.y-at))
    count++
    return hit.point.y
  }
  for(let i=0;i<low.length-1;i++){
    // The same joining lines pass through the midpoints of all six risers.
    for(let j=0;j<17;j++){
      const t=(j+.31)/17
      for(let s=0;s<6;s++){
        const a=line(treads[s],i,t),b=line(treads[s+1],i,t)
        for(const f of [.036,.5,.964]){
          const q=mix(a,b,f)
          const target=.078+(s+1)*.147
          const actual=measure(q)
          assert.ok(Math.abs(actual-target)<.014,'wrong tread '+[i,j,s,f,actual])
          assert.ok(ground.at(...q)!>0,'blocked tread '+q)
          if(f===.5)assert.ok(Math.abs(shoreHeight(...q)!-target)<.001)
        }
      }
      const a=line(high,i,t),b=line(lip,i,t),c=line(turf,i,t)
      for(const q of [mix(a,b,.47),mix(b,c,.45)]){
        const h=measure(q)
        assert.ok(Math.abs(h-shoreHeight(...q)!)<.001,'lawn grade')
      }
    }
  }
  for(let i=0;i+1<toe.length;i++)for(let j=0;j<10;j++){
    const a=line(toe,i,(j+.5)/10),b=line(heel,i,(j+.5)/10)
    for(const f of [.12,.5,.84]){
      const p=mix(a,b,f)
      assert.ok(Math.abs(measure(p)-.078)<.002,'missing path '+p)
      assert.ok(Math.abs(ground.at(...p)!-.078)<.002,'path obstacle '+p)
    }
  }
  assert.ok(max<.091,'tread/contact error '+max)
  const traverse=(a:Point,b:Point)=>{
    const steps=Math.ceil(run(a,b)/.11)
    let y=ground.at(...a)
    assert.ok(y!==null,'start inside obstacle '+a)
    for(let j=1;j<=steps;j++){
      const p=mix(a,b,j/steps),h=ground.at(...p)
      assert.ok(h!==null&&Math.abs(h-y)<.086,'lawn discontinuity at '+[...p,y,h])
      y=h
      walk++
    }
    const end=ground.move(a,b[0]-a[0],b[1]-a[1])
    assert.ok(run(end,b)<.01,'lawn walk blocked '+[a,b,end])
  }
  const segment=(a:Point,b:Point)=>{traverse(a,b);traverse(b,a)}
  for(const t of [.22,.5,.77]){
    const path=toe.map((a,i)=>mix(a,heel[i],t))
    for(let i=0;i<path.length-1;i++)segment(path[i],path[i+1])
    const plaza=path.at(-1)!
    segment(plaza,[plaza[0]+2,plaza[1]])
  }
  for(let i=0;i<low.length-1;i++)for(const t of [.1,.35,.57,.91]){
    const a=line(low,i,t),b=line(high,i,t)
    segment(mix(a,b,-.39),mix(a,b,1.13))
  }
  for(const name of ['lawnTurn','lawnWalk']){
    const [x,y,z]=views[name].eye
    const floor=ground.at(x,z)
    assert.ok(floor!==null&&Math.abs(floor+eyeLevel-y)<.001,'invalid lawn viewpoint '+name)
  }
  // Narrow screens need a wider view of the two returns. Include
  // all three bends on the approach and on every step, not the distant
  // ends of the long straight runs.
  for(const [w,h] of [[320,897],[390,844],[430,932],[640,682],[768,1024]]){
    const v=frameView('lawnTurn',w/h)!
    const camera=new T.PerspectiveCamera(v.fov,w/h,.1,900)
    camera.position.fromArray(v.eye)
    camera.lookAt(...v.aim)
    camera.updateMatrixWorld()
    const [x,y,z]=v.eye,floor=ground.at(x,z)
    assert.ok(floor!==null&&Math.abs(floor+eyeLevel-y)<.001,'lawn phone ground')
    for(const [i,edge] of [spec.outer,...treads].entries()){
      const corners=edge.slice(1,4).map(([u,v])=>{
        const q=new T.Vector3(u,spec.base+Math.max(0,i-1)*spec.rise,v).project(camera)
        assert.ok(Math.abs(q.x)<.9&&Math.abs(q.y)<.38&&Math.abs(q.z)<1,'lawn turn '+[w,h,q.x,q.y])
        return q.x
      })
      assert.ok(corners[1]-corners[0]>.09&&corners[2]-corners[1]>.09,'lawn return overlap')
    }
  }
  // No regrading at the lake or inside the unmodified grass.
  const bank=shoreSlopes(data).find(q=>q.profile.seed===1)!
  assert.ok(bank.planting)
  // Check the same bend at ground level, at the toe and on the top
  // landing. Keep the standing viewpoint in front of the taller tufts.
  const [ex,ey,ez]=frameView('lawnTurn',390/844)!.eye
  const leaves=bankPlants(bank).filter(([x,,z])=>z>=99&&z<=ez+2&&x> -212&&x< -186)
  let clearance=Infinity
  for(const [i,row] of [spec.outer as Point[],low,high].entries()){
    const h=spec.base+[0,.132,spec.count*spec.rise][i]
    for(const k of [1,2])for(let j=0;j<=7;j++){
      const [a,b]=line(row,k,j/7)
      const dx=a-ex,dz=b-ez,d=Math.hypot(dx,dz)
      for(const [x,y,z,t] of leaves){
        const u=((x-ex)*dx+(z-ez)*dz)/(d*d)
        if(u<0||u>1||Math.abs((x-ex)*dz-(z-ez)*dx)>(.7*t+.06)*d)continue
        clearance=Math.min(clearance,ey+u*(h-ey)-y-1.1*t)
      }
    }
  }
  assert.ok(clearance>.1&&Number.isFinite(clearance),'grass hides phone view '+clearance)
  console.log('Lawn phone, 48 plant sightlines, minimum clearance',clearance.toFixed(3))
  const area=(a:Vec,b:Vec,c:Vec)=>assert.ok(slopeArea(a,b,c)>.0001,'folded bank')
  for(const [i,row] of bank.sections.entries()){
    if(i<spec.start||i>=spec.start+spec.scale.length){
      assert.equal(row,bank.planting[i])
      continue
    }
    for(let j=0;j<7;j++)assert.deepEqual(row[j],bank.planting[i][j])
  }
  for(let i=spec.start;i<=spec.start+spec.scale.length;i++)for(let j=6;j<12;j++){
    const a=bank.sections[i-1],b=bank.sections[i]
    area(a[j],b[j],b[j+1])
    area(a[j],b[j+1],a[j+1])
  }
  console.log('Lawn stair',detail?'near':'far',count,'rays, max step',max.toFixed(3),walk,'walk samples')
}
