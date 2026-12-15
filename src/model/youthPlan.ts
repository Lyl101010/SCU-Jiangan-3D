import type { Point, Polygon, Ring } from '../core/types'
import { frame } from './api'

/** Local origin at the centre of the curved lobby. +v faces the bridge. */
export const diningCenter:Point=[-658.10,314.68]
export const diningYaw=1.820265
export const dining=frame(diningCenter,diningYaw)
export const radius=25.7,chord=8.73,bays=37
export const halfArc=Math.acos(chord/radius),bayAngle=2*halfArc/bays
export const portals=[-12,-6,0,6,12].map(i=>i*bayAngle)
export const treads=[
  {r:radius+1.06,base:.01,top:.212},
  {r:radius+.62,base:.205,top:.365}
]
export const paving={width:22.36,depth:76.38,center:64.86,first:28.24,pitch:4.81,bands:16}

export function sectorAngle(i:number,r:number,n=bays){
  return Math.acos(chord/r)*(2*i/n-1)
}
export function sector(r:number,n=bays):Ring {
  return Array.from({length:n+1},(_,i)=>{
    const a=sectorAngle(i,r,n)
    return dining.q(r*Math.sin(a),r*Math.cos(a))
  })
}

/** The survey outline is a coarse polygon. Keep it and protect any
 * protruding glazing and the tangent portal walls in front of it. */
export function diningBarriers():Polygon[]{
  const result:Polygon[]=[[sector(radius)]]
  for(const a of portals){
    const {q}=frame(dining.q(radius*Math.sin(a),radius*Math.cos(a)),diningYaw+a)
    result.push([[q(-2.64,-.3),q(2.64,-.3),q(2.64,.27),q(-2.64,.27)]])
  }
  return result
}

/** Distance to a straight segment of a discretized step, including the
 * stagger of the two radii at the rear wall. Used only beside the lobby. */
function onTread(u:number,v:number,r:number) {
  const da=2*Math.acos(chord/r)/bays
  const a=Math.round(Math.atan2(u,v)/da)*da
  return u*Math.sin(a)+v*Math.cos(a)<=r*Math.cos(da/2)
}
export function youthHeight(x:number,z:number) {
  if(x< -658||x> -548||z<257||z>343)return 0
  const [u,v]=dining.local([x,z]),s=Math.abs(u)
  if(v>=chord&&u*u+v*v<=treads[0].r**2)
    for(let i=treads.length-1;i>=0;i--)if(onTread(u,v,treads[i].r))return treads[i].top
  if(s>11.2){
    const a=Math.abs(s-16.1),b=Math.abs(v-49.12)
    if(Math.abs(a-2.036)<=.059&&b<=17.635||Math.abs(b-17.59)<=.058&&a<=2.005)return .1985
    if(a<=2.025&&b<=17.59)return .1465
    return 0
  }
  const i=Math.round((v-paving.first)/paving.pitch)
  if(s<=11.19&&i>=0&&i<paving.bands&&Math.abs(v-(paving.first+i*paving.pitch))<=.137)return .131
  if(Math.abs(v-paving.center)>paving.depth/2)return 0
  if(s<=.106||Math.abs(s-11.08)<=.106)return .1235
  return s<=paving.width/2?.1125:0
}
