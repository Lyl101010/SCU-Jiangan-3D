import type {Point,Polygon} from '../core/types'
import {frame,type Model} from './api'
import {lanePoint,westLane,westLaneYaw} from './westLanePlan'

export const westGrates=westLane.grates.map(([u,s,w,d,angle])=>{
  const center=lanePoint(u,s)
  const yaw=westLaneYaw+angle
  const {p,q}=frame(center,yaw)
  const a=w*.5+.024,b=d*.5+.024
  const shape:Polygon=[[q(-a,-b),q(a,-b),q(a,b),q(-a,b)]]
  return {center,yaw,w,d,p,q,shape,height:.11}
})

export const westCovers=[false,true].flatMap(lawn=>
  (lawn?westLane.lawnCovers:westLane.covers).map(([u,s,r],i)=>{
    const center=lanePoint(u,s),yaw=westLaneYaw+.241+1.532*i
    const {p,q}=frame(center,yaw)
    const shape:Polygon=[Array.from({length:24},(_,k):Point=>
      q(r*Math.cos(k*Math.PI/12),r*Math.sin(k*Math.PI/12)))]
    const y=lawn?.121:.089
    return {center,p,q,yaw,r,y,shape,height:y+.007,lawn}
  }))

/** Recessed storm grates on both sides. The second rotates with the
 * eastern curve. Neither one interrupts the contiguous walking surface. */
export function westDrainage(m:Model){
  for(const {p,yaw,w,d} of westGrates){
    m.box(p(0,.079,0),[w+.048,.021,d+.048],0x81796f,yaw,'stone')
    m.box(p(0,.093,0),[w,.017,d],0x252626,yaw,'metal')
    for(const dir of [-1,1]){
      m.box(p(dir*(w-.024)*.5,.1,0),[.024,.026,d],0x786e68,yaw,'metal')
      m.box(p(0,.1,dir*(d-.025)*.5),[w-.048,.026,.025],0x7b726d,yaw,'metal')
    }
    for(const i of [-1,0,1]){
      m.box(p(0,.104,i*d*.239),[w-.048,.013,.029],0x6c6460,yaw,'metal')
    }
    for(let i=-4;i<=4;i++){
      m.box(p(i*(w-.046)/10,.105,0),[.016,.017,d-.05],0x8a8076,yaw,'metal')
    }
  }
  for(const {p,yaw,r,y,lawn} of westCovers){
    // Dark outer rebate, shallow raised centre, keyhole slots, and
    // short anti-slip ridges. No inferred wording or utility markings.
    m.cylinder(p(0,lawn?.042:.072,0),r+.017,lawn?.138:.029,0x534a45,'metal',r,24)
    m.cylinder(p(0,y-.009,0),r-.014,.019,0x85776b,'metal',r-.024,24)
    m.cylinder(p(0,y-.004,0),r-.052,.014,lawn?0x5c514a:0x786a63,'stone',r-.056,24)
    for(const dir of [-1,1]){
      m.box(p(dir*(r-.087),y+.005,0),[.024,.006,.071],0x282826,yaw,'metal')
      for(let j=-2;j<=2;j++){
        const d=.234-.013*j*j
        m.box(p(.069*dir,y+.006,.058*j),[d*.47,.009,.009],0x88776d,yaw,'metal')
      }
    }
  }
}
