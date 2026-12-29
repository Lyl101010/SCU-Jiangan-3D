/** Hanya's marker is an estimate separate from the four-storey wing.
 * Cast against both production meshes, including the two open returns. */
import assert from 'node:assert/strict'
import * as T from 'three'
import type {Campus, Vec} from '../src/core/types'
import {inside} from '../src/core/polygon'
import {views} from '../src/core/views'
import {Batch,release} from '../src/model/batch'
import {artSteps} from '../src/model/artSteps'
import {artWing} from '../src/model/artWing'
import {courtStep} from '../src/model/artStepPlan'
import {checkArtLawn} from './artLawn'
import {checkArtCourt} from './artCourt'
import {checkArtPassage} from './artPassage'
import {checkArtGallery} from './artGallery'
import {hanyaMarker,markerBase} from '../src/model/hanyaMarker'
import type {Materials} from '../src/world/materials'
import type {Ground} from '../src/navigation/ground'
import {OrbitWalls} from '../src/navigation/orbitWalls'
import {model,old} from '../data/hanya-tower.json'

const {x,z,span,depth,height}=model
const west=x-span*.5,east=x+span*.5

function inspectMarker(detail:boolean){
  const material=new T.MeshBasicMaterial({side:T.DoubleSide})
  const batch=new Batch({use:()=>material} as unknown as Materials)
  hanyaMarker(batch,detail)
  artWing(batch,detail)
  artSteps(batch,detail)
  const node=batch.build('hanya')
  node.updateMatrixWorld()
  let rays=0
  const hit=(p:Vec,dir:Vec,far:number)=>{
    rays++
    return new T.Raycaster(new T.Vector3(...p),new T.Vector3(...dir),.001,far)
      .intersectObject(node,true)[0]?.distance
  }
  try{
    for(const u of [west+.19,x,east-.22])for(const v of [z-2.5,z,z+2.5]){
      const d=hit([u,height+3,v],[0,-1,0],6)
      assert.ok(d!==undefined&&Math.abs(d-3)<.005,'marker roof')
    }
    for(const dir of [-1,1]){
      const from=z-dir*(depth*.5+2)
      for(const u of [x-.9,x,x+.9])for(const y of [29.37,32.09,32.51])
        assert.equal(hit([u,y,from],[0,0,dir],depth+4),undefined,'crown slots must transmit sky')
      for(const u of [x-.9,x,x+.9])for(const y of [30.31,31.40]){
        const distance=hit([u,y,from],[0,0,dir],depth+4)
        assert.ok(distance!==undefined&&Math.abs(distance-(dir>0?depth+1.71:2.10))<.18,
          'missing south inset at '+[dir,u,y,distance])
      }
      for(const u of [west+.6,east-.6])
        assert.ok(hit([u,31.73,from],[0,0,dir],3),'missing return')
    }
    for(const y of [8.06,12,15.95]){
      for(const [u,v] of [[-578.55,108],[-571,109.92]]){
        const d=hit([u,y+1.6,v],[0,-1,0],2)
        assert.ok(d!==undefined&&Math.abs(d-1.6)<.005,'gallery floor')
        assert.equal(hit([u,y+.12,v],[0,1,0],2.15),undefined,'gallery clearance')
      }
    }
    // The stair view sees through the open links. A single top
    // handrail with nothing holding it up cannot pass these samples.
    const begin=-577.57,panels=Math.ceil((west-begin)/.92)
    for(const level of [8.06,12,15.95])for(const sign of [-1,1]){
      const start=z+(sign<0?-.92:1)
      const beam=(station:number,h:number)=>hit([station,level+h,start+sign*.15],[0,0,-sign],.24)
      for(let j=1;j<panels;j++){
        const x=begin+(west-begin)*j/panels
        const between=x-(west-begin)*.5/panels
        assert.ok(beam(x,.74),'open gallery missing post '+j)
        assert.ok(beam(between,.45),'open gallery missing middle rail '+j)
        assert.equal(beam(between,.74),undefined,'blocked view through gallery '+j)
      }
    }
    for(const u of [-578.6,-571]){
      const d=hit([u,1.82,109.92],[0,1,0],7)
      assert.ok(d!==undefined&&Math.abs(d-5.90)<.01,'lower passage overhead')
    }
    for(let i=0;i<8;i++){
      const y=.18+(i+.25)*3.94+.76*1.97/(depth-2.92)-.131
      // Sight a diagonal through the east slot, away from the rail.
      const d=hit([east+3,y,z-.76],[-1,0,0],5)
      assert.ok(d!==undefined&&d>3.48,'missing stair flight '+i)
    }
    // In both detail modes a smooth walking profile follows the stair.
    // Check every tread centre, the rail, the split stone wall and the
    // open path underneath the upper landing with the production geometry.
    const {west:side,foot,width,base,rise,landing,run,count,high,rear,rail}=courtStep
    const mid=side+width*.5,top=foot-run*2-landing,crest=base+rise*2
    const down=(u:number,v:number,y:number,limit=.035)=>{
      const d=hit([u,y+1.46,v],[0,-1,0],1.8)
      assert.ok(d!==undefined&&Math.abs(d-1.46)<limit,`surface at ${u} ${v}, got ${d}`)
    }
    for(let flight=0;flight<2;flight++){
      const z0=foot-flight*(run+landing),lo=base+flight*rise
      for(let i=0;i<count;i++){
        const t=(i+.5)/count
        down(mid,z0-run*t,lo+rise*(i+1)/count+.013,.008)
        // Both detail levels retain the vertical face. Its mid-point
        // should be 11 cm from the probe, even at walking speed.
        const edge=z0-run*i/count
        const dz=hit([mid,lo+rise*t,edge+.11],[0,0,-1],.2)
        assert.ok(dz!==undefined&&Math.abs(dz-.11)<.003,'court riser '+i)
      }
      const handle=side+width-.106
      down(handle,z0-run*.5,lo+rise*.5+rail,.058)
      const divisions=Math.ceil(run/1.46)
      for(let k=1;k<divisions;k++){
        const f=k/divisions
        assert.ok(hit([handle+.17,lo+rise*f+rail-.11,z0-run*f],[-1,0,0],.25),'courtyard stair post')
      }
      assert.ok(hit([handle+.17,lo+rise*.5+rail-.245,z0-run*.5],[-1,0,0],.30),'lower handrail')
    }
    down(mid,foot-run-landing*.5,base+rise)
    down(side-.26,foot+.94,base+high)
    down(mid,top-2,crest)
    for(const v of [rear+.95,118,120]){
      assert.equal(hit([side+width+1,1.78,v],[-1,0,0],width+3.15),undefined,'passage below stair')
      const d=hit([mid,1.78,v],[0,1,0],3)
      assert.ok(d!==undefined&&Math.abs(1.78+d-crest+.71)<.01,'landing missing overhead')
    }
    assert.ok(hit([side+width+1,1.78,rear+.22],[-1,0,0],2),'missing support')
    for(const u of [-578.81,-577.24,-575]){
      assert.equal(hit([u,10.77,123],[0,0,-1],2),undefined,'studio upper aperture')
      assert.ok(hit([u,12.38,123],[0,0,-1],2),'missing studio beam')
    }
    return rays
  }finally{
    release(node)
    material.dispose()
  }
}

