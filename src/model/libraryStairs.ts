import type {Ring, Vec} from '../core/types'
import type {Model} from './api'

// The side photograph shows eight risers. Keep the existing footprint and
// landing, dividing the height *above* the pale paving into equal rises.
export const stair={top:1.5,grade:.065,half:43.575,run:3.6,count:8,columns:176,repeat:16}
const rise=(stair.top-stair.grade)/stair.count
const tread=stair.run/stair.count
export const riserFront=(x:number)=>6-2.05*(x/stair.half)**2

/** Put the walking surface through each tread centre. Start half a
 * tread before the first riser and meet the landing half a tread early. */
export function stairHeight(u:number,v:number){
  if(Math.abs(u)>stair.half||v<-.5)return 0
  const steps=(riserFront(u)-v)/tread+.5
  if(steps<0)return 0
  return stair.grade+rise*Math.min(stair.count,steps)
}

type Place=(x:number,y:number,z:number)=>Vec

/** Follow the arc from the lower face up, across the bevel and to the
 * joint at the back. A stone keeps its U coordinate round all three faces.
 * There are no internal walls between adjacent courses. */
export function libraryStairs(m:Model,p:Place,detail:boolean):Ring{
  const {half,grade,run,count,columns,repeat}=stair
  // Maximum arc error in plan is 1.1 mm nearby, 8.1 mm in motion.
  const segments=detail?44:16
  const rim:Ring=[]
  for(let i=0;i<=segments;i++){
    const x=half*(2*i/segments-1)
    rim.push([x,riserFront(x)-run])
  }
  const bevel=detail?.014:0
  for(let row=0;row<count;row++){
    const low=row?grade+row*rise:0, high=grade+(row+1)*rise
    const front=row*tread
    const panel=(i:number,h0:number,d0:number,v0:number,h1:number,d1:number,v1:number,
                 color:number,base:number,cap:number)=>{
      const [a,r]=rim[i],[b,s]=rim[i+1]
      const u=i*columns/(segments*repeat),w=(i+1)*columns/(segments*repeat)
      m.quad(p(a,h0,r+run-d0),p(b,h0,s+run-d0),
        p(b,h1,s+run-d1),p(a,h1,r+run-d1),color,'paving',
        [u,(row+v0)/count,w,(row+v1)/count],[base,base,cap,cap])
    }
    for(let i=0;i<segments;i++){
      panel(i,low,front,.042,high-bevel,front,.313,0xa99f97,.65,1.02)
      if(bevel)panel(i,high-bevel,front,.313,high,front+bevel,.345,0xb9afa4,1,1.1)
      panel(i,high,front+bevel,.345,high,front+tread,.958,0xaaa098,1.04,.81)
    }
    // Cap both ends down to the ground, including the short chamfer.
    for(const side of [-1,1]){
      const x=side*half,v=riserFront(x)-front
      const face=(a:number,ha:number,b:number,hb:number)=>{
        if(side<0)[a,ha,b,hb]=[b,hb,a,ha]
        m.quad(p(x,0,v-a),p(x,0,v-b),p(x,hb,v-b),p(x,ha,v-a),0x9b8f86,
          'paving',[0,(row+.05)/count,1/repeat,(row+.31)/count])
      }
      if(bevel)face(0,high-bevel,bevel,high)
      face(bevel,high,tread,high)
    }
  }
  return rim
}
