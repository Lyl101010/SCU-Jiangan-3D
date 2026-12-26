import type {Vec} from '../core/types'
import {seeded} from '../core/geometry'

/** Compact clipped crown above a square planting bed. The two photographed
 * trees have a short clear stem, a wide skirt and a narrower upper tier.
 * The branching within that envelope is procedural. Like boughs.json,
 * all lengths are in units of 1/10,000 of the height above the soil. */
export function westCrown():[number[],number[]]{
  const rand=seeded(52426098),wood:number[]=[],leaves:number[]=[]
  const reach=([x,y,z]:Vec,angle:number,w:number,d:number):Vec=>[
    x+w*Math.cos(angle),y+d,z+w*Math.sin(angle)
  ]
  const point=(p:Vec)=>p.map(v=>Math.round(v*10000))
  function limb(a:Vec,b:Vec,r:number,t:number){
    wood.push(...point(a),...point(b),Math.round(r),Math.round(t))
  }
  function bud(p:Vec,r:number){
    leaves.push(...point(p),Math.round(r))
  }
  let origin:Vec=[0,0,0],r=235
  for(const [i,[height,radius,span,count]] of [
    [.045,188,0,0],[.205,159,0,0],[.277,136,.344,11],
    [.354,114,.356,11],[.452,98,.339,10],[.561,78,.286,8],
    [.649,63,.223,8],[.722,48,.186,7],[.783,35,.139,6],
    [.85,21,.082,4],[.918,9,.028,2]
  ].entries()){
    const base:Vec=[.011*Math.sin(i*.83),height,-.007*Math.sin(i*.52)]
    limb(origin,base,r,radius)
    origin=base;r=radius
    for(let j=0;j<count;j++){
      const angle=2.4*i+(j+.28*(rand()-.5))*Math.PI*2/count
      const w=span*(.87+.188*rand())
      const dy=Math.min(.093+rand()*.084,.936-height)
      const f=reach(base,angle,w*.34,.53*dy)
      const tip=reach(f,angle+(rand()-.5)*.52,w*.66,dy*.47-(i===2?.081:0))
      limb(base,f,r*.54,r*.27)
      limb(f,tip,r*.29,8)
      const size=338+rand()*65
      bud(tip,size)
      for(const side of [-1,1]){
        const fork=reach(f,angle+side*(.54+.4*rand()),w*.49,dy*(.23+rand()*.38))
        limb(f,fork,r*.19,6)
        bud(fork,size+690*w)
        const leaf=reach(tip,angle+side*1.48,w*.19,(rand()-.58)*.062)
        bud(leaf,260+rand()*98)
      }
      if(i%2===0)bud(f,412)
    }
  }
  return [wood,leaves]
}
