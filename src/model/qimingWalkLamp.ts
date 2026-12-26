import {frame,type Model} from './api'
import type {Point} from '../core/types'
import {turfLevel,walkYaw} from './qimingWalkPlan'

/** SCU 35570 and the reverse view from B. The pair of slanting sheets,
 * shaded triangular opening, central strap and small fastener are visible.
 * The construction behind the strap and the two lateral faces are estimates. */
export function avenueLamp(m:Model,root:Point,cap:number,detail:boolean){
  const bottom=turfLevel-.006,high=cap-.019,toe=cap-.248,hood=cap-.101
  const edge=.113,rim=.118,crease=.085,slot=.009
  if(!detail){
    // Keep luminous triangles at the distant switch without building
    // individual folds, recesses, straps, and fasteners.
    const {p}=frame(root,walkYaw)
    m.box(p(0,(high+bottom)*.5,0),[.254,high-bottom,.254],0xd2bdae,walkYaw,'metal')
    m.box(p(0,(high+cap)*.5,0),[.279,cap-high,.279],0xe0d4c9,walkYaw,'metal')
    for(let i=0;i<4;i++){
      const {p}=frame(root,walkYaw+i*Math.PI*.5)
      m.quad(p(-slot,toe,.13),p(slot,toe,.13),p(.077,hood,.13),p(-.077,hood,.13),0x674840,'opal')
    }
    return
  }
  const lid:Point[]=[]
  const t=(hood-toe)/(high-toe)
  const lip=slot+(edge-slot)*t
  const d=crease+(rim-crease)*t
  for(let i=0;i<4;i++){
    const yaw=walkYaw+i*Math.PI*.5
    const {p,q}=frame(root,yaw)
    lid.push(q(-edge,rim),q(-.034,.141),q(.034,.141),q(edge,rim))
    const tint=i%2===0?0xd5c5b8:0xd7c8be
    m.quad(p(-edge,bottom,rim),p(-slot,bottom,crease),p(-slot,toe,crease),p(-edge,high,rim),tint,'metal')
    m.quad(p(slot,bottom,crease),p(edge,bottom,rim),p(edge,high,rim),p(slot,toe,crease),0xd8c1b5,'metal')
    m.quad(p(edge,bottom,rim),p(rim,bottom,edge),p(rim,high,edge),p(edge,high,rim),0xc8b6a8,'metal')
    m.quad(p(-slot,toe,crease),p(slot,toe,crease),p(lip,hood,d),p(-lip,hood,d),0x674840,'opal')
    m.quad(p(-lip,hood,d),p(lip,hood,d),p(edge,high,rim),p(-edge,high,rim),0xad9182,'metal')
    // Leave the centre rib proud of both panels. Tuck it into the
    // folded shell and stop just below the thin top plate.
    const top=cap-.031
    m.box(p(0,(bottom+top)*.5,.116),[.039,top-bottom,.078],0xd8c8b9,yaw,'metal')
    const screw=cap-.055
    m.quad(p(-.0062,screw-.007,.156),p(.0062,screw-.007,.156),
      p(.0062,screw+.007,.156),p(-.0062,screw+.007,.156),0x463932,'metal')
  }
  m.prism([lid],high,cap-high,0xe0d4c9,'metal')
}
