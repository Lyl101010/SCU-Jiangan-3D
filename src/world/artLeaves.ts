import * as T from 'three'
import {seeded} from '../core/geometry'

/** Four small masks grown once, on the first detailed visit. Darker
 * interiors and light edges give the grass a visible crown in raking
 * views. No photograph, scroll animation or remote texture. */
export function artLeaves(){
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=512
  const ctx=canvas.getContext('2d')!
  const rng=seeded(257346)
  const grey=(n:number)=>'rgb('+Math.round(n*.98)+','+Math.round(n)+','+Math.round(n*.938)+')'
  for(let index=0;index<4;index++){
    ctx.save()
    ctx.translate(256*(index%2),index<2?0:256)
    ctx.beginPath();ctx.rect(2,2,252,252);ctx.clip()
    if(index<2){
      // Tapered, bowed blades emerging from separate roots.
      for(let j=0;j<26;j++){
        const root=9+235*rng(),size=.73+.28*rng()
        for(let i=0;i<(index?13:8);i++){
          const x=root+19*(rng()-.5)
          const bend=(rng()-.42)*(index?129:109)
          const height=(236-.78*Math.abs(bend))*size*(.34+.81*rng())
          const w=(1.08+1.83*rng())*(index?.89:1.)
          const u=x+bend,v=Math.max(5,251-height)+7*rng()
          const pull=.13*bend+12*(rng()-.5),k=v-.48*Math.abs(bend)
          const colour=ctx.createLinearGradient(x,252,x,v)
          const tint=125+rng()*150
          colour.addColorStop(0,grey(tint*.53))
          colour.addColorStop(.55,grey(tint*.92))
          colour.addColorStop(1,grey(tint*1.15))
          ctx.fillStyle=colour
          ctx.beginPath();ctx.moveTo(x-w*.5,255)
          ctx.bezierCurveTo(x+pull-w,182,x+pull-w,k+8,u,v)
          ctx.bezierCurveTo(x+pull+w,k+10,x+pull+w,198,x+w*.5,255)
          ctx.fill()
        }
      }
    }else{
      // Branch tips and clusters of paired leaves. The two silhouettes
      // are different so the outline does not repeat along the entire bed.
      for(let k=0;k<(index===2?12:8);k++){
        const x=72+rng()*116,end=23+rng()*210,y=30+71*rng()
        ctx.strokeStyle='#655547';ctx.lineWidth=1.8
        ctx.beginPath();ctx.moveTo(x,255);ctx.quadraticCurveTo(x,151,end,y);ctx.stroke()
        for(let j=1;j<=9;j++){
          const t=j/9,angle=(j%2?1:-1)*(.38+rng())-.34
          const w=12+rng()*18,h=w*(.36+.38*rng())
          const a=x+(end-x)*t*t+Math.sin(angle)*w*.86
          const b=253+(y-253)*t
          ctx.save();ctx.translate(a,b);ctx.rotate(angle)
          const tint=(116+130*rng())*(.74+.32*t)
          ctx.fillStyle=grey(tint)
          ctx.beginPath();ctx.moveTo(0,w);ctx.quadraticCurveTo(h*1.69,0,0,-w)
          ctx.quadraticCurveTo(-h*1.23,-w*.16,0,w);ctx.fill()
          ctx.strokeStyle=grey(tint*1.26);ctx.lineWidth=1.2
          ctx.beginPath();ctx.moveTo(0,w);ctx.lineTo(0,-w*.7);ctx.stroke()
          ctx.restore()
        }
      }
    }
    ctx.restore()
  }
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  return map
}
