import type { Point,Polygon } from '../core/types'
import { frame } from './api'
import {doorAxis,lower,swimFrame,swimYaw} from './swimSite'
export {lower,swimApproach,swimFrame,swimTarget,swimYaw} from './swimSite'

// Estimated from the two SCU corner views. The OSM polygon is a sports
// parcel. Its envelope is too large to use as the exterior wall.
export const floor=.094
export const terrace={u:39.3,v:29.90,base:floor+4.84,deck:floor+6.32}
export const roof={u:37.45,v:29.65,x:34,z:26.25}
// Pairs of top and cut-back edges in the two SCU views. The far side
// repeats the front, and the east repeats the observed west return.
export const fins={front:.42,side:.48,notch:.15,width:.134,count:80,returnCount:60}

// Heights read at intervals in the rectified facade. The recesses climb
// towards the end walls. Only the front and west elevations are in view.
export const frontSlots=[
  [[10.46,9.68,9.61,10.12,11.56,13.73,15.40,15.68],[.32,.41,.49,.39,.32,.12,0,0]],
  [[12.85,13.11,14.03,15.05,15.5,15.68,15.68,15.68],[.33,.44,.45,.39,.19,0,0,0]]
]
export const sideSlots=[
  [[10.42,9.48,8.86,8.81,9.19,9.36,9.95,11.37],[.37,.28,.14,.11,.06,.08,.20,.34]],
  [[12.95,11.84,11.37,11.32,11.85,13.32,14.83,15.60],[.38,.31,.21,.14,.11,.15,.16,0]]
]

// Each approach is tied to two structural bays. The second has a
// divider, the other flights have two outer handrails. Distances in m.
export const entrances=[
  [31.98,7.42], [32.09,5.90], [33.23,6.04], [33.91,6.68]
].map(([foot,railSpan],i)=>({
  x:doorAxis(i),half:railSpan/2+.108,foot,
  pane:lower.front+.25-(i?.088:0),width:i?8.09:8.16,lintel:floor+(i?3.56:3.63),
  rails:i===1?[-railSpan/2,0,railSpan/2]:[-railSpan/2,railSpan/2],
  count:4,run:.31,rise:.116
}))
export const entry=entrances[0]
export const entranceTop=floor+entry.rise*entry.count
export const railHeight=.84
export const railStart=lower.front+.57
// Position relative to the handrail. A narrower footprint by the rear
// wheel leaves the route from the public walk link entirely clear.
export const poolCycle={u:-1.28,v:30.553,turn:-.614,color:0xc4d437}
export const parked=frame(swimFrame.q(poolCycle.u,poolCycle.v),swimYaw+poolCycle.turn)
export const cycleFootprint:Polygon=[[
  parked.q(-.052,-.866),parked.q(.052,-.866),parked.q(.282,.156),
  parked.q(.282,.321),parked.q(.188,.705),parked.q(.048,.866),
  parked.q(-.048,.866),parked.q(-.188,.705),parked.q(-.282,.321),
  parked.q(-.282,.156),parked.q(-.227,-.19)
]]
export const pierWidth=1.16
export const pierEdge=-36.04
export const piers=Array.from({length:5},(_,i)=>28.42-9.73*i)

// [left, right, rear, front]. Planting alternates with true openings.
// Keep the path to the B1 doors and a continuous walk behind the piers.
export type Bed=readonly [number,number,number,number]
// Section of the white fascia, in (v, height above the apron). The last
// tread enters the terrace behind the visible end of the folded soffit.
export const sideStair:Bed=[-39,-36.55,-21.66,-6]
export const stairDeck=-5.36
export const stairBed:Bed=[-39.03,-36.19,-17.89,-11.87]
export const stairToe:Bed=[-37.7,-36.74,-12.98,-12.03]
export const stairHead:Bed=[-37.7,-36.74,-10.4,-9.45]
export const stairSoffit:Point[]=[
  [sideStair[2],0],[-19.44,0],[-18.79,.395],[-18.07,.867],[-15.18,.867],
  [-11.96,2.772],[-9.38,2.772],[sideStair[3],4.60],[stairDeck,4.84]
]
export const stairWall:Point[]=[
  [sideStair[2],.35],[-18.79,2.22],[-15.84,2.22],[-12.68,4.14],[-10.52,4.14],
  [-9.08,4.95],[-6.68,6.32],[stairDeck,6.32]
]
export const stairRail:Point[]=[
  [sideStair[2],1.07],[-18.79,2.43],[-15.84,2.43],[-12.68,4.35],[-10.52,4.35],
  [-9.08,5.16],[-6,6.98],[stairDeck,7.35]
]
// The treads themselves are behind the side wall in the two photos.
// Keep the three flights and both usable landings distinct in each LOD.
export const stairRuns=[
  {from:sideStair[2],to:-18.69,base:0,top:1.38,count:9},
  {from:-15.63,to:-12.36,base:1.38,top:3.29,count:12},
  {from:-10.26,to:stairDeck,base:3.29,top:6.32,count:18}
]

