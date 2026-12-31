import {beds} from '../../data/canal-approach.json'
import {at,type Pass} from './placeFrame'
import {canalAxis,canalYaw} from './canalPlan'
import {cutHedge} from './cutHedge'

const greens=[0x648339,0x587633,0x678838,0x61823b,0x567633,0x6a893a]

/** The long axis of every bed runs across the promenade. The exposed
 * rim and the low crowns share their footprint with both cameras. */
export function approachHedges(pass:Pass){
  const {m,detail}=pass
  const {box,barrier,p}=at(pass,canalAxis.q(0,0),canalYaw)
  for(const [i,[u,start,end,width,h]] of beds.entries()){
    const v=(start+end)*.5,length=end-start
    barrier(u,v,width,length,h+.052)
    if(!m)continue
    box(u,.081,v,width,.196,length,0xa19a82)
    box(u,.166,v,width-.181,.048,length-.18,0x58422f)
    cutHedge(m,u,v,width-.235,length-.225,h,greens[i],74291+i*483,detail?'bed':'far',p)
  }
}
