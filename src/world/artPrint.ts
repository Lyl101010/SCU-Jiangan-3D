import * as T from 'three'
import {seeded} from '../core/geometry'
import {shapes} from '../../data/passage-letters.json'

const ink='#141a29',cream='#fffbee',paper='#fffefe',red='#bb1b32',teal='#208c91'
const glyphs:Record<string,number[][][][]>=shapes

/** Original studies for the two rows of temporary work outside the
 * gallery. No student works or photographs are included. The lettering
 * uses the same licensed outlines as the college name. */
export function artPrint(){
  const sheet=document.createElement('canvas')
  sheet.width=2048
  sheet.height=512
  const ctx=sheet.getContext('2d')!
  const rnd=seeded(81271)
  const fill=(c:string,x:number,y:number,w:number,h:number)=>{
    ctx.fillStyle=c
    ctx.fillRect(x,y,w,h)
  }
  const oval=(col:string,x:number,y:number,r:number,h=r,angle=0)=>{
    ctx.fillStyle=col
    ctx.beginPath()
    ctx.ellipse(x,y,r,h,angle,0,2*Math.PI)
    ctx.fill()
  }
  const letters=(word:string,x:number,y:number,w:number,c:string)=>{
    ctx.fillStyle=c
    for(const ch of word){
      for(const shape of glyphs[ch]){
        ctx.beginPath()
        for(const r of shape){
          r.forEach(([u,v],i)=>{
            const a=x+w*u*.001,b=y+w*(1-v*.001)
            if(i)ctx.lineTo(a,b)
            else ctx.moveTo(a,b)
          })
          ctx.closePath()
        }
        ctx.fill('evenodd')
      }
      y+=w*1.13
    }
  }
  fill(paper,0,0,2048,512)
  const palette=[ink,red,teal,'#274898','#b86f39']
  for(let j=0;j<2;j++)for(let i=0;i<20;i++){
    const index=20*j+i,tone=palette[(i+3*j)%palette.length]
    const kind=[[0,1,2,3,4,5,6,7,0,1,3,2,6,5,4,7,0,6,1,3],
                [8,7,8,5,6,4,1,8,7,0,8,2,1,4,6,8,7,5,1,8]][j][i]
    const w=72+rnd()*14,h=145+rnd()*35
    ctx.save()
    ctx.translate(11+i*101.4+(96-w)/2,39+j*236)
    ctx.beginPath();ctx.rect(0,0,w,h);ctx.clip()
    ctx.scale(w/90,h/180)
    fill(cream,0,0,90,180)
    if(kind===0){
      oval(paper,41,65,62)
      letters('艺术',12,14,65,i?ink:red)
      fill(red,64,158,12,12)
      fill(cream,68,161,4,6)
    }else if(kind===1){
      // Water and reeds at sunset.
      fill('#edf1ed',0,0,90,180)
      oval('#e44e30',63,46,24)
      for(let k=0;k<128;k++){
        const v=k*.83
        const x=55+33*Math.sin(v*.081)+rnd()*8
        fill(k%5?tone:'#638c94',x*.8-44*rnd(),68+v,18+rnd()*53,.36+rnd()*1.8)
      }
      for(let k=0;k<11;k++)oval(ink,17+3*rnd(),91+11*rnd(),.6,rnd()*64,(rnd()-.5)*1.1)
    }else if(kind===2){
      fill('#f2c829',0,0,90,180)
      oval(cream,63,31,13)
      ctx.strokeStyle=ink
      for(let k=0;k<7;k++){
        ctx.lineWidth=1.8
        ctx.beginPath();ctx.moveTo(-4,18+k*7)
        ctx.bezierCurveTo(87,47+k*7,-10,141-k*3,94,105+k*6);ctx.stroke()
      }
      oval(red,46,92,15,25,.7)
      fill(ink,10,154,21,8)
    }else if(kind===3){
      const wash=ctx.createLinearGradient(0,15,90,147)
      wash.addColorStop(0,cream);wash.addColorStop(1,i%2?red:tone)
      ctx.fillStyle=wash;ctx.fillRect(0,0,90,180)
      ctx.translate(41,82);ctx.rotate(index*.33)
      for(let k=0;k<14;k++){
        ctx.rotate(.27)
        fill(k%2?'#bc173f':'#e64132',6,-8,57-k,16)
        fill('#82102f',6,-8,17,8)
      }
    }else if(kind===4){
      fill(ink,0,0,90,180)
      for(let k=0;k<6;k++){
        ctx.strokeStyle=k%2?teal:'#2867ae'
        ctx.lineWidth=7
        ctx.strokeRect(8+k*6,14+k*7,74-k*12,132-k*12)
      }
      oval('#f13761',44,100,24,36,-.49)
      fill(cream,13,156,60,3)
    }else if(kind===5){
      fill(index%3===0?red:ink,0,0,90,180)
      const col=i%2?cream:'#e7bba5'
      letters('艺术',11,15,68,col)
      for(let k=0;k<8;k++)fill(red,k*2+12,156,1,12)
    }else if(kind===6){
      // Broken ink washes and scattered specks of mineral colour.
      fill('#ebe4ce',0,0,90,180)
      for(let k=0;k<185;k++){
        ctx.globalAlpha=.1+.44*rnd()
        const col=[tone,ink,cream,teal,'#904f39'][k%5]
        const y=10+163*rnd()
        oval(col,42+20*Math.sin(y*.06)+rnd()*41-20,y,.3+5*rnd(),1+23*rnd(),(rnd()-.5)*1.98)
      }
    }else if(kind===7){
      fill(i%2?'#063653':'#243577',0,0,90,180)
      for(let a=0;a<5;a++)for(let b=0;b<10;b++){
        const d=Math.cos(.8*a+.5*b+.2*index)
        oval(b%3?'#87f5dc':'#e2ac5a',14+a*15,15+b*16,3.8+2.9*d,5.2+1.2*d,.2*a)
      }
    }else{
      // Vertical columns of seal and brush lettering.
      letters('四川大学',50,7,33,ink)
      letters('艺术学院',12,13,31,'#352f2a')
      fill(red,16,158,13,13)
      fill(cream,20,161,5,6)
    }
    ctx.restore()
  }
  const map=new T.CanvasTexture(sheet)
  map.colorSpace=T.SRGBColorSpace
  return map
}
