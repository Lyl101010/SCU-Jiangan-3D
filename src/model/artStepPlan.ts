import type { Polygon } from '../core/types'

// SCU College of Arts photograph 4. Width, run, landing and front wall
// are estimates relative to the previous two 2.04 m rises.
import {model as courtStep} from '../../data/hanya-stairs.json'
export {courtStep}
const {west,foot,width,run,landing,base,rise,rear,lip,thickness,high,rail}=courtStep
const east=west+width,mid=foot-run,second=mid-landing,top=second-run
const crest=base+2*rise
const rect=(a:number,b:number,c:number,d:number):Polygon=>[[[a,c],[b,c],[b,d],[a,d]]]
export function artStepBarriers(){
  return [
    rect(west-thickness,west,top,foot+lip),
    rect(east-.18,east,top-.55,foot),
    rect(east-.42,east,rear,rear+.41),
    rect(west-thickness,west,rear,rear+.41),
    rect(west-thickness,west,top-.55,top),
  ]
}

export function artStepVolumes(add:(p:Polygon,bottom:number,top:number)=>void){
  const [left,,pier,post,endWall]=artStepBarriers()
  add(post,0,crest)
  add(endWall,0,crest)
  add(rect(west,east,top-.55,top),0,crest)
  add(left,0,base+high)
  add(pier,0,crest)
  add(rect(west-thickness,east,rear,top),crest-.71,crest+rail)
  add(rect(west,east,mid-landing,mid),0,base+rise+rail)
  for(const [z,y] of [[foot,base],[second,base+rise]]){
    for(let k=0;k<5;k++){
      const v=z-run*k/5
      add(rect(west,east,v-run/5,v),0,y+rise*(k+1)/5+rail)
    }
  }
}

// The bay is open at the side of the landing. A pedestrian who
// enters it from the courtyard stays on the paving. The upper path ends
// against a parapet. Never carry a lower walker up to the landing.
export function artStairFloor(x:number,z:number,fromHeight?:number){
  if(x<west-.315||x>east+.315||z<rear-.315||z>foot)return
  if(z<top){
    if(fromHeight!==undefined&&fromHeight<1.8){
      if(z>top-.55-.315)return null
      return
    }
    if(x<west+.315||x>east-.495||z<rear+.495)return null
    return crest
  }
  if(x<west||x>east)return
  // The side walls are included in the ordinary ground collision grid.
  // Use the same continuous pitch on both mesh levels to keep the eye
  // from bobbing by one riser at every step.
  return base+rise*(Math.min(1,(foot-z)/run)+Math.max(0,(second-z)/run))
}
