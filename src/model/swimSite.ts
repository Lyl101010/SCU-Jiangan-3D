import type {Point,Polygon,Ring} from '../core/types'
import {frame} from './api'
import site from '../../data/aquatic-site.json'

// Share the estimated site, approach and lane with the map. Keep the
// trees, steps, materials and other 3D details out of its startup path.
export const swimYaw=site.yaw
export const swimFrame=frame(site.origin as Point,swimYaw)
export const lower=site.lower
export const doorAxis=(i:number)=>lower.left+(7+2*i)*lower.bay
const lane=doorAxis(0)-2.05
export const swimApproach:Point=swimFrame.q(lane,47.3)
export const swimTarget:Point=swimFrame.q(lane,lower.front)

const {q,local}=swimFrame

// Estimated in the frame fitted to the two SCU photographs. The ends
// outside both views stay on the existing forecourt.
export const serviceLane={
  left:-46.85,right:-40.62,corner:29.67,back:-30.03,top:.124,lip:.155,
  planting:site.bed as [number,number,number,number]
}
const drive=serviceLane

// The visible asphalt edge continues past the turn into the square.
// A small taper between the observed corner and foreground reconciles
// the two views. Outside that span, retain the street direction.
const end=drive.corner+10,inset=.36
export function asphaltEdge(v:number){
  return drive.right-inset*Math.min(1,Math.max(0,(v-drive.corner)/(end-drive.corner)))
}

/** Intersect the two straight road edges with the actual plaza boundary.
 * Both ends connect to existing surfaces. The pavilion cutout is to
 * the right of the road. The left strip has a new opening for the grass. */
function cut(ring:Ring,edge:number,side:number){
  const out:Ring=[],crossings:number[]=[]
  let [u,v]=local(ring[ring.length-1])
  for(const point of ring){
    const [x,z]=local(point)
    if((u<edge)!==(x<edge)){
      // Both intersection segments lie entirely beyond the taper.
      const across=side===1?asphaltEdge(Math.min(v,z)):edge
      const t=v+(z-v)*(across-u)/(x-u)
      out.push(q(across,t))
      if(side===1&&x<edge){
        const turn=[drive.corner,end].map(s=>q(asphaltEdge(s),s))
        out.push(...(t<drive.corner?turn:turn.reverse()))
      }
      crossings.push(t)
    }
    if((x-edge)*side>=0)out.push(point)
    u=x
    v=z
  }
  const range=crossings.sort((a,b)=>a-b)
  return {out,range}
}

/** A single street outline on the atlas and in the triangulated forecourt. */
export function swimStreet(apron:Polygon){
  const {left,right,planting:[a,b,c,d]}=drive
  const l=cut(apron[0],left,-1),r=cut(apron[0],right,1)
  const bed=[q(a,c),q(b,c),q(b,d),q(a,d)]
  const stops=[r.range[0],drive.corner,end,r.range[1]]
  const street=[q(left,l.range[0]),...stops.map(v=>q(asphaltEdge(v),v)),q(left,l.range[1])]
  return {l,r,bed,street,stops}
}
