import * as T from 'three'
import {seeded} from '../core/geometry'

/** Six small masks grown once, on the first detailed visit. Darker
 * interiors and light edges give the grass a visible crown in raking
 * views. No photograph, scroll animation or remote texture. */
export function artLeaves(){
  const canvas=document.createElement('canvas')
  canvas.width=768
  canvas.height=512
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
  // The separate pruned branches in front of the gallery need a
  // sparser mask than the close-packed leaves on the roof garden.
  // Keep the first four cells at their existing resolution.
  const sprig=seeded(512846)
  for(let k=0;k<2;k++){
    ctx.save()
    ctx.translate(512,256*k)
    ctx.beginPath();ctx.rect(3,3,250,251);ctx.clip()
    function stick(x:number,y:number,u:number,v:number,w:number){
      ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(u,v)
      ctx.lineWidth=w;ctx.strokeStyle='#82694a';ctx.stroke()
    }
    function leaf(x:number,y:number,length:number,a:number){
      const w=length*(.28+sprig()*.29)
      ctx.save()
      ctx.translate(x,y);ctx.rotate(a)
      ctx.fillStyle=grey(142+113*sprig())
      ctx.beginPath();ctx.moveTo(0,0)
      ctx.bezierCurveTo(w,-length*.36,w*.54,-length*.72,0,-length)
      ctx.bezierCurveTo(-.26*w,-.79*length,-.95*w,-length*.3,0,0)
      ctx.fill()
      ctx.strokeStyle=grey(209*sprig());ctx.lineWidth=.7
      ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(0,-length*.8);ctx.stroke()
      ctx.restore()
    }
    for(let i=0;i<(k?4:6);i++){
      const x=126+sprig()*6,y=254,u=39+178*sprig(),v=32+92*sprig()
      const a=126+(u-126)*.36,b=y+.47*(v-y)
      stick(x,y,a,b,1.79)
      stick(a,b,u,v,1.31)
      for(let j=0;j<6;j++){
        const t=(j+.43*sprig())/6,s=t*a+(1-t)*u,r=t*b+(1-t)*v
        const angle=(sprig()*.79+.34)*(j%2?1:-1)
        const d=14+24*sprig(),p=s+d*Math.sin(angle),q=r-d*Math.cos(angle)
        stick(s,r,p,q,1.05)
        leaf(p,q,14+sprig()*17,angle+.26)
        leaf((s+p)*.5,(r+q)*.5,11+sprig()*16,angle-.95)
      }
    }
    ctx.restore()
  }
  const map=new T.CanvasTexture(canvas)
  map.repeat.x=2/3
  map.colorSpace=T.SRGBColorSpace
  return map
}