export function sectionHeight(points:Point[],v:number){
  for(let i=1;i<points.length;i++){
    const [to,h]=points[i]
    if(v<=to){
      const [from,g]=points[i-1]
      return g+(h-g)*Math.max(0,(v-from)/(to-from))
    }
  }
  return points[points.length-1][1]
}

export function terraceOutline(offset:number):Polygon{
  const {q}=swimFrame
  const u=terrace.u-offset,v=terrace.v-offset
  return [[q(-u,v),q(u,v),q(u,-v),q(sideStair[1],-v),q(sideStair[1],stairDeck),q(-u,stairDeck)]]
}

export const approachBeds:Bed[]=[
  [5.64,7.59,29.95,32.07],[13.78,16.46,29.95,33.21],[22.77,25.04,29.95,33.78]
]
export const arcadeBeds:Bed[]=[
  [-35.66,-33.51,24.03,27.15],
  [-35.86,-34.51,8.43,16.49],[-35.86,-34.51,-1.3,6.76],
  [-35.86,-34.51,-10.21,-2.97],
  [-30.99,-29.85,-20.62,15.23],
  [-39.19,-36.61,-32.7,-30.36],stairBed
]
export const lawn:Bed=[-37.94,-17.77,30.34,35.04]
export const border:Bed=[-16.64,-4.79,33.63,35.29]
export const swimBeds:Bed[]=[
  lawn,border,
  ...approachBeds,...arcadeBeds
]
const rect=([a,b,c,d]:Bed):Polygon=>{
  const {q}=swimFrame
  return [[q(a,c),q(b,c),q(b,d),q(a,d)]]
}

// A handle projects 242 mm beyond its pane and the wider main jamb
// 235.5 mm. Reserve a narrow strip only across each group of doors.
// Keep the same clearance when moving, even if handles are hidden.
const doorFronts=entrances.map(({x,pane,width,lintel})=>({
  plan:rect([x-width*.5,x+width*.5,lower.front,pane+.26]),lintel
}))

export function swimBarriers():Polygon[]{
  const {left,right,front,rear}=lower
  return [
    rect([left-.35,right+.35,rear-.35,front+.35]),
    ...piers.map(z=>rect([pierEdge,pierEdge+pierWidth,z-pierWidth,z])),
    ...doorFronts.map(d=>d.plan),...swimBeds.map(rect),cycleFootprint,
    rect([sideStair[0],sideStair[1],sideStair[2],stairBed[2]]),
    rect([stairToe[0],stairToe[1],stairToe[2],stairHead[3]]),
    ...entrances.flatMap(({x,foot,rails})=>rails.map(offset=>
      rect([x+offset-.045,x+offset+.045,railStart-.03,foot+.04])))
  ]
}

/** Preserve the stair well at the west return. Bands extend only from the
 * underside to the guard rail, so the camera may travel underneath. */
export function swimVolumes(height:number,add:(shape:Polygon,bottom:number,top:number)=>void){
  const {base,u}=terrace
  for(const shape of swimBarriers().slice(0,1+piers.length))add(shape,0,base)
  for(const d of doorFronts)add(d.plan,entranceTop,d.lintel)
  add(terraceOutline(0),base,height)
  add(rect([-roof.u,roof.u,-roof.v,roof.v]),height-1.76,height)
  add(rect([entry.x-5.1,entry.x+5.1,lower.front,lower.front+3]),floor+3.43,floor+3.7)
  add(cycleFootprint,entranceTop,entranceTop+1.055)
  for(const {x,half,foot,rails} of entrances){
    add(rect([x-half,x+half,lower.front,foot]),0,entranceTop)
    for(const u of rails)add(rect([x+u-.04,x+u+.04,railStart,foot]),0,entranceTop+railHeight)
  }
  const [a,b]=sideStair
  add(rect([stairToe[0],stairToe[1],stairToe[2],stairHead[3]]),0,floor+2.772)
  add(rect([-u,a,sideStair[3],stairDeck]),base,terrace.deck+1.07)
  for(let i=1;i<stairSoffit.length;i++){
    const [from,h]=stairSoffit[i-1],[to,end]=stairSoffit[i]
    const n=Math.max(1,Math.ceil((end-h)/.35))
    for(let j=0;j<n;j++){
      const rear=from+(to-from)*j/n,front=from+(to-from)*(j+1)/n
      add(rect([a,b,rear,front]),floor+h+(end-h)*j/n,
        floor+sectionHeight(stairRail,front)+.04)
    }
  }
}

export function swimHeight(x:number,z:number){
  if(Math.abs(x-507.2)>54||Math.abs(z+178.39)>54)return 0
  const [u,v]=swimFrame.local([x,z])
  if(v>=lower.front&&v<=entrances[entrances.length-1].foot){
    for(const {x,half,foot,rise,run,count} of entrances){
      if(Math.abs(u-x)<half&&v<=foot)
        return floor+rise*Math.min(count,Math.floor((foot-v)/run)+1)
    }
  }
  if(Math.abs(u)<=terrace.u+.13&&Math.abs(v)<=terrace.v+.13)return floor
  return 0
}
