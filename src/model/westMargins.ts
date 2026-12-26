import type {Point,Polygon,Vec} from '../core/types'
import type {Model} from './api'
import {lanePoint,westLane as w} from './westLanePlan'

type Section={inner:Point,outer:Point}
const [width,top,course]=w.kerb
const [t0,tilt,lip]=w.apron
const R=w.width*.5

// In the northward frame the left normal points into the lawn.
// Cut back the edge at the two courtyard crossings and at the blue door.
function edging(line:number[][],height=top):{shape:Polygon,profile:Section[],height:number}{
  const normals=line.slice(1).map(([u,s],i):Point=>{
    const x=u-line[i][0],y=s-line[i][1],d=Math.hypot(x,y)
    return [-y/d,x/d]
  })
  const profile=line.map(([u,s],i)=>{
    const [x,y]=normals[i-1]??normals[0],[a,b]=normals[i]??normals[i-1]
    const weight=1/(1+x*a+y*b)
    const at=(d:number)=>lanePoint(u+d*(x+a)*weight,s+d*(y+b)*weight)
    // The paving ring uses centimetres. A small overhang conceals
    // the seam, even when the ring has rounded inwards on a bend.
    return {inner:at(-.022),outer:at(width-.022)}
  })
  const shape:Polygon=[[...profile.map(p=>p.inner),...profile.map(p=>p.outer).reverse()]]
  return {shape,profile,height}
}
const [entrance,exit]=w.access
export const laneMargins=[
  edging([...w.left,[-R,entrance-.014]]),
  edging([[-R,exit+.014],[-R,35.055]]),
  edging([[-R,40.57],[-R,77.9],[-3.35,79.56],[-3.76,80.83],[-4.3,81.87]]),
  edging([[4.3,81.87],[3.76,80.83],[3.35,79.56],[R,77.9],[R,45.03]]),
  edging([[R,39.48],...w.right]),
  edging([[-16.1,t0-16.1*tilt],[19.78,t0+19.78*tilt]],lip)
]

function interp([x,z]:Point,[a,b]:Point,t:number,y:number):Vec{
  return [x+(a-x)*t,y,z+(b-z)*t]
}

const fronts=[0x9d9b95,0xaaa6a1,0xa8a29e,0xb5b1ac,0xa4a59f]
const tops=[0xcac6be,0xc6c4c0,0xd4d0c9,0xc9c4bd]
export function westMargins(m:Model,detail:boolean){
  let k=0
  for(const {profile,height} of laneMargins){
    for(let j=1;j<profile.length;j++){
      const a=profile[j-1],b=profile[j]
      const len=Math.hypot(b.inner[0]-a.inner[0],b.inner[1]-a.inner[1])
      const n=detail?Math.max(1,Math.round(len/course)):1
      const e=(t:number,y:number)=>interp(a.inner,b.inner,t,y)
      const f=(t:number,y:number)=>interp(a.outer,b.outer,t,y)
      for(let i=0;i<n;i++){
        const t=i/n,u=(i+1)/n
        const part=(l:number,r:number,h:number,front:number,cap:number)=>{
          m.quad(e(l,-.013),e(r,-.013),e(r,h),e(l,h),front)
          m.quad(e(l,h),e(r,h),f(r,h),f(l,h),cap)
          m.quad(f(r,-.013),f(l,-.013),f(l,h),f(r,h),front)
        }
        // Change material across the joint without punching a hole
        // between adjacent pieces or doubling the top surface.
        const split=detail&&(i<n-1||j<profile.length-1)?u-.012/len:u
        part(t,split,height,fronts[k%5],tops[k%4])
        if(split<u)part(split,u,height,0x686663,0x746f67)
        k++
      }
      if(j===1)m.quad(f(0,-.013),e(0,-.013),e(0,height),f(0,height),0x938f87)
      if(j===profile.length-1)m.quad(e(1,-.013),f(1,-.013),f(1,height),e(1,height),0x958f89)
    }
  }
}
