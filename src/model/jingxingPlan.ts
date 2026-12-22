import { bridgeFrame,bridgeYaw } from './axialPlan'
import {verge} from '../../data/qiming-garden.json'
import type { Point,Polygon } from '../core/types'

// The short face of Qiming A and the first part of Jingxing Road run
// nearly along local v. Keep both edges of the mapped drive unobstructed.
// Approximate group locations; no identity, fleet or occupancy data.
const {q}=bridgeFrame
const colours=[0x349abc,0xe1a938,0x2f3a45,0x439aaa,0x5378a1,0xd34d39,0xa4aead,0x3e454c]
const slots:[number,number,number,number][]=[
  [81.55,10.63,6,1],[81.55,19.27,5,1],[81.55,27.64,7,1],[81.55,37.09,4,1],
  [94.92,3.65,8,-1],[94.92,19.06,6,-1],[94.92,28.13,7,-1],
  [98.45,3.55,8,1],[98.45,18.97,6,1],[98.45,28.46,6,1]
]
const space=.916
const strip=(a:number,b:number,v:number,w:number):Polygon=>[[q(a,v),q(b,v),q(b,w),q(a,w)]]
export const jingxingCycles:{origin:Point,yaw:number,color:number}[]=[]
const obstacles:Polygon[]=[]
for(const [g,[u,v,n,side]] of slots.entries()){
  for(let j=0;j<n;j++){
    const i=g*13+j
    const across=u+.077*Math.sin(i*56.84)
    const station=v+j*space+.041*Math.sin(i*.86)
    const yaw=bridgeYaw+side*Math.PI/2+.146*Math.cos(i*4.37)
    const color=colours[(i*11+Math.floor(i*.29))%colours.length]
    jingxingCycles.push({origin:q(across,station),yaw,color})
  }
  // One continuous obstruction per cluster, including wheel and handlebar
  // overhangs. The gaps between clusters stay open.
  obstacles.push(strip(u-.99,u+.99,v-.408,v+(n-1)*space+.408))
}

export const vergePlots=Array.from({length:verge.rows},(_,i)=>({
  u:verge.u+verge.stepU*i,v:verge.v+verge.stepV*i,length:verge.length,width:verge.width
}))
for(const {u,v,length:l,width:w} of vergePlots)
  obstacles.push(strip(u-w/2,u+w/2,v-l/2,v+l/2))
export const jingxingBarriers=obstacles
