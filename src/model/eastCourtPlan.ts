import {layout,saplings,sixSaplings,sixWall as wall,planting} from '../../data/east-court.json'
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
export const sixWall=frame(wall.origin as Point,Math.atan2(-wall.edge[1],wall.edge[0]))

// Only the ten trees inside the original paired beds start above ground.
// The near and distant forms share the same height, width, soil and
// squared-distance weights. The six tall trees form a second row. Keep
// the three closer lawn trees from extending into the first street view.
export const eastDistance=[.20,.29,.50] as const
export const eastTrees=[...saplings,...sixSaplings].map(([x,z,height,width],i)=>{
  const six=i>=saplings.length
  const band=six?(i<saplings.length+6?1:2):0
  return {x,z,height,width,six,band,distance:eastDistance[band],soil:!six&&i>=2?planting.soil:0}
})
const index=new Map(eastTrees.map(t=>[Math.round(t.x*10)*1e5+Math.round(t.z*10),t]))
export const eastTree=(x:number,z:number)=>x>=100&&x<=249&&z> -562&&z< -493?
  index.get(Math.round(x*10)*1e5+Math.round(z*10)):undefined

// The grass between the paving and the curb on the left of the hall is
// narrow. Point the longest pole along the grass. The same three ground
// coordinates limit the walk and the low aerial camera.
export function sixSupports(){
  return eastTrees.filter(t=>t.band===1).map(({x,z,height,width,soil},i)=>{
    const [u,v]=sixWall.local([x,z])
    const h=Math.min(1.86,.321*height)
    const r=height*width*(height>=8?.024:.021)+.009
    const dir=i%2?1:-1,reach=.87+.054*(i%3),side=i<3?.29:.58
    const feet=[[dir*reach,.012],[-dir*.621*reach,side],[-dir*.598*reach,-side]]
    const outline=feet.map(([du,dv])=>sixWall.q(u+du,v+dv))
    return {u,v,h,r,soil,feet,outline}
  })
}
