import type {Building,Point} from '../core/types'
import {frame,type Model,type Surface} from './api'

// Two rows of low buildings on the school plan. The site label covers
// both footprints. Details invisible in that drawing remain estimates.
export function isNorthOffice(b:Building){
  return (b.id==='e-security-n'||b.id==='e-security-s')&&b.plan.length===1&&b.plan[0].length===4
}

export function officeRow(b:Building){
  const r=b.plan[0]
  const length=(a:Point,b:Point)=>Math.hypot(a[0]-b[0],a[1]-b[1])
  const ordered=r.slice().sort((a,c)=>a[0]-c[0])
  const [nw,sw]=ordered.slice(0,2).sort((a,c)=>a[1]-c[1])
  const [ne,se]=ordered.slice(2).sort((a,c)=>a[1]-c[1])
  const yaw=Math.atan2(nw[1]+sw[1]-ne[1]-se[1],ne[0]+se[0]-nw[0]-sw[0])
  const width=(length(nw,ne)+length(sw,se))/2
  const depth=(length(nw,sw)+length(ne,se))/2
  return {...frame(b.center,yaw),width,depth,yaw,north:b.id==='e-security-n'}
}

export function northOffice(m:Model,b:Building,detail:boolean){
  if(!isNorthOffice(b))return
  const {p,yaw,width,depth,north}=officeRow(b)
  const half=depth/2,side=width/2,top=b.height
  const wall=north?0xe6e7de:0xded9ca
  const band=north?0x496eab:0xc07241
  const trim=north?0x8ba2bb:0xb19c82
  const foot=north?0x858785:0x837e73
  const recess=.136,base=.32,cap=top-.41,pitch=(cap-base)/2
  const bays=10,bay=width/bays
  const block=(x:number,y:number,z:number,w:number,h:number,d:number,tint:number,s:Surface='plaster')=>
    m.box(p(x,y,z),[w,h,d],tint,yaw,s)
  const strip=(z:number,y:number,depth:number,w:number,h:number,tint:number,s:Surface='metal')=>
    block(0,y,z,w,h,depth,tint,s)

  // The light roof and two coloured perimeter bands are the dominant
  // shapes even from above the nearby residences.
  m.prism(b.plan,0,base,foot,'stone')
  strip(0,(base+cap)/2,depth-2*recess,width,cap-base,wall,'plaster')
  for(const y of [base+pitch,cap]){
    strip(0,y,depth+.094,width+.094,.246,band)
    if(detail)strip(0,y-.146,depth+.062,width+.062,.042,0x646062)
  }
  strip(0,cap+.2,depth+.02,width+.02,.23,0xd0cbc0,'roof')
  strip(0,top-.083,depth-.213,width-.213,.072,0xe3dbca,'roof')
  for(const sign of [-1,1]){
    strip(sign*(half-.062),top-.092,.125,width,.184,0xe4e4da)
    block(sign*(side-.062),top-.092,0,.125,.184,depth-.25,0xe4e4da,'metal')
  }
  if(detail)for(let j=1;j<20;j++)
    block(-side+j*width/20,top-.046,0,.027,.024,depth-.273,0xcac0b2,'roof')

  for(const sign of [-1,1]){
    const yard=north?sign===1:sign===-1
    const point=(x:number,y:number,d:number)=>p(x,y,sign*(half+d))
    const panel=(x:number,w:number,a:number,h:number,offset:number,tint:number,s:Surface)=>{
      const l=x-sign*w/2,r=x+sign*w/2
      m.quad(point(l,a,offset),point(r,a,offset),point(r,a+h,offset),point(l,a+h,offset),tint,s)
    }
    const face=(x:number,w:number,y:number,h:number,c:number=wall)=>
      block(x,y+h/2,sign*(half-recess/2),w,h,recess,c)
    for(let k=0;k<2;k++){
      const low=base+pitch*k
      for(let j=0;j<bays;j++){
        const u=(j+.5)*bay-side
        const door=yard&&!k&&j===(north?6:4)
        const w=door?1.94:north?1.44:1.54
        const sill=door?.082:low+(north?1.245:1.157)
        const head=low+(door?2.456:north?2.646:2.724)
        const frameColour=door?0x4f585e:0x65737c
        const reveal=detail?-.081:.009
        const glass=door?0x435763:(j+2*k)%3===0?0x658295:0x526c80
        if(!detail){
          face(u,bay,low,pitch)
          panel(u,w,sill,head-sill,reveal,glass,door?'glass':'lit')
          continue
        }
        // Model the actual reveal. The two uprights are shared with
        // the next bay, with a slab both above and below each opening.
        const shoulder=(bay-w)/2
        for(const s of [-1,1])face(u+s*(w+shoulder)/2,shoulder,low,pitch)
        if(!door)face(u,w,low,sill-low)
        face(u,w,head,low+pitch-head)
        if(door)panel(u,w,.065,base-.065,.012,0x4b5151,'metal')
        panel(u,w,sill,head-sill,reveal,glass,door?'glass':'lit')
        for(const shift of [-w/2+.036,0,w/2-.036]){
          block(u+shift,(sill+head)/2,sign*(half-.046),.067,head-sill,.08,frameColour,'metal')
        }
        for(const y of [sill+.039,head-.349,head-.036]){
          block(u,y,sign*(half-.047),w,.068,.079,frameColour,'metal')
        }
        if(door){
          for(const s of [-1,1])block(u+s*.113,1.15,sign*(half+.021),.032,.524,.054,0xb4babc,'metal')
          block(u,head+.156,sign*(half+.277),w+.44,.116,.563,trim,'metal')
        }else{
          block(u,sill-.02,sign*(half+.018),w+.093,.056,.117,0xbdb9aa,'stone')
        }
        if(j)panel(u-.5*bay,.021,low,pitch,.003,trim,'plaster')
      }
    }
    if(detail)for(const u of [-side+.161,side-.161]){
      block(u,cap/2,sign*(half+.076),.086,cap,.083,trim,'metal')
      for(const y of [1.14,4.25,7.81])
        block(u,y,sign*(half+.081),.108,.057,.126,0x827f75,'metal')
    }
  }
}
