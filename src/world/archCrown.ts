import {seeded} from '../core/geometry'
import type {Vec} from '../core/types'

/** Tall and relatively open crowns framing the east gate in SCU 1701.
 * The individual limbs are estimates. As in the other groves, horizontal
 * coordinates use the local spread and vertical coordinates the full height. */
export function archCrown():[number[],number[]]{
  const limbs:number[]=[],leaves:number[]=[],rng=seeded(170137)
  const point=(a:Vec)=>a.map(v=>Math.round(v*10000))
  const branch=(a:Vec,b:Vec,r:number,t:number)=>limbs.push(...point(a),...point(b),Math.round(r),Math.round(t))
  const leaf=(a:Vec,r:number)=>leaves.push(...point(a),Math.round(r*.72))
  const grow=([x,y,z]:Vec,a:number,d:number,lift:number):Vec=>[x+d*Math.cos(a),y+lift,z+d*Math.sin(a)]
  // A low fork doubles back toward the leader. The middle shoots leave
  // openings on either side of the trunk instead of a continuous shell.
  const stem:Vec[]=[[0,-.004,0],[-.002,.109,-.002],[.002,.195,-.006],
    [.004,.237,.001],[.012,.293,.003],[.009,.354,-.007],[.013,.416,-.003],
    [.031,.481,.014],[.037,.55,.022],[.029,.616,.009],[.016,.692,.011],
    [.028,.764,.018],[.044,.834,.021],[.037,.903,.018],[.05,.968,.025]]
  const taper=[322,274,237,205,174,165,137,126,107,94,81,64,51,31,9]
  for(let i=1;i<stem.length;i++)branch(stem[i-1],stem[i],taper[i-1],taper[i])
  const fork:Vec[]=[stem[2],[-.039,.295,-.008],[-.074,.393,.008],[-.124,.499,.016],[-.13,.616,.034],[-.099,.706,.045]]
  for(let i=1;i<fork.length;i++)branch(fork[i-1],fork[i],163-i*26,137-i*26)
  const fan=(from:Vec,angle:number,length:number,lift:number,r:number)=>{
    const elbow=grow(from,angle-.14,length*.42,lift*.32)
    const end=grow(elbow,angle+.12,length*.58,lift*.68)
    branch(from,elbow,r,r*.56)
    const terminal=Math.min(11,r*.34)
    branch(elbow,end,r*.56,terminal)
    for(let j=0;j<6;j++){
      const base=j<3?elbow:end
      const a=angle+(j%2?1:-1)*(.48+1.08*rng())
      const shoot=grow(base,a,.033+.059*rng(),.009+.037*rng())
      const radius=j<3?Math.min(15,r*.39):terminal*.81
      branch(base,shoot,radius,radius*.39)
      for(let k=0;k<2;k++){
        const twig=grow(shoot,a+k*2.3,.014+.036*rng(),rng()*.032-.013)
        leaf(twig,165+rng()*158)
      }
      if(j%3===0)leaf(base,304)
    }
  }
  for(let i=2;i<=13;i++){
    const level=stem[i][1]
    const size=level<.4?.245:level<.64?.283:level<.8?.208:level<.9?.156:.064
    const count=i<=3||i===9||i>=12?2:3
    for(let j=0;j<count;j++){
      const a=i*2.39996+2.09*j+rng()*.61
      const lift=(.052+.068*rng())*(i===13?.23:i===12?.66:1)
      fan(stem[i],a,size*(.59+.62*rng()),lift,taper[i]*.37)
    }
  }
  for(let i=1;i<fork.length;i++)
    fan(fork[i],i*2.4+.4,.099+.117*rng(),.063+rng()*.064,59-i*7)
  leaf(stem[14],222)
  // The upper limbs narrow and the leader leans slightly to one side.
  // Use the same transform at both ends of every limb and at the shoots.
  function taperTop(data:number[],stride:number,start=0){
    for(let i=start;i<data.length;i+=stride){
      const y=data[i+1]*.0001
      const u=Math.min(1,Math.max(0,(y-.60)/.32))
      const width=1-.53*u*u*(3-2*u)
      data[i]=Math.round(data[i]*width-1180*u*u)
      data[i+2]=Math.round(data[i+2]*width)
    }
  }
  taperTop(limbs,8)
  taperTop(limbs,8,3)
  taperTop(leaves,4)
  return [limbs,leaves]
}
