import {seeded} from '../core/geometry'
import type {Vec} from '../core/types'

/** The slim tree in front of the Wenxiang corner leans towards the arch.
 * Feet and top in data/east-approach-study.json. Lateral arms and the
 * remaining leaf clusters are estimates, in the same units as boughs.json. */
export function thinCrown():[number[],number[]]{
  const wood:number[]=[],sprigs:number[]=[],random=seeded(13972)
  const point=(p:Vec)=>p.map(x=>Math.round(x*1e4))
  const arm=(a:Vec,b:Vec,r:number,t:number)=>wood.push(...point(a),...point(b),Math.round(r),Math.round(t))
  const tip=(p:Vec,r:number)=>sprigs.push(...point(p),Math.round(r))
  const place=([x,y,z]:Vec,angle:number,w:number,h:number):Vec=>[
    x+Math.cos(angle)*w,y+h,z+Math.sin(angle)*w,
  ]
  const stems:Vec[]=[
    [0,0,0],[-.004,.18,.006],[-.025,.32,.011],[-.039,.40,.009],
    [-.045,.51,.003],[-.066,.59,.012],[-.065,.67,.02],[-.052,.766,.014],
    [-.078,.84,.007],[-.083,.909,.009],[-.079,.963,.016],[-.07,1,.011],
  ]
  const sizes=[211,190,161,137,117,103,74,63,51,34,20,6]
  for(let i=1;i<stems.length;i++)arm(stems[i-1],stems[i],sizes[i-1],sizes[i])
  for(let i=2;i<=10;i++){
    const count=i<9?3:2
    for(let j=0;j<count;j++){
      const angle=i*2.401+j*2.08+random()*.5,open=i>=8
      const reach=(.17+.136*random())*(1.32-i*.093)
      const rise=(.066+.074*random())*(i===10?.15:i===9?.36:i===8?.45:1)
      const a=stems[i]
      const b=place(a,angle,reach*.5,rise*.35)
      const c=place(b,angle+random()*.52-.26,reach*.5,rise*.65)
      arm(a,b,sizes[i]*.53,sizes[i]*.29)
      arm(b,c,sizes[i]*.29,8)
      // The upright central leader is almost bare. Side shoots are shorter,
      // leaving clear sky and the building visible through the upper fork.
      const bare=i>=8||i===7&&j===1||i===5&&j===1
      for(let k=0;k<(open?3:5);k++){
        const origin=k<2?b:c
        const side=angle+(k%2?1:-1)*(.32+random()*1.15)
        const branch=place(origin,side,.02+.063*random(),(.012+.026*random())*(i===10?.35:1))
        arm(origin,branch,11+random()*8,4)
        if(!bare){
          tip(branch,Math.round((i>=7?132:183)+random()*137))
          if(i<7&&k===2)tip(origin,267)
        }
      }
    }
  }
  return [wood,sprigs]
}
