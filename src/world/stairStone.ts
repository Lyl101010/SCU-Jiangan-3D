import {seeded} from '../core/geometry'
import {stair} from '../model/libraryStairs'

/** A single wrap for the entrance. All cuts and colour changes continue
 * around each nose. The repeating texture keeps mip filtering active on
 * the distant risers without adding thousands of stone faces. */
export function stairStone(ctx:CanvasRenderingContext2D,n:number){
  const random=seeded(5172),w=n/stair.repeat,h=n/stair.count
  ctx.fillStyle='#574d46'
  ctx.fillRect(0,0,n,n)
  for(let j=0;j<stair.count;j++){
    const y=n-(j+1)*h
    const offset=j%2?.5:0
    for(let k=0;k<stair.repeat;k++){
      const light=Math.floor(163+random()*87)
      const rust=Math.floor(random()*12)
      const tint=`rgb(${light+4},${light+1},${light+2-rust})`
      for(const base of [k-offset,k-offset+stair.repeat]){
        if(base>=stair.repeat)continue
        const x=base*w
        ctx.fillStyle=tint
        ctx.fillRect(x+.55,y,w-1.1,h)
        ctx.fillStyle='#ffffff34'
        ctx.fillRect(x+1,y,.85,h)
        ctx.fillStyle='#30231f44'
        ctx.fillRect(x+w-1.2,y,.7,h)
      }
    }
    // Leave a margin between rows for filtering at a distance.
    ctx.fillStyle='#2a211e5a'
    ctx.fillRect(0,y,n,h*.054)
    ctx.fillRect(0,y+.936*h,n,.064*h)
  }
  const page=ctx.getImageData(0,0,n,n)
  for(let i=0;i<page.data.length;i+=4){
    const grain=18*(random()+random()-1)
    for(let c=0;c<3;c++)page.data[i+c]+=grain
  }
  ctx.putImageData(page,0,0)
}
