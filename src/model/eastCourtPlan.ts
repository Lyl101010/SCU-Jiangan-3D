import eight from '../../data/east-eight.json'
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

export const eightWall=frame(eight.origin as Point,Math.atan2(-eight.edge[1],eight.edge[0]))
const definitions=[
  {site:'east',rows:saplings},
  {site:'six',rows:sixSaplings},
  {site:'eight',rows:[...eight.saplings,...eight.verge.map(row=>row.slice(2))]}
]
// Only the paired halls have raised beds. Each new tower has six stems
// against its front, then a few less detailed trees along the street.
export const eastDistance=[.20,.29,.50] as const
export const eastTrees=definitions.flatMap(({site,rows})=>rows.map(([x,z,height,width],i)=>{
  const band=site==='east'?0:i<6?1:2
  return {x,z,height,width,site,band,distance:eastDistance[band],soil:!band&&i>=2?planting.soil:0}
}))
const index=new Map(eastTrees.map(t=>[Math.round(t.x*10)*1e5+Math.round(t.z*10),t]))
export const eastTree=(x:number,z:number)=>x>=-17&&x<=249&&z> -562&&z< -493?
  index.get(Math.round(x*10)*1e5+Math.round(z*10)):undefined

// The grass between the paving and the curb on the left of the hall is
// narrow. Point the longest pole along the grass. The same three ground
// coordinates limit the walk and the low aerial camera.
export const sixSupports=()=>towerSupports(sixWall,'six')
export const eightSupports=()=>towerSupports(eightWall,'eight')
function towerSupports(w:typeof sixWall,site:string){
  return eastTrees.filter(t=>t.site===site&&t.band===1).map(({x,z,height,width,soil},i)=>{
    const [u,v]=w.local([x,z])
    const h=Math.min(1.86,.321*height)
    const r=height*width*(height>=8?.024:.021)+.009
    const dir=i%2?1:-1,reach=.87+.054*(i%3),side=i<3?.29:.58
    const feet=[[dir*reach,.012],[-dir*.621*reach,side],[-dir*.598*reach,-side]]
    const outline=feet.map(([du,dv])=>w.q(u+du,v+dv))
    return {u,v,h,r,soil,feet,outline}
  })
}
