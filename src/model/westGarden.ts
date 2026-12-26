import type {Model} from './api'
import type {Vec} from '../core/types'
import {gardenCycle} from './westBike'
import {westFixtures} from './westFixtures'
import {westLamps} from './westLamps'
import {westDrainage} from './westDrainage'
import {westMargins} from './westMargins'
import {laneBeds,westLane,westLaneYaw} from './westLanePlan'

type Bed=typeof laneBeds[number]
const block=[0x999794,0x858788,0x939092,0x8e8b89,0x989891,0x878589,0x979497]
const slab=[0xe5e2dc,0xeee8e0,0xdededa,0xe7e4e3,0xe4dfd8]

/** A solid ring with a darker mortar core. Split faces into blocks without
 * duplicating hidden backs or leaving holes underneath the overhang. */
function surround(m:Model,bed:Bed,detail:boolean,index:number){
  const {top,p,ring,a,b}=bed,w=westLane.seatEdge,so=westLane.soil
  const low=top-.084,face=.066
  m.prism([ring(face),ring(w+.011)],.018,low-.018,0x676766,'stone')
  m.prism([ring(w+.006)],.027,so-.027,0x496033,'grass')
  if(!detail){
    m.prism([ring(0),ring(w)],low,top-low,0xe1dfda,'stone')
    return
  }
  m.prism([ring(.007),ring(w-.006)],low,top-low-.012,0x676567,'stone')
  // Four sides, each running rightwards to a mitred corner. The outer
  // edge is bevelled over the top 8 mm to catch the changing sky.
  for(let e=0;e<4;e++){
    const half=e%2?b:a
    const q=(x:number,y:number,inset:number):Vec=>e===0?p(x,y,b-inset):
      e===1?p(a-inset,y,-x):e===2?p(-x,y,inset-b):p(inset-a,y,x)
    const span=half-face
    for(let i=0;i<7;i++){
      const x=-span+2*span*i/7+.004,r=x+2*span/7-.008
      const colour=block[(i+e*3+index)%block.length]
      m.quad(q(x,.102,.061),q(r,.102,.061),q(r,low-.026,.061),q(x,low-.026,.061),colour)
    }
    m.quad(q(-span,.076,.058),q(span,.076,.058),q(span,.105,.058),q(-span,.105,.058),0x575451)
    for(let i=0;i<3;i++){
      const l=i===0?-half+.0015:-.42+(i-1)*.84+.002
      const r=i===2?half-.0015:-.42+i*.84-.002
      const stone=slab[(3*index+e+i)%slab.length]
      const left=(height:number,d:number)=>q(l+(i===0?d:0),height,d)
      const right=(height:number,d:number)=>q(r-(i===2?d:0),height,d)
      m.quad(left(top,.008),right(top,.008),right(top,w-.007),left(top,w-.007),stone)
      m.quad(left(top-.008,0),right(top-.008,0),right(top,.008),left(top,.008),0xf3eee5)
      m.quad(left(low,0),right(low,0),right(top-.008,0),left(top-.008,0),0xc4bcb7)
      m.quad(left(top,w-.007),right(top,w-.007),right(top-.007,w),left(top-.007,w),stone)
      m.quad(right(low,w),left(low,w),left(top-.007,w),right(top-.007,w),0x888687)
    }
  }
  // Soil contact just around the trunk. Use actual exported stem centres.
  const [x,z]=bed.root
  m.cylinder([x,so+.002,z],.194,.005,0x534634,'stone',.171,12)
  const greens=[0x516a32,0x64833a,0x444e23,0x779146]
  for(let i=0;i<38;i++){
    const u=.92*Math.sin(i*13.47+.29),v=.83*Math.sin(i*4.81)
    if(u*u+v*v<.056)continue
    const h=.015+.012*(1+Math.sin(i*1.72))
    for(let j=0;j<2;j++){
      const angle=westLaneYaw+i*1.42+j*1.571,x=Math.cos(angle),z=-Math.sin(angle)
      const sprig=(t:number,y:number)=>p(u+x*t+.4*y,so+y,v+z*t-.35*y)
      m.quad(sprig(-.05,0),sprig(.036,0),sprig(.012,h*.74),sprig(-.022,h),greens[(i+j)%4],'grass')
    }
  }
}

export function westGarden(m:Model,detail:boolean){
  westMargins(m,detail)
  westLamps(m,detail)
  westFixtures(m,detail)
  gardenCycle(m,detail)
  if(detail)westDrainage(m)
  laneBeds.forEach((bed,i)=>surround(m,bed,detail,i))
}
