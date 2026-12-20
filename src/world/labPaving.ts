import {seeded} from '../core/geometry'

export const tileCount=24
export const repeatSpan=.137*tileCount

/** Periodic 2:1 herringbone. One course covers residues 0,1 and the
 * transverse brick covers 3,2. A tile crossing an edge is painted again
 * on the opposite side with the same colour and edge shading. */
export function* herringbone(){
  for(let y=0;y<tileCount;y++)for(let x=0;x<tileCount;x++){
    const index=(x-y+tileCount)%4
    if(index===0)yield [x,y,2,1]
    if(index===3)yield [x,y,1,2]
  }
}

export function drawBricks(ctx:CanvasRenderingContext2D,n:number){
  const random=seeded(604461378),k=n/tileCount
  ctx.fillStyle='#76584c'
  ctx.fillRect(0,0,n,n)
  for(const [x,y,w,h] of herringbone()){
    const d=(random()+random()-1)*34
    const t=random()*13
    const clay='rgb('+[184+d,121+d+t,105+d+t].map(Math.round).join(',')+')'
    const left=x*k,top=y*k,width=w*k,height=h*k
    for(const i of (x+w>tileCount?[left,left-n]:[left]))
      for(const j of (y+h>tileCount?[top,top-n]:[top])){
        ctx.fillStyle=clay
        ctx.fillRect(i+.7,j+.7,width-1.36,height-1.36)
        ctx.fillStyle='rgba(255,233,209,.36)'
        ctx.fillRect(i+.7,j+.7,width-1.36,1.1)
        ctx.fillRect(i+.7,j+1.8,1.1,height-2.5)
        ctx.fillStyle='rgba(64,34,23,.42)'
        ctx.fillRect(i+1,j+height-1.63,width-1.7,1.1)
        ctx.fillRect(i+width-1.64,j+1,1.1,height-2.4)
      }
  }
  const image=ctx.getImageData(0,0,n,n)
  for(let i=0;i<image.data.length;i+=4){
    const variation=(random()+random()-1)*23-(random()<.026?random()*36:0)
    for(let j=0;j<3;j++)image.data[i+j]+=variation
  }
  ctx.putImageData(image,0,0)
}
