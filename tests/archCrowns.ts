import assert from 'node:assert/strict'
import * as T from 'three'
import {views} from '../src/core/views'
import {gateFrame} from '../src/model/axialPlan'
import {archSuns,onGate} from '../src/world/archCanopy'
import {archWells} from '../src/model/archGardenPlan'
import study from '../data/arch-crowns-study.json'

// The calibration camera is held fixed. Leaf height is a band, not the
// exact position of the handful of leaves at the top of a plume.
export function checkArchCrowns(){
  const [width,height]=study.viewport
  const shot=views.gate
  const c=new T.PerspectiveCamera(shot.fov,width/height,.13,4700)
  c.position.fromArray(shot.eye)
  c.lookAt(...shot.aim)
  c.updateMatrixWorld()
  function pixel(i:number,h:number){
    const {u,v}=archWells[i]
    const p=new T.Vector3(...gateFrame.p(u,h,v)).project(c)
    return new T.Vector2((1+p.x)*width/2,(1-p.y)*height/2)
  }
  function solve(i:number,y:number){
    let a=0,b=30
    for(let j=0;j<22;j++){
      const h=(a+b)/2
      if(pixel(i,h).y>y)a=h
      else b=h
    }
    return (a+b)*.5
  }
  const dy=study.tolerancePx
  for(const row of [...study.trees,study.control]){
    const {well:i,root,tip}=row
    const {h}=archWells[i]
    const [x,y]=tip
    const base=pixel(i,.295)
    assert.ok(base.distanceTo(new T.Vector2(...root))<dy)
    const target=solve(i,y)
    const range=[solve(i,y+dy),solve(i,y-dy)]
    const current=pixel(i,h)
    assert.ok(h>range[0]&&h<range[1]&&Math.abs(current.x-x)<dy)
    if('before' in row)assert.ok(Math.abs(pixel(i,Number(row.before)).y-y)>105)
    console.log('Gate well',i,'crown estimate',target.toFixed(2),range.map(x=>x.toFixed(2)),
      'apex px',current.toArray().map(x=>x.toFixed(1)))
  }
  let rays=0
  for(const sun of archSuns){
    assert.ok(sun.v>0&&sun.u<0)
    for(const u of [-10.71,-6.94,0,6.94,10.71])for(const v of [-2.39,-1.21,0,2.08,2.39])
      for(let h=.04;h<12.51;h+=.41){
        const [x,y]=onGate(sun,u,v,h)
        assert.ok(x>788&&x<1132&&y>sun.y-244&&y<sun.y+100)
        // Follow the sunlight vector and the perpendicular canopy axis.
        const a=onGate(sun,u+sun.u*7,v+sun.v*7,h+7)
        const n=Math.hypot(sun.u,sun.v)
        const b=onGate(sun,u+sun.v/n,v-sun.u/n,h)
        assert.ok(Math.hypot(a[0]-x,a[1]-y)<1e-7)
        assert.ok(Math.hypot(b[0]-x-10*sun.across,b[1]-y+10*sun.lean)<1e-7)
        rays++
      }
  }
  console.log('Arch shade, two light directions and',rays,'atlas coordinates')
  const {well,top,before}=study.cut
  assert.ok(pixel(well,before).y>top&&pixel(well,archWells[well].h).y<top)
}
