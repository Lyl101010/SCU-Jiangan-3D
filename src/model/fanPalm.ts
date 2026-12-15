import {seeded} from '../core/geometry'
import type {Vec} from '../core/types'
import type {Model} from './api'

/** A fan palm silhouette estimated from the gap between the two groves.
 * The lowest, older leaves hang below the crown. Each frond narrows to
 * its own petiole, then splits radially into pleats with drooping tips.
 * Both detail levels start from the same fronds and share their shape. */
export function fanPalm(m:Model,base:Vec,h:number,seed:number,detail:boolean){
  const [x,y,z]=base
  const ratio=Math.min(1,.72+h*.033)
  const r=.179*ratio,high=y+h
  const rand=seeded(seed)
  m.cylinder([x,y+h*.5-.066,z],r*1.17,h+.132,0x604830,'wood',r*.835,detail?10:7)
  m.cylinder([x,high-.345,z],r*.902,.733,0x534626,'wood',r*1.48,9)
  if(detail){
    const rings=Math.round(h/.173)
    for(let i=0;i<rings;i++){
      const f=i/rings,rr=r*(1.17-.335*f)
      m.cylinder([x,y+f*h+.053,z],rr*1.025,.054,0x745938,'wood',rr*1.16,8)
    }
  }
  const n=34,segments=detail?13:5
  for(let i=0;i<n;i++){
    const t=i/(n-1),spin=i*2.39996+seed*.001+rand()*.238
    const s=Math.sin(spin),c=Math.cos(spin)
    const slope=-.471+1.91*t+rand()*.236
    const co=Math.cos(slope),si=Math.sin(slope)
    const len=ratio*(.809+.51*rand())*(1-.24*t)
    const radius=ratio*(1.175+rand()*.335)
    const turn=rand()*.62-.31
    const tint=[0x2a5929,0x376d32,0x396333,0x507c35,0x558338,0x709544]
    const color=i<2?0x84703b:tint[Math.min(5,Math.floor(4*t+2*rand()))]
    if(!detail&&i%3===0)continue
    const root:Vec=[x,high-.62+t*.615,z]
    const hinge:Vec=[x+len*co*s,root[1]+len*si,z+len*co*c]
    m.beam(root,hinge,.046,.042,i<5?0x5b5030:0x6d812f,'foliage')
    const blade=(u:number,f:number):Vec=>{
      const a=1.143*u
      const side=radius*f*Math.sin(a),out=radius*f*Math.cos(a)
      const spread=co*out+.263*f*f
      const curl=(.67+.48*(1-t))*f**3
      const lift=si*out+side*turn-curl
      return [hinge[0]+s*spread+c*side,hinge[1]+lift,hinge[2]+c*spread-s*side]
    }
    for(let j=0;j<segments;j++){
      const a=2*j/segments-1,b=2*(j+1)/segments-1
      const tip=.954+.068*Math.sin(i+29.39*j)
      const joint=detail?.537:.62
      m.quad(blade(a,.014),blade(a,joint),blade(b,joint),blade(b,.014),color,'foliage')
      m.quad(blade(a,joint),blade(a+.35*(b-a),tip),blade(b-.33*(b-a),tip-.018),blade(b,joint),
        i<3||j%3?color:tint[Math.floor(3*t)+1],'foliage')
    }
  }
}
