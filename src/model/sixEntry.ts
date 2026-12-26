import type {Model} from './api'
import type {Face} from './residenceFace'
import {eastSixGate} from './eastTowerPlan'
import {entryLamps} from './residencePlan'
import {sixSill,sixSteps} from './sixSteps'

const navy=0x29374b,edge=0x536881,seal=0x192638
const limestone=0xc0c1c3,granite=0x727e91
const {x,width,d,top,head,pier}=eastSixGate
const clear=width-2*pier,h=top-head

function stairs(m:Model,f:Face,detail:boolean){
  const {box,face,p}=f
  for(const [i,{front,base,top,width}] of sixSteps.entries()){
    const height=top-base
    if(!detail){
      box(x,top-height/2-.002,front/2,width,height+.004,front,limestone,'stone')
      continue
    }
    // Recess the vertical face just under each pale stone nosing.
    const core=front-.017
    box(x,base+(height-.035)/2,core/2,width-.034,height-.026,core,0xb1b2b6,'stone')
    box(x,top-.0165,front/2,width,.033,front,limestone,'stone')
    face(x,top-.043,core+.004,width-.034,.018,0x727580,'stone')
    const back=i===2?eastSixGate.glass:sixSteps[i+1].front
    for(let j=1;j<11;j++){
      const a=x+width*(j/11-.5),b=a+.009
      face(a+.0045,top-.0165,front+.002,.009,.033,0x838892,'stone')
      m.quad(p(a,top+.0018,front),p(b,top+.0018,front),p(b,top+.0018,back),p(a,top+.0018,back),0x969ba1,'stone')
    }
  }
}

/** The Security Office photos show open pairs during the drill. Model the
 * same four leaves closed in the existing pane, keeping its optical plane
 * and the exterior stone gate. The upper floor is outside these photos. */
export function sixEntry(m:Model,f:Face,detail:boolean,name:string){
  const {box,face,p}=f
  stairs(m,f,detail)
  for(const sign of [-1,1]){
    const centre=x+sign*(clear+pier)/2
    box(centre,h/2,d/2,pier,h,d,granite,'stone')
    if(detail){
      const jamb=x+sign*(clear/2-.006)
      m.quad(p(jamb,sixSill,.4),p(jamb,sixSill,d),p(jamb,h,d),p(jamb,h,.4),0x414c64,'stone')
      const H=h-sixSill
      for(let i=1;i<6;i++)face(centre,sixSill+i*H/6,d+.006,pier,.017,0x384059,'metal')
      for(const k of [-1,1])face(centre+k*pier/6,sixSill+H/2,d+.009,.012,H,0x3b465d,'metal')
      face(centre,sixSill+.053,d+.012,pier,.106,0x46516a,'stone')
    }
  }
  box(x,h+head/2,d/2,width,head,d,granite,'stone')
  box(x,3.2,.604,clear,.209,.44,navy,'metal')

  // One unit is about 60 px in photo 4. The fixed lights occupy five
  // units on the left and one on the right. Each pair occupies 1.5.
  const pitch=clear/9
  const at=(k:number)=>x+(k-4.5)*pitch
  const bar=(u:number,y:number,w:number,H:number)=>{
    if(detail){
      box(u,y,.438,w,H,.104,navy,'metal')
      face(u-w*.29,y,.495,.013,H,edge,'metal')
    }else face(u,y,.49,w,H,navy,'metal')
  }
  const bottom=sixSill+.041,H=3.105-bottom,mid=bottom+H/2
  for(const k of [0,1,2,3,4,5,6.5,8,9])bar(at(k),mid,k===5||k===6.5||k===8?.103:.072,H)
  for(const k of [0,1,2,3,4,8]){
    const u=at(k+.5)
    const span=pitch-.069
    if(detail){
      box(u,2.24,.437,span,.067,.103,navy,'metal')
      face(u,2.255,.494,span,.013,edge,'metal')
      // Short paired lights above the fixed panes in the left-hand bank.
      if(k<5)bar(u,2.688,.047,.827)
    }else face(u,2.24,.488,span,.067,navy,'metal')
  }
  for(const k of [5.75,7.25]){
    const joint=at(k)
    const leaf=.75*pitch
    for(const sign of [-1,1]){
      const centre=joint+sign*leaf/2
      bar(joint+sign*.033,mid,.056,H)
      if(!detail)continue
      const inset=joint+sign*(leaf-.073)
      bar(inset,mid,.041,H)
      face(centre,bottom+.029,.45,leaf-.112,.058,navy,'metal')
      face(centre,3.044,.451,leaf-.11,.076,navy,'metal')
      face(inset+sign*.023,mid,.481,.014,H,seal,'metal')
      // One vertical stainless pull per leaf and two short mounting stems.
      const a=joint+sign*.105
      m.cylinder(p(a,1.845,.5825),.02,.87,0xc8ccd3,'metal',.02,8)
      for(const y of [1.56,2.12]){
        box(a,y,.487,.042,.041,.188,0x949daa,'metal')
        box(a,y,.416,.057,.057,.042,0xa8b1bd,'metal')
      }
    }
  }
  box(x,sixSill+.026,.44,clear,.063,.095,navy,'metal')
  if(!detail)return
  face(x,sixSill+.015,.492,clear,.016,edge,'metal')
  for(let i=0;i<=8;i++)bar(x+clear*(i/8-.5),(h+3.295)/2,i%2?.052:.084,h-3.295)
  for(const y of [4.466,5.675,5.83]){
    box(x,y,.434,clear,y===5.83?.075:.048,.079,navy,'metal')
    face(x,y+.014,.482,clear,.015,edge,'metal')
  }
  // Folded front lip, drip and soffit. Original two fittings and baked
  // illumination stay centred under the projecting head.
  box(x,3.236,.78,clear+.04,.092,.188,0x536580,'metal')
  face(x,3.268,.879,clear,.019,0x8797ac,'metal')
  box(x,3.103,.812,clear,.043,.055,seal,'metal')
  box(x,3.092,.51,clear,.017,.055,edge,'metal')
  for(const offset of entryLamps(width,true)){
    box(x+offset,3.089,.683,1.21,.062,.24,0x343f43,'metal')
    face(x+offset,3.069,.814,1.15,.059,0xffe7bf,'opal')
  }
  if(name)m.sign(name,p(x,h+head*.5,d+.045),3.11,.623,f.yaw,0xf7eacf,'serif',0,.59)
  for(let k=-6;k<=6;k++)face(x+k*width/13,h+head*.5,d+.012,.022,head,0x455358,'metal')
  face(x,h+.038,d+.016,width,.057,0x46555b,'metal')
  box(x,top+.025,d*.46,width+.14,.085,d*1.25,0x899799,'metal')
  face(x,top-.034,d*1.085+.008,width+.14,.036,0x4e5b60,'metal')
}
