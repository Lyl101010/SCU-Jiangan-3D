import type * as T from 'three'
import {seeded} from '../core/geometry'
import {hedge,terraceFrame} from '../model/libraryTerrace'
import type {Materials} from './materials'
import {hedgeMesh} from './quayLeaves'

/** Short branches, some angled downward after trimming. Use both faces,
 * ends and the upper surface so the hedge holds up from the steps and
 * also when walking behind it. The broadleaf image is already loaded. */
export function terraceLeaves(atlas:T.Texture,m:Materials){
  const position:number[]=[],uv:number[]=[],color:number[]=[],indices:number[]=[]
  const random=seeded(405988)
  const {p}=terraceFrame
  function spray(u:number,y:number,v:number,yaw:number,tilt:number,light:number){
    const w=.24+.197*random(),h=.22+random()*.19
    const cs=Math.cos(yaw),sn=Math.sin(yaw),co=Math.cos(tilt),si=Math.sin(tilt)
    const cell=Math.floor(random()*3)
    const lum=light*(.62+random()*.77)
    const tint=.67+.64*random()
    const base=position.length/3
    for(const [a,b] of [[0,0],[1,0],[1,1],[0,1]]){
      const across=(a-.5)*w,out=(b-.5)*h*si
      position.push(...p(u+across*cs-out*sn,y+(b-.5)*h*co,v+across*sn+out*cs))
      uv.push((cell+.015+.97*a)*.25,(1.015+.97*b)*.5)
      const t=lum*(.6+.56*b)
      color.push(t*.169*tint,t*.301,t*.044*tint)
    }
    indices.push(base,base+1,base+2,base,base+2,base+3)
  }
  const [a,b,v,w]=hedge
  const count=Math.ceil((b-a)/.092)
  for(let i=0;i<count;i++){
    const u=a+(b-a)*(i+.5)/count+.065*(random()-.5)
    const top=.805+.023*Math.cos(u*3.178)+.021*Math.sin(u*5.47)
    for(const sign of [-1,1]){
      for(let j=0;j<5;j++){
        const y=.116+(top-.19)*j/4+.067*(random()-.5)
        const off=(w*.47+.041*random())*sign
        spray(u,y,v+off,(random()-.5)*1.2,sign*(.12+.44*random()),.47+y*.98)
      }
      for(const shift of [.073,.237])
        spray(u,top+.063*(random()-.5),v+sign*shift,random()*1.43-.75,sign*(.95+.89*random()),1.49)
    }
  }
  for(const u of [a,b])for(let j=0;j<62;j++)
    spray(u,.09+.652*random(),v+w*(random()-.5),1+random(),.65*(random()-.5),.84)
  return hedgeMesh({position,uv,color,indices},atlas,m,'图书馆 · 亲水台阶矮篱')
}
