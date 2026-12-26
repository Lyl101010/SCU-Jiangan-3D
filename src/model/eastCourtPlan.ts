import {layout,saplings,planting} from '../../data/east-court.json'
import type {Point} from '../core/types'
import {frame} from './api'

export const courtPlan=layout
const {origin,edge,rake,crossing}=layout
export const courtYaw=Math.atan2(-edge[1],edge[0])
export const courtWall=frame(origin as Point,courtYaw)
// U perpendicular to the driveway joint, V along its visible edge.
export const apronOrigin=courtWall.q(crossing[0],crossing[1])
export const apronYaw=courtYaw+Math.atan(rake)
export const eastApron=frame(apronOrigin,apronYaw)

// A separate branch form only at these twelve positions. Outside trees
// retain the lawn level. The other ten rise from the soil between rows.
export const eastTrees=saplings.map(([x,z,height,width],i)=>({
  x,z,height,width,soil:i>=2?planting.soil:0
}))
const index=new Map(eastTrees.map(t=>[Math.round(t.x*10)*1e5+Math.round(t.z*10),t]))
export const eastTree=(x:number,z:number)=>x>=198&&x<=249&&z> -562&&z< -493?
  index.get(Math.round(x*10)*1e5+Math.round(z*10)):undefined

// Keep the small, open crowns in the same row visible down the
// residential lane. Weight squared distance both in the instance list
// and on the GPU. Unrelated trees keep their usual range and budget.
export const eastDistance=.20