export function checkHanyaTower(data:Campus,ground:Ground){
  const b=data.buildings.find(o=>o.id==='w604434193')!
  assert.equal(b.height,16.5)
  for(const v of markerBase()[0])assert.ok(inside(v,b.plan),'tower outside art faculty')
  const walls=new OrbitWalls(data)
  checkArtLawn(ground,walls)
  checkArtGallery(ground,walls)
  checkArtPassage(data,ground,walls)
  checkArtCourt(ground)
  assert.equal(ground.at(x,z),null,'marker base must block walkers')
  assert.notEqual(ground.at(old.x,old.z),null,'invisible former marker')
  assert.ok(walls.clear([old.x,22,old.z]))
  for(const y of [1.82,17,29,height-.07])assert.ok(!walls.clear([x,y,z]))
  assert.ok(walls.clear([x,height+2,z]))
  for(const [u,v] of [[-578.55,108],[-571,109.92]]){
    assert.notEqual(ground.at(u,v),null)
    assert.ok(walls.clear([u,1.82,v]))
    for(const y of [8.06,12,15.95])assert.ok(!walls.clear([u,y-.15,v]))
  }
  for(const name of ['artCollegePhoto','artCollegeRoof','artMarker','artBridges','artStairPhoto','galleryPath','galleryPane','artSkyCourt','artSkyWalk','artLoggia','artPassage','artCrossing','artInscription'])assert.ok(walls.clear(views[name].eye),name)
  const {foot,width,west:side,rise,base,rear}=courtStep
  const u=side+width*.5,crest=base+rise*2
  // Same horizontal coordinates, different levels. Enter the lower
  // passage transversally and walk both ways without a change of floor.
  for(const v of [116,118,120]){
    const left=ground.move([-568,v],-8,0,.11)
    assert.ok(Math.abs(left[0]+576)<.001&&Math.abs(left[1]-v)<.001)
    assert.deepEqual(ground.move(left,8,0,.11).map(a=>+a.toFixed(3)),[-568,v])
    assert.equal(ground.at(u,v,.11),.11)
    assert.equal(ground.at(u,v,crest),crest)
    assert.ok(walls.clear([u,1.79,v]))
    assert.ok(!walls.clear([u,crest-.3,v]))
    assert.ok(walls.clear([u,crest+1.68,v]))
    assert.ok(ground.move([u,v],5,0,crest)[0]<side+width-.49)
    assert.ok(ground.move([u,v],-5,0,crest)[0]>side+.31)
  }
  for(const x of [u-1,u,u+1]){
    let v=foot+1,floor=.11
    for(const dir of [-1,1]){
      for(let i=0;i<170;i++){
        const [a,d]=ground.move([x,v],0,dir*.115,floor)
        assert.ok(Math.abs(a-x)<.0001,'drift on straight flight')
        const y=ground.at(a,d,floor)
        assert.ok(y!==null&&Math.abs(y-floor)<.128,'rise at '+d)
        assert.ok(dir*(y-floor)<1e-5,'unexpected height reversal')
        floor=y
        v=d
      }
      if(dir<0)assert.ok(v>rear+.49&&v<rear+.51&&floor===crest,'upper guard')
      else assert.ok(v>foot+1&&floor===.11,'return to courtyard')
    }
  }
  const far=inspectMarker(false)
  assert.equal(inspectMarker(true),far)
  console.log('Hanya marker and stair, ray checks per detail level',far)
}
