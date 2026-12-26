import type {Texture} from 'three'
import {seeded} from '../core/geometry'
import {lanePoint,westLane,westLaneYaw} from '../model/westLanePlan'

/** Course direction from w484351210. Offset each patch independently so
 * the fine running bonds end against a joint in the square forecourt. */
export function alignWest(tex:Texture,front:boolean){
  const span=front?24*westLane.tiles[0]:20*westLane.pavers[0]
  const [x,z]=front?lanePoint(-.55,13.88):lanePoint(-3.25,18.49)
  const c=Math.cos(westLaneYaw),s=Math.sin(westLaneYaw)
  tex.rotation=-westLaneYaw
  tex.repeat.setScalar(1/span)
  tex.offset.set(((s*z-c*x)/span)%1,((-s*x-c*z)/span)%1)
  tex.updateMatrix()
  return tex
}

/** One darker course for each six across, a more widely spaced return.
 * The old photo gives the rhythm, not the current state of individual tiles. */
export function squarePavers(ctx:CanvasRenderingContext2D,n:number){
  const rnd=seeded(52426098),w=n/24
  ctx.fillStyle='#696159'
  ctx.fillRect(0,0,n,n)
  for(let i=0;i<24;i++)for(let j=0;j<24;j++){
    const x=i*w,y=j*w,band=i%6===0||j===23
    const value=(band?170:188)+18*(rnd()-.5)+3*Math.sin(i*.5+j*.7)
    const warm=rnd()*7-3.5
    const shade=(d:number)=>'rgb('+(value+d+warm+(band?11:4))+','+
      (value+d-1)+','+(value+d-5-warm)+')'
    const tile=ctx.createLinearGradient(x,y,x+.44*w,y+w)
    tile.addColorStop(0,shade(3))
    tile.addColorStop(.43,shade(6*rnd()))
    tile.addColorStop(1,shade(-7))
    ctx.fillStyle=tile
    ctx.fillRect(x+.24,y+.28,w-.48,w-.55)
    ctx.fillStyle='rgba(255,250,246,.29)'
    ctx.fillRect(x+.38,y+.32,w-1,.64)
    ctx.fillRect(x+.31,y+.5,.5,w-1.25)
    ctx.fillStyle='rgba(35,29,26,.27)'
    ctx.fillRect(x+w-.92,y+.68,.64,w-1.18)
    ctx.fillRect(x+.65,y+w-1,w-1.26,.69)
    for(let k=0;k<4;k++){
      ctx.fillStyle=k&1?'rgba(248,250,236,.57)':'rgba(69,51,52,.31)'
      ctx.fillRect(x+rnd()*w,y+rnd()*w,.42+rnd(),.25+rnd())
    }
  }
  const im=ctx.getImageData(0,0,n,n)
  for(let i=0;i<im.data.length;i+=4){
    const shift=21*(rnd()-.5)
    for(let j=0;j<3;j++)im.data[i+j]+=shift
  }
  ctx.putImageData(im,0,0)
}

// Soft shelter at the feet of the masonry, in addition to the wider
// tree shadow. Use the same local axes in the fast and full ground passes.
const axis=[Math.cos(westLaneYaw),-Math.sin(westLaneYaw)]
const vec=(v:number[])=>'vec2('+v.map(x=>x.toFixed(6)).join(',')+')'
const [width,depth]=westLane.seat
export const yardShade=/* glsl */`
float westEdge(vec2 p){
  vec2 q=abs(p)-${vec([width/2-.064,depth/2-.064])};
  return length(max(q,0.))+min(0.,max(q.x,q.y));
}
float westSeatShade(vec2 site){
  vec2 offset=site-${vec(westLane.origin)};
  vec2 side=${vec(axis)};
  vec2 p=vec2(dot(offset,side),dot(offset,vec2(side.y,-side.x)));
  float d=min(${westLane.beds.map(b=>'westEdge(p-'+vec(b)+')').join(',')});
  return .36+.38*smoothstep(-.01,.156,d)+.26*smoothstep(.035,.61,d);
}
`
