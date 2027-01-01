import {seeded} from '../core/geometry'
import type {Vec} from '../core/types'

/** Open canopy on the corner by the pool. Preserve sky between the upper
 * fork and the long lower limb. Only the outline facing the lane is visible
 * in the SCU photographs. Dimensions here are fractions of the tree. */
export function swimCrown():[number[],number[]]{
  const limbs:number[]=[],tips:number[]=[],random=seeded(61529)
  const point=(p:Vec)=>p.map(n=>Math.round(n*10000))
  const branch=(p:Vec,q:Vec,r:number,t:number)=>limbs.push(...point(p),...point(q),r,t)
  const axis:Vec[]=[[0,0,0],[-.009,.23,.004],[.002,.34,0],[.009,.44,-.01],
    [-.017,.56,.009],[-.009,.68,.005],[.006,.78,-.008],[-.027,.86,-.027],[-.016,.935,-.012]]
  const sizes=[192,158,128,109,96,82,63,45,21]
  for(let i=1;i<axis.length;i++)branch(axis[i-1],axis[i],sizes[i-1],sizes[i])

  function arm(index:number,end:Vec,full:number){
    const root=axis[index],angle=Math.atan2(end[2]-root[2],end[0]-root[0])
    const reach=Math.hypot(end[2]-root[2],end[0]-root[0])
    const place=([x,y,z]:Vec,turn:number,d:number,h:number):Vec=>
      [x+d*Math.cos(turn),y+h,z+d*Math.sin(turn)]
    const bend=place(root,angle+.4*random()-.2,reach*.38,(end[1]-root[1])*.61)
    const r=Math.ceil(sizes[index]*.44)
    branch(root,bend,r,Math.ceil(r*.52))
    branch(bend,end,Math.ceil(r*.52),9)
    for(let j=0;j<6;j++){
      const a=angle+(j%2===0?1:-1)*(.49+.59*random())
      const v=.44+random()*.56
      const joint=bend.map((x,k)=>x+(end[k]-x)*v) as Vec
      const twig=place(joint,a,(.04+.06*random())*full,random()*.059-.02)
      branch(joint,twig,15,6)
      for(let i=0;i<2;i++){
        const b=place(twig,a+2.05*i,.012+.034*random(),.019*random()-.006)
        branch(twig,b,6,2)
        tips.push(...point(b),Math.round((164+random()*160)*full))
      }
    }
  }
  // Wider spread over the lawn. Keep a high fork towards the asphalt.
  for(let i=0;i<11;i++){
    const f=i/10,a=1.23+(i*2.19%3.65),r=.31-.12*f
    arm(1+Math.floor(6*f),[r*Math.cos(a),.49+.449*f,r*Math.sin(a)],1.04)
  }
  arm(2,[.196,.48,-.132],.96)
  arm(3,[.192,.60,-.264],.68)
  arm(3,[.335,.649,-.018],.62)
  arm(4,[.101,.728,-.044],.968)
  arm(5,[.16,.922,-.126],.94)
  arm(6,[.151,.937,.068],.95)
  arm(7,[.098,.952,.164],1)
  return [limbs,tips]
}
