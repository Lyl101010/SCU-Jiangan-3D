import type {Ring} from './types'
import {frame} from '../model/api'

export const thirdId='w604433995'
export const thirdBays=(width:number)=>Math.round(width/4.43)
// Approximate SCU 1971, photos 6–7. Use the same cuts for picking and cameras.
export const thirdRoof={low:10.17,high:14.24,start:30.47,end:43.16}
// Photo 7 cuts the second roof off. Its end and parapet are estimated.
export const thirdSouth={start:58.95,end:76.45,high:13.71}
export const thirdShade={start:.7,end:22.3,lower:3.08,upper:3.36,depth:1.23}

/** Street u starts at the north-west tip (vertex 0) and increases towards
 * vertex 7. v is positive out to the street. Keep the small kink at 5–6. */
export function thirdPlan(r:Ring){
  const yaw=Math.atan2(r[7][1]-r[0][1],r[0][0]-r[7][0])
  const front=frame(r[0],yaw)
  const q=(u:number,v=0)=>front.q(-u,v)
  const p=(u:number,h:number,v=0)=>front.p(-u,h,v)
  const width=-front.local(r[7])[0]
  const back=frame(r[2],Math.atan2(r[2][1]-r[3][1],r[3][0]-r[2][0]))
  const cut=back.q(back.local(r[5])[0],0)
  const main=[cut,r[3],r[4],r[5]]
  const [u1,v1]=front.local(r[1]),[u2,v2]=front.local(r[2])
  const rear=(u:number)=>q(u,v1+(v2-v1)*(-u-u1)/(u2-u1))
  const {start,end}=thirdRoof
  const a=q(start),b=q(end),c=rear(start),d=rear(end)
  const t=thirdSouth,e=q(t.start),f=q(t.end),g=rear(t.start),h=rear(t.end)
  const parts=[
    {ring:[r[0],r[1],c,a],u0:0,height:thirdRoof.low},
    {ring:[a,c,d,b],u0:start,height:thirdRoof.high},
    {ring:[b,d,g,e],u0:end,height:thirdRoof.low},
    {ring:[e,g,h,f],u0:t.start,height:t.high},
    {ring:[f,h,r[2],cut,r[5],r[6],r[7]],u0:t.end,height:thirdRoof.low}
  ]
  const strip=(l:number,h:number,s:number,t:number):Ring=>[q(l,s),q(h,s),q(h,t),q(l,t)]
  return {main,parts,p,q,width,yaw,strip}
}
