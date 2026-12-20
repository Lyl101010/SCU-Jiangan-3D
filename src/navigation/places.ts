import type { Campus, Point } from '../core/types'
import { frameView, type View } from '../core/views'
import { approaches } from './landings'
import { broadFace } from '../model/facade'
import { hasCourtGate } from '../model/westGatePlan'
import { family } from '../model/registry'
import { frame } from '../model/api'
import { directory, type Place } from './directory'
export { categories, placeId, popular, search, stops, type Place } from './directory'

/** Attach verified approaches and 3D sightlines only for the walkthrough. */
export function catalog(data:Campus){
  const all=directory(data)
  for(const p of all){
    if(approaches[p.id])Object.assign(p,approaches[p.id])
    // Use the same exterior wall as walkPoint. The centre of a bent or
    // elongated footprint may be well outside the opening field of view.
    if(p.rank>0&&p.block&&!p.walk&&!p.look&&['facade','west-courts'].includes(family(p.block))){
      const face=broadFace(p.block)
      if(face.w>10)p.look=face.center
    }
  }
  return all
}

export function visit(p:Place,ratio:number):View{
  const framed=p.view&&frameView(p.view,ratio)
  if(framed)return framed
  if(hasCourtGate(p.id)&&p.walk&&p.look){
    return {eye:[p.walk[0],3.6,p.walk[1]],aim:[p.look[0],3.8,p.look[1]],fov:ratio<1?65:53}
  }
  const [x,z]=p.point
  const r=Math.max(24,...(p.shape?.[0].map(([px,pz])=>Math.hypot(px-x,pz-z))||[52]))
  const yaw=p.block?broadFace(p.block).yaw+.33:.36
  const range=Math.min(r,135)*(ratio<1?2.66:1.52)+p.y*.74
  return {eye:frame([x,z],yaw).p(0,p.y+range*.68,range),aim:[x,p.y*.35,z],fov:50}
}
export function walkPoint(p:Place):Point{
  if(p.walk)return p.walk
  if(!p.block)return p.point
  const front=broadFace(p.block)
  return frame(front.center,front.yaw).q(0,Math.min(17,front.w*.44+6))
}
