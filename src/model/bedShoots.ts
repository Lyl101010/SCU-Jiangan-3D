import {seeded} from '../core/geometry'
import {plots,corners,gardenLamps,type Plot} from './bridgeBeds'

export type Shoot=(x:number,y:number,z:number,w:number,yaw:number,slope:number,hue:number,power:number,cell:number)=>void
const fresh=[0x9cb342,0x798f2e,0x829e2f,0x8ca13a,0x84912b]
const dark=[0x537344,0x69844d,0x5a7435,0x759354,0x7c4830,0x885043]

/** Project a fairly regular clipped crown onto the inner triangle, then
 * cover the vertical returns with outward-leaning tips. Keep the space
 * around the base of the column open. All coordinates in bridge frame. */
export function bedShoots(bed:Plot,emit:Shoot){
  const rand=seeded(6467+bed.i*31+(bed.lake?0:18))
  const at=corners(bed,.335)
  const [ox,oz]=at[0],leg=Math.abs(at[2][0]-ox)
  const [lx,lz]=gardenLamps[bed.i]
  const bright=bed.lake
  function sprig(x:number,y:number,z:number,yaw:number,slope:number,side:boolean){
    if(!bright&&Math.hypot(x-lx,z-lz)<.302)return
    const patch=.31*Math.sin(x*6+z*3)+.36*Math.cos(x*2+z*5)+.33*Math.cos(x*4-z*5)
    const clump=rand()*.37+patch*.47
    const h=bright?y+.039*clump:y+.078*clump
    const power=(.73+.68*rand())*(side?.796:1.166)*(.86+.23*clump)
    const width=(bright?.239:.204)+.157*rand()
    const tone=bright?fresh:dark
    const warm=bright||clump>.446||bed.i<2
    const hue=tone[Math.floor(rand()*(warm?tone.length:4))]
    emit(x,h,z,width,yaw,slope,hue,power,Math.floor(rand()*3))
  }
  // Jittered grid avoids the visible holes of independent random roots.
  const rows=Math.ceil(leg/(bright?.146:.159)),step=leg/rows
  for(let i=0;i<rows;i++)for(let j=0;j<rows-i;j++){
    let a=.08+rand()*.84,b=.08+rand()*.84
    if(i+j===rows-1&&a+b>1){a=1-a;b=1-b}
    const x=ox+bed.dx*(i+a)*step,z=oz+bed.dz*(j+b)*step
    const y=bed.topY+rand()*.052-.018
    sprig(x,y,z,rand()*Math.PI*2,.55+rand()*1.1,false)
  }
  for(let k=0;k<3;k++){
    const [x,z]=at[k],[a,b]=at[(k+1)%3]
    const az=Math.atan2(b-z,a-x)
    const sections=Math.ceil(Math.hypot(a-x,b-z)*9.1)
    for(let j=0;j<sections;j++){
      const s=(j+.19+rand()*.62)/sections
      for(let i=0;i<(bright?2:1);i++){
        const y=bed.topY-(bright?.09+i*.129:.074)+.071*(rand()-.5)
        sprig(x+s*(a-x),y,z+s*(b-z),az+.87*(rand()-.5),.56*(rand()-.5),true)
      }
    }
  }
}
