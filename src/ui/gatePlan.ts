import type { Point, Polygon } from '../core/types'
import {gateFrame, gatePiers, bookU, bookV, bookWidth, bookDepth} from '../model/axialPlan'
import {southGate,southOpening,southGlass,southPiers,southCenter} from '../model/southGatePlan'
import {pavilions,panel,wall} from '../../data/east-entrance.json'

/** Small structures omitted from building counts. Use ground outlines,
 * so a visitor can distinguish a walkable opening from a gatehouse. */
export function gatePlans(){
  const plans:{id:string,plan:Polygon,fill:string}[]=[]
  const add=(id:string,plan:Polygon,fill='#b1967b')=>plans.push({id,plan,fill})
  const rect=(q:(u:number,v:number)=>Point,a:number,b:number,c:number,d:number):Polygon=>
    [[q(a,c),q(b,c),q(b,d),q(a,d)]]
  for(const base of gatePiers)add('east',base)
  const {edge,turn,end,front,rear,lip,tail,back,face}=wall
  const {left,right,z,depth}=southGlass
  const {x,offset,post,half}=southOpening
  for(const {side,axis,near,far} of pavilions){
    const east=(u:number,v:number)=>gateFrame.q(side*u,v)
    add('east',rect(east,bookU-bookWidth/2,bookU+bookWidth/2,bookV-bookDepth/2,bookV+bookDepth/2),'#a37566')
    add('east-entrance',rect(east,axis,panel.outer,near,far),'#91afb0')
    add('east-entrance',[[east(edge,rear),east(end,rear),east(end,back),east(tail,back),
      east(tail,face+.41),east(end,face+.41),east(end,lip),east(turn,lip),east(turn,front),east(edge,front)]])
  }
  const south='n8825322620'
  for(const side of [-1,1]){
    const q=(u:number,v:number)=>southGate.q(side*u,v)
    add(south,rect(q,left,right,z-depth/2,z+depth/2),'#91afb0')
    for(const u of [x-offset,x+offset])add(south,rect(q,u-post/2,u+post/2,-half,half))
    for(const [a,b] of southPiers)add(south,rect(q,a+side*.5,b+side*.5,.336-2.255,.336+2.255))
  }
  const {w,d}=southCenter
  add(south,rect(southGate.q,-w/2,w/2,-d/2,d/2),'#8aa06a')
  return plans
}
