import type {Model,Surface} from './api'
import {sixEnd,sevenEnd} from './westTiles'
import type {Vec,Point} from '../core/types'

type Face={
  w:number
  yaw:number
  p:(x:number,y:number,z:number)=>Vec
  box:(x:number,y:number,z:number,u:number,h:number,d:number,c:number,s?:Surface)=>void
  face:(x:number,y:number,z:number,u:number,h:number,c:number,s?:Surface)=>void
}

const ivory=0xf3f8ff,metal=0x636f76

export function endCap(m:Model,f:Face,six:boolean,H:number,rim:number,detail:boolean){
  const {p,w,box}=f
  const {l,r,depth,wall}=six?sixEnd:sevenEnd
  const rect=(a:number,b:number,u:number,v:number):Point[]=>{
    return [[a,u],[b,u],[b,v],[a,v]].map(([x,z])=>{
      const [e,,n]=p(x,0,z)
      return [e,n]
    })
  }
  const upper=rect(l,r,-.012,depth),top=H-.27
  m.prism([upper],3.13,rim-3.13,wall,'residenceTile')
  m.prism([upper],rim,top-rim,ivory,'residenceTile')
  // Short white roof room, without assuming its use or internal layout.
  const x=six?5.08:6.21,span=six?4.89:4.49,front=six?-4:-4.5
  const rise=six?1.65:1.53
  m.prism([rect(x-span/2,x+span/2,front-3.31,front)],top-.03,rise+.30,0xe1e7e8,'residenceTile')
  box(x,H+rise+.04,front-1.65,span+.11,.087,3.42,0xcdd2d1,'roof')
  if(!detail)return
  // Light parapet and two horizontal bars in each opening.
  const section=(a:number,b:number,z:number)=>{
    if(b-a<.1)return
    const n=Math.max(1,Math.round((b-a)/3.32))
    for(let j=0;j<=n;j++){
      const u=a+j*(b-a)/n
      const width=j===0||j===n?Math.min(.61,(b-a)*.18):.28
      box(u+(j===0?.5:j===n?-.5:0)*width,top+.15,z-.084,width,.32,.17,ivory)
    }
    for(const y of [.115,.276])box((a+b)/2,top+y,z-.089,b-a,.035,.041,metal,'metal')
    for(let u=a+.9;u<b-.47;u+=1.01)box(u,top+.148,z-.089,.037,.288,.04,metal,'metal')
  }
  section(l,r,depth)
  section(six?r:0,six?w:l,0)
  if(six){
    const u=10.16
    m.cylinder(p(u,rim*.5,.122),.063,rim-.06,0xf4f5ee,'plaster',.063,10)
    for(let i=1;i<9;i++){
      const h=i*2.16-.22
      m.cylinder(p(u,h,.122),.074,.078,0x9da5a4,'metal',.074,10)
      box(u,h,.045,.184,.048,.095,metal,'metal')
    }
    box(u,rim-.06,.13,.24,.24,.21,0xd3d9db)
  }
}

/** West 7's laundry rail sits on the side, several metres behind the
 * front corner. Attach the slabs and drying bars to the side wall. */
export function sideBalconies(f:Face,detail:boolean){
  const {box,face}=f
  const outer=-1.71,z=-3.64,run=4.23
  const first=3.28,pitch=2.82,white=0xe8e8df
  for(let k=0;k<=5;k++){
    const y=first+k*pitch
    box(outer/2,y,z-run/2,-outer+.045,.14,run,white)
    if(k===5){
      box(outer/2,y+.185,z-.073,-outer,.35,.15,white)
      break
    }
    box(outer/2,y+.506,z-.068,-outer,1.045,.14,white)
    box(outer+.061,y+.508,z-run/2,.135,1.044,run,white)
    box(outer/2,y+pitch*.5,z-run+.06,-outer,pitch,.12,0x9facaa)
    if(!detail)continue
    for(const u of [outer+.108,-.114])box(u,y+1.123,z-.068,.22,.29,.137,white)
    for(const h of [1.08,1.19]){
      box(outer/2,y+h,z-.069,-outer,.029,.029,metal,'metal')
      box(outer+.062,y+h,z-run/2,.029,.029,run,metal,'metal')
    }
    box(outer+.061,y+1.125,z-run/2,.049,.25,.048,metal,'metal')
    const rack=y+pitch-.295
    box(outer/2,rack,z-.26,-outer,.033,.032,0x77827d,'metal')
    for(const u of [-1.5,-.17])box(u,rack+.136,z-.26,.03,.284,.031,metal,'metal')
    // Small folded textiles, without a printed photograph or occupant.
    for(let i=0;i<(k===4?1:k===2?2:3);i++){
      const u=-.48-i*.403-(k%2?.08:.01)
      const c=[0xcac8bd,0x6c7b83,0xf2efdc,0x967468,0xc9d0dc][(k*3+i*2)%5]
      const h=.53+.13*((k+2*i)%4)
      box(u,rack-.05,z-.26,.035,.108,.04,metal,'metal')
      face(u,rack-.065-h/2,z-.242,.314,h,c)
      face(u+.049,rack-.106-h/2,z-.228,.104,h*.94,c)
      if(i!==1)box(u,rack-.19,z-.253,.413,.184,.036,c)
    }
  }
}
