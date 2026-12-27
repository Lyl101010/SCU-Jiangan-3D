import {planting as spec} from '../../data/east-court.json'
import type {Model} from './api'
import {courtWall} from './eastCourtPlan'
import {eastStakes} from './eastStakes'
import {cutHedge} from './cutHedge'
import {eastHedge,rootSoil} from './eastHedge'

const {p}=courtWall
const {soil,opposite:[offset,slope]}=spec
// The broad rows and trimmed heights are estimates from the lane views.
const tones=[
  [0x879655,0x846577],[0x97b158,0x816374],
  [0x846774,0x829f59],[0x926d85,0x879f53],
  [0x7c965e,0x8aaa56],[0x8caf54,0x896577],
  [0x896776,0x809e5d],[0x86a058,0x74945e],
  [0x617e47,0x70a15b]
]

/** Keep the extents, gaps and contact shadow in scripts/geo/east_court.py
 * and this mesh in the same wall frame. The two sides are not parallel. */
export function eastGarden(m:Pick<Model,'quad'>,detail:boolean){
  if(detail){eastStakes(m);rootSoil(m)}
  for(const [i,heights] of spec.heights.entries()){
    const side=i%2,range=side?spec.five:spec.four
    const [a,b]=spec.beds[i]
    const line=(u:number,k:number)=>side?offset+u*slope-range[k]:range[k]
    const floor=(u:number,k:number)=>p(u,soil,line(u,k))
    if(detail){
      // Bury the change of soil colour under the sloping sides.
      const soilAt=(u:number,k:number)=>p(u,soil,line(u,k)+(k?-1:1)*(spec.sideMargin+spec.widths[side][k]-.15))
      m.quad(soilAt(a,0),soilAt(b,0),floor(b,0),floor(a,0),0x53482c,'foliage')
      m.quad(floor(a,1),floor(b,1),soilAt(b,1),soilAt(a,1),0x53482c,'foliage')
      m.quad(soilAt(a,1),soilAt(b,1),soilAt(b,0),soilAt(a,0),0x6c5f39,'foliage')
    }else m.quad(floor(a,1),floor(b,1),floor(b,0),floor(a,0),side?0x6a6d42:0x676b3e,'foliage')
    for(const [k,h] of heights.entries()){
      const left=a+spec.endMargin,right=b-spec.endMargin
      let strips=[[left,right]]
      for(const [bed,edge,start,end] of spec.gaps){
        if(bed!==i||edge!==k)continue
        strips=strips.flatMap(([a,b])=>[[a,Math.min(b,start)],[Math.max(a,end),b]])
          .filter(([a,b])=>b-a>.1)
      }
      const width=spec.widths[side][k]
      const v=(u:number)=>line(u,k)+(k?-1:1)*(spec.sideMargin+.5*width)
      const shift=soil-.182
      const point=(x:number,y:number,u:number)=>p(u,y+shift,v(u)-x)
      for(const [x0,x1] of strips){
        if(x1-x0<=.1)continue
        const seed=12556+739*i+371*k+Math.round(x0*100)
        if(detail){
          // SCU Security 1971, photo 5. The left bed changes from burgundy
          // to green along the front of the hedge. The rear is inferred.
          const tone=i===2?{left:0x98818c,split:12.56,right:0x91be68}:
            i===8?(k?0x7eb864:0x719958):tones[i][k]
          eastHedge(m,point,x0,x1,width,h-shift,tone,seed)
        }else cutHedge(m,0,.5*(x0+x1),width,x1-x0,h-shift,tones[i][k],seed,'far',point)
      }
    }
  }
}
