import type {Polygon} from '../core/types'
import type {frame} from './api'
import {eastSixGate} from './eastTowerPlan'

// Three risers in the two 2024 drill views. The paving is at .056.
// The top landing keeps the former front edge. Continue both lower
// treads round the sides so a walker can approach along the wall.
export const sixSteps=[
  {base:.056,top:.186,front:2.23,width:eastSixGate.width+1.304},
  {base:.186,top:.316,front:1.92,width:eastSixGate.width+.684},
  {base:.316,top:.446,front:1.61,width:eastSixGate.width+.064}
] as const
export const sixSill=sixSteps[2].top

export function sixTreads({q}:ReturnType<typeof frame>){
  return sixSteps.map(({top,width,front})=>{
    const l=eastSixGate.x-width/2,r=l+width
    const plan:Polygon=[[q(l,0),q(r,0),q(r,front),q(l,front)]]
    return {plan,top}
  })
}
