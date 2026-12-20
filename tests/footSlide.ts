import assert from 'node:assert/strict'
import {frame} from '../src/model/api'
import type {Point} from '../src/core/types'
import {bridgeFrame,gateFrame} from '../src/model/axialPlan'
import {southGate} from '../src/model/southGatePlan'
import type {Ground} from '../src/navigation/ground'

/** Simulate the same held input split into different numbers of updates.
 * Use local axes only to measure results. The mover knows no wall angles. */
export function checkFootSlide(ground:Ground){
  const library=frame([-107.5,88.225],Math.atan2(60.63,62.72))
  const tree=frame([-148.1,124.5],.916)
  let trials=0,steps=0,error=0
  const run=(f:typeof library,from:Point,to:Point,count:number)=>{
    const [a,b]=f.q(...from),[x,z]=f.q(...to)
    let pt:Point=[a,b],h=ground.at(a,b)
    assert(h!==null)
    for(let i=0;i<count;i++){
      const next=ground.move(pt,(x-a)/count,(z-b)/count,h)
      const y=ground.at(...next,h)
      assert(y!==null,'walkable after contact '+[from,to,count,i,h,y])
      const substeps=Math.ceil(Math.hypot(x-a,z-b)/count/.19)
      assert(Math.abs(y-h)<=substeps*.46,'climb limited per movement step')
      assert(Math.hypot(next[0]-pt[0],next[1]-pt[1])<=Math.hypot(x-a,z-b)/count+.0001)
      pt=next;h=y;steps++
    }
    trials++
    return f.local(pt)
  }
  const wall=(f:typeof library,start:Point,target:Point,edge:number)=>{
    for(const n of [1,29,63,256,500]){
      const [u,v]=run(f,start,target,n)
      const delta=Math.hypot(u-target[0],v-edge)
      error=Math.max(error,delta)
      assert(delta<.003,'drift at '+[u,v]+' after '+n+' updates')
      const [x,z]=f.q(u,v),[a,b]=f.q(u,v+.37*Math.sign(start[1]-target[1]))
      const back=ground.move([x,z],a-x,b-z)
      assert(Math.hypot(a-back[0],b-back[1])<.0001,'stuck on retreat')
    }
  }
  wall(southGate,[0,-5],[0,4],-2.49)
  wall(southGate,[9.02,-8],[9.02,5],-.0255)
  wall(bridgeFrame,[-232,-9],[-232,-19],-13.02)
  wall(gateFrame,[3,-6],[3,3],-2.63)
  wall(library,[-4,5],[-4,-6],.315)
  for(const side of [-1,1]){
    wall(southGate,[-3*side,-5],[2.643*side,4],-2.49)
    wall(bridgeFrame,[-242,-9],[-242+6.72*side,-19],-13.02)
    // Straight into a trunk stops at the padded edge. A glancing hit
    // should bend around either side of it and continue on the far side.
    for(const n of [1,24,53,140]){
      const [u,v]=run(tree,[.26*side,-2],[.26*side,2],n)
      assert(Math.abs(u*side-.49)<.012&&Math.abs(v-1.81)<.023,'glancing at trunk '+[u,v])
    }
  }
  const [u,v]=run(tree,[0,-2],[0,2],50)
  assert(Math.abs(u)<.0001&&Math.abs(v+.49)<.0001)
  console.log('Walking contact',trials,'trials,',steps,'updates, max straight-edge drift',error.toFixed(5),'m')
}
