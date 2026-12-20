import {parkedCycle} from './arenaCycles'
import type {Plane} from './collegeWall'
import {lawCycles} from './lawPlan'
import {palms,type Palm} from './palms'
import type {Vec} from '../core/types'

// The porch panorama shows a staggered row behind the approach handrail.
// Limit leaves on the masonry side while retaining the long projecting tips.
export function lawBed(f:Plane){
  const {m,box,p,detail}=f
  const a=32.94,b=41.94,z=1.583
  box(a,b,0,1.438,.511,z,0x777571,'facingPanel')
  box(a-.044,b+.044,1.396,1.52,z-.155,z+.038,0xc3b9ab,'stone')
  box(a,b,1.419,1.48,.674,z-.152,0x695541,'plaster')
  for(const x of [a,b]){
    box(x-.044,x+.044,1.378,1.52,.517,z-.156,0xb7afa7,'stone')
  }
  const u=Math.sin(f.yaw),v=Math.cos(f.yaw)
  const edge=f.q(0,.803),wall:Vec=[u,v,edge[0]*u+edge[1]*v]
  const group:Palm[]=[
    {root:p(34.78,1.48,1.232),r:.942,h:1.44,seed:522,feather:true,raised:.747,flatten:.428,wall},
    {root:p(37.41,1.48,1.232),r:1.097,h:1.73,seed:701,feather:true,raised:.747,flatten:.428,wall},
    {root:p(40.05,1.48,1.232),r:.905,h:1.621,seed:10099,feather:true,raised:.937,flatten:.428,wall}
  ]
  palms({m,detail},group)
  for(const {origin,yaw,level,color} of lawCycles)parkedCycle(m,detail,origin,level,yaw,color)
}

/** Use a dark reveal in each small vent. The rain shield and paired
 * handles sit forward of the glazing and behind the suspended canopy. */
export function lawHardware(f:Plane){
  if(!f.detail)return
  const {box}=f
  const iron=0x38454c,dull=0x616769,steel=0xc2c4bb
  for(let i=0;i<6;i++){
    const x=47.54+i*1.22
    for(const u of [x-.285,x+.285])box(u-.024,u+.024,10.89,11.66,-1.02,-.939,dull,'metal')
    box(x-.31,x+.31,11.58,11.67,-1.04,-.949,iron,'metal')
  }
  for(const x of [47.54,50.59,53.64]){
    box(x-.614,x+.614,12.758,12.792,-1.817,-1.322,dull,'metal')
    box(x-.42,x+.42,12.781,12.83,-1.733,-1.385,steel,'metal')
  }
  const bay=(54.03-47.16)/6
  for(let i=0;i<6;i++){
    const l=47.16+bay*i
    box(l+.023,l+bay-.023,1.331,1.472,-2.58,-2.447,dull,'metal')
    box(l+.052,l+bay-.05,1.548,3.566,-2.553,-2.522,i%3?0x385868:0x416070,'glass')
    box(l+.057,l+bay-.052,3.69,4.061,-2.544,-2.525,0x3c6078,'glass')
    const u=i%2?l+.133:l+bay-.133
    f.post(u,-2.408,2.042,2.982,.021,steel)
    for(const y of [2.15,2.883]){
      box(u-.031,u+.031,y-.032,y+.032,-2.544,-2.502,dull,'metal')
      box(u-.013,u+.013,y-.014,y+.014,-2.507,-2.408,steel,'metal')
    }
    for(const y of [2.056,2.957])f.post(u,-2.408,y,y+.011,.0221,dull)
  }
  box(47.07,54.12,1.316,1.354,-2.61,-2.26,0x8a8984,'metal')
  box(47.21,53.99,4.866,4.92,-2.783,-2.544,iron,'metal')
  box(47.09,54.1,6.014,6.133,.838,1.01,iron,'metal')
  for(const x of [46.67,54.52]){
    box(x-.407,x+.408,3.008,3.59,-1.061,-.999,0x816533,'metal')
    for(const y of [3.145,3.225,3.306,3.417])box(x-.204,x+.204,y,y+.023,-.98,-.957,0xa48a57,'metal')
  }
}
