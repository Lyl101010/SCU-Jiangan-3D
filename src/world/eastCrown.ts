import {seeded} from '../core/geometry'
import type {Vec} from '../core/types'

/** Upright, open tree with a clear lower stem and a fork about 40% of
 * the way up, from SCU 12556. The profile is an estimate, not a species
 * identification. Reuse the bark and leaflet buffers from the near grove. */
export function eastCrown():[number[],number[]]{
  const rng=seeded(12556),limbs:number[]=[],leaves:number[]=[]
  const raw=(p:Vec)=>p.map(n=>Math.round(n*10000))
  const branch=(a:Vec,b:Vec,r:number,t:number)=>limbs.push(...raw(a),...raw(b),Math.round(r),Math.round(t))
  const tip=(p:Vec,r:number)=>leaves.push(...raw(p),Math.round(r))
  const reach=([x,y,z]:Vec,a:number,d:number,h:number):Vec=>[x+d*Math.cos(a),y+h,z+d*Math.sin(a)]
  const trunk:Vec[]=[[0,-.006,0],[.001,.094,-.002],[-.003,.257,.003],[.003,.394,.003],
    [.016,.505,.018],[.009,.628,.031],[.019,.747,.026],[.041,.871,.029],[.029,.972,.04]]
  const sizes=[271,232,212,181,137,105,62,41,15]
  for(let i=1;i<trunk.length;i++)branch(trunk[i-1],trunk[i],sizes[i-1],sizes[i])
  // Basal forks leave a gap for the tie on the trunk. Smaller limbs rise
  // outward from each fork, with a few bare tips above the sprays.
  for(let i=0;i<13;i++){
    const level=i<4?3:i<7?4:i<10?5:i<12?6:7
    const angle=i*2.398+.23*rng()
    const radius=[.258,.207,.162,.118,.066][level-3]*(.84+.25*rng())
    const lift=[.305,.281,.224,.149,.061][level-3]*(.83+.27*rng())
    const main=trunk[level]
    const elbow=reach(main,angle+.14,radius*.52,lift*.36)
    const end=reach(elbow,angle-.16,radius*.48,lift*.64)
    const r=sizes[level]*.55
    branch(main,elbow,r,r*.66)
    branch(elbow,end,r*.66,14)
    for(let j=0;j<5;j++){
      const base=j<3?elbow:end
      const side=angle+(j%2?1:-1)*(.55+rng()*.91)
      const joint=reach(base,side,.023+.046*rng(),(.036+.056*rng())*(level>5?.56:1))
      branch(base,joint,24,12)
      for(let k=0;k<2;k++){
        const leaf=reach(joint,side+(k?1:-1)*(.43+.59*rng()),.017+.032*rng(),
          (.017+.04*rng())*(level>5?.58:1))
        branch(joint,leaf,12,4)
        if((i*5+j*3+k)%11>1)tip(leaf,(k?178:218)+112*rng())
      }
      if(j===1)tip(joint,222)
    }
    if(i%3)tip(end,222+rng()*66)
  }
  return [limbs,leaves]
}
