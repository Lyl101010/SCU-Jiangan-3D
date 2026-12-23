import {centre,yaw,scale,straightHalf,radius,lane,paintHeight} from '../../data/track-turn.json'
import {frame,type Model} from './api'
import type {Point} from '../core/types'

// Relative proportions from the ground photograph. The oval is scaled
// uniformly to fit the parcel. These figures cannot measure a lap.
export const track={
  centre:centre as Point,yaw,paintHeight,
  straight:straightHalf*scale,inner:radius*scale,width:lane*scale,
  line:.046,
  // Along the tangent past the southern transition, in lane widths.
  dashStart:.84,dashPitch:1.62,dashLength:.82,dashEnd:13,tick:4.62,tickOffset:.22,tickLength:.34,
  lightX:45.95,lightZ:44,lightTop:15,foot:.52
}
export const trackAxes=frame(track.centre,yaw)

/** High bank across the infield, second bank along the straight. The
 * short arm is offset inwards to clear the edge of the sports ground. */
export function trackLamp(m:Model,side:number,end:number){
  const {lightX,lightZ,lightTop:h,foot}=track
  const x=side*lightX,z=end*lightZ
  const {p}=frame(trackAxes.q(x,z),yaw)
  const silver=0xc3c5c2
  m.box(p(0,.354,0),[foot,.55,foot],0x97918c,yaw,'stone')
  m.cylinder(p(0,h/2+.21,0),.165,h-.42,silver,'metal',.085,10)
  for(const y of [.67,1,8.6,h-1.06,h-.31])m.cylinder(p(0,y,0),y<2?.18:y<10?.14:.113,.066,0x7d868b,'metal',undefined,10)
  for(const across of [true,false]){
    const dir=across?-side:-end,angle=across?yaw+Math.PI*.5:yaw
    const {p:f}=frame(trackAxes.q(x-(across?0:.56*side),z),angle)
    const y=h-(across?.26:1.13),count=across?4:3,step=across?.83:.804
    m.box(f(0,y,0),[step*count,.114,.13],silver,angle,'metal')
    for(let i=0;i<count;i++){
      const a=(i-(count-1)*.5)*step
      m.box(f(a,y+.114,0),[.086,.16,.085],0x40474d,angle,'metal')
      m.box(f(a,y+.299,0),[.59,.352,.223],0x39424e,angle,'metal')
      const edge=(dx:number,dy:number)=>f(a+dx,y+.306+dy,dir*(.184+dy*.42))
      m.quad(edge(-.264,.16),edge(.264,.16),edge(.264,-.16),edge(-.264,-.16),0xfff6da,'lit')
    }
  }
}
