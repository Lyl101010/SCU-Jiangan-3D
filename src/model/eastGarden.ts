import {planting as spec} from '../../data/east-court.json'
import type {Model} from './api'
import {courtWall} from './eastCourtPlan'
import {eastStakes} from './eastStakes'
import {cutHedge} from './cutHedge'

const {p}=courtWall
const {soil,opposite:[offset,slope]}=spec
// Both rows have a darker return next to the building. Colour placement
// and trimmed height are estimates from the three views of the lane.
const tones=[
  [0x788740,0x6a4553],[0x8ca937,0x684551],
  [0x694a54,0x72933e],[0x795066,0x78983c],
  [0x688444,0x83a640],[0x77a338,0x664752],
  [0x754959,0x709044],[0x789343,0x638443]
]

/** Keep the extents, gaps and contact shadow in scripts/geo/east_court.py
 * and this mesh in the same wall frame. The two sides are not parallel. */
export function eastGarden(m:Pick<Model,'quad'>,detail:boolean){
  if(detail)eastStakes(m)
  for(const [i,heights] of spec.heights.entries()){
    const side=i%2,range=side?spec.five:spec.four
    const [a,b]=spec.beds[i>>1]
    const line=(u:number,k:number)=>side?offset+u*slope-range[k]:range[k]
    const floor=(u:number,k:number)=>p(u,soil,line(u,k))
    m.quad(floor(a,1),floor(b,1),floor(b,0),floor(a,0),side?0x6a6d42:0x676b3e,'foliage')
    for(const [k,h] of heights.entries()){
      const left=a+spec.endMargin,right=b-spec.endMargin
      const gap=spec.gaps.find(([j,t])=>j===i&&t===k)
      const strips=gap?[[left,gap[2]],[gap[3],right]]:[[left,right]]
      const width=spec.widths[side][k]
      const v=(u:number)=>line(u,k)+(k?-1:1)*(spec.sideMargin+.5*width)
      const shift=soil-.182
      const point=(x:number,y:number,u:number)=>p(u,y+shift,v(u)-x)
      for(const [x0,x1] of strips){
        if(x1-x0<=.1)continue
        cutHedge(m,0,.5*(x0+x1),width,x1-x0,h-shift,tones[i][k],
          12556+739*i+371*k+Math.round(x0*100),detail?'row':'far',point)
      }
    }
  }
}
