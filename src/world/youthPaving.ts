import * as T from 'three'
import {seeded} from '../core/geometry'
import {diningCenter,diningYaw,paving} from '../model/youthPlan'

/** Two cross bands per tile, with a half-width horizontal repeat.
 * Both stationary and moving passes use this world-to-UV transform. */
export function plazaUV(){
  const [x,z]=diningCenter,c=Math.cos(diningYaw),s=Math.sin(diningYaw)
  const u=1/11.08,v=1/(paving.pitch*2)
  return new T.Matrix3().set(
    c*u,-s*u,(s*z-c*x)*u,
    s*v,c*v,(-s*x-c*z-paving.first)*v,
    0,0,1)
}

export function plazaTexture(){
  const size=512,canvas=document.createElement('canvas')
  canvas.width=canvas.height=size
  const ctx=canvas.getContext('2d',{willReadFrequently:true})!
  const rnd=seeded(925856181),width=size/22,height=size/20
  ctx.fillStyle='#736459'
  ctx.fillRect(0,0,size,size)
  for(let i=0;i<22;i++)for(let j=0;j<20;j++){
    const x=i*width,y=j*height
    const light=201+41*rnd()+11*Math.cos(j*.54+i*.67),warm=rnd()*16-8
    const tone=(k:number)=>'rgb('+(light+warm+k)+','+(light+k)+','+(light-warm*.9+k)+')'
    const grad=ctx.createLinearGradient(x,y,x+width*.85,y+height)
    grad.addColorStop(0,tone(-12))
    grad.addColorStop(.64,tone(7*rnd()))
    grad.addColorStop(1,tone(-7))
    ctx.fillStyle=grad
    ctx.fillRect(x+.41,y+.47,width-.64,height-.84)
    ctx.fillStyle='rgba(255,249,233,.37)'
    ctx.fillRect(x+.68,y+.54,width-.98,.72)
    ctx.fillRect(x+.57,y+.71,.64,height-1.39)
    ctx.fillStyle='rgba(67,39,24,.19)'
    ctx.fillRect(x+width-1.46,y+.72,.85,height-.72)
    ctx.fillRect(x+.47,y+height-1.42,width-.81,1.06)
    for(let k=0;k<7;k++){
      ctx.fillStyle=k<4?'rgba(255,255,239,.54)':'rgba(60,50,39,.29)'
      ctx.fillRect(x+rnd()*width,y+rnd()*height,1.4*rnd(),1.3*rnd())
    }
  }
  const image=ctx.getImageData(0,0,size,size),pixels=image.data
  for(let i=0;i<pixels.length;i+=4){
    const shift=(rnd()-.5)*21
    pixels[i]+=shift;pixels[i+1]+=shift;pixels[i+2]+=shift
  }
  ctx.putImageData(image,0,0)
  const tex=new T.CanvasTexture(canvas)
  tex.colorSpace=T.SRGBColorSpace
  tex.wrapS=tex.wrapT=T.RepeatWrapping
  tex.matrixAutoUpdate=false
  tex.matrix.copy(plazaUV())
  return tex
}
