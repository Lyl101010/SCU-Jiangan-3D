import type {Building} from '../core/types'
import type {Model} from './api'
import type {Face} from './residence'
import {oldEast,pairDoor,fourDoor,fourStair} from './residencePlan'
import {fourTiles,stairWall} from './eastPairDoor'

// SCU 12556. A wall is laid out from the near end of the lane towards
// the back. Only the face coordinate reverses on No. 5, never its normal.
const clay=0xe79990, chalk=0xf6f5f4, stone=0xd8cbc1
const warm=[0x495159,0x56565b,0x3a4049,0x43404a,0x696568,0x3e434a,0x353942]
const sides=[-1,1]
type Opening={x:number,width:number,kind:'window'|'vent'|'stair'}

/** A perforated rainscreen, made from two spaced plates flanking a
 * strip of pale tile. The shadow belongs to the lip, not another hole. */
function plates(m:Model,f:Face,x:number,y:number,pale:boolean){
  const {p,face}=f
  const k=pale?0xd3aa9c:0xd97e68
  face(x,y-.017,.014,1.224,1.285,pale?0xd2c7bd:0xc38173)
  face(x,y,.025,.254,1.231,stone,'residenceTile')
  for(const sign of sides){
    const cx=x+sign*.356,l=cx-.242,r=cx+.242,lo=y-.608,hi=y+.608
    m.quad(p(l,lo,.065),p(r,lo,.065),p(r,hi,.065),p(l,hi,.065),k,'eastPanel',[0,0,1,1])
    f.returnWall(sign<0?l:r,lo,hi,0,.065,pale?0xc7998e:0xb76657)
    f.shelf(cx,lo,.484,0,.065,0x87544c)
  }
}

/** The reveal, pane and guard occupy different depths. Skip the slats,
 * guard and jambs on the distant mesh, but keep the same aperture edges. */
function aperture(m:Model,f:Face,s:Opening,lo:number,hi:number,seed:number,detail:boolean,base:boolean,pale:boolean,block:number){
  const {x,width,kind}=s,{face,p,shelf,returnWall}=f
  const l=x-width/2,r=x+width/2,h=hi-lo,cy=(lo+hi)*.5
  const vent=kind==='vent', balcony=kind==='window'&&!base
  const d=vent?-.117:balcony?-.482:-.124
  if(vent){
    face(x,cy,detail?d:.035,width,h,pale?0x574e50:0x5c4241,'metal')
    if(!detail)return
    // Thin tilted blades span each half. The two banks have a shared
    // tiled pier. A full-height bar down each grille would divide it twice.
    for(let j=0;j<10;j++){
      const bottom=lo+(j+.29)*h/10,top=bottom+.073
      m.quad(p(l,bottom,.012),p(r,bottom,.012),p(r,top,-.048),p(l,top,-.048),
        pale?0xb3aaa4:0x995954,'metal')
      // Fold the exposed edge down. Looking up parallel to the blade
      // used to reduce the entire screen to disconnected points.
      face(x,bottom-.025,.012,width,.05,pale?0xd7ccc4:0xc17b71,'metal')
    }
  }else{
    const lit=(seed%13)<3
    const tint=warm[seed%warm.length]
    if(!detail){
      face(x,cy,.035,width,h,lit?0x626365:tint,lit?'lit':'darkGlass')
      return
    }
    const room=2*((seed*7+Math.floor(seed/11))%29)
    const flags=2*(block+(lit?4:0)+(base?0:balcony?8:16))
    m.quad(p(l,lo,d),p(r,lo,d),p(r,hi,d),p(l,hi,d),tint,'eastGlass',[room,flags,room+1,flags+1])
    if(balcony){
      face(x+(seed%2?1:-1)*width*.155,cy,d+.018,.048,h,0x403f45,'metal')
      // A single continuous top rail sits above a low tile upstand.
      face(x,lo-.069,.015,width,.138,0xd2c4b8,'residenceTile')
      face(x,lo+.214,-.028,width,.048,0xf3eee5,'metal')
      for(const t of [-.414,0,.414])face(x+t*width,lo+.102,-.04,.032,.218,0xdddcd6,'metal')
    }else{
      face(x,cy,d+.021,.055,h,0x344149,'metal')
      face(x,hi-h*.29,d+.023,width,.048,0x444a4d,'metal')
      if(base&&seed%4===1){
        const a=l+.045,b=x-.045,y=hi-h*.27
        m.quad(p(a,y,.137),p(b,y,.137),p(b,hi,d+.03),p(a,hi,d+.03),0x748992,'darkGlass')
        face((a+b)/2,y,.139,b-a,.045,0x454952,'metal')
      }
    }
  }
  const side=vent?(pale?0xa29992:0xb6796f):balcony?0xd6cac5:0x928786
  // Return the whole opening to the glass so oblique and low views
  // cannot see through to the room on an adjacent face.
  returnWall(l,lo,hi,0,d,side)
  returnWall(r,lo,hi,d,0,side)
  shelf(x,lo,width,d,0,vent?side:stone)
  shelf(x,hi,width,0,d,vent?side:0x998e89)
}

/** The nominal outside face is v=0. Split the cladding at real window
 * edges, preserving a continuous ceramic grid across adjacent spandrels. */
export function eastScreens(m:Model,f:Face,b:Building,detail:boolean,wing:boolean,cut:number,step:number){
  const {w,box,face,p}=f,H=b.height-.18,base=pairDoor.height
  const second=b.id===oldEast[1],u=(x:number)=>second?w-x:x
  const fourth=!wing&&!second
  const door=fourth?fourDoor:{x:w/2,width:pairDoor.width}
  const block=wing?0:second?2:1
  const pitch=wing?w*.349:(w-2.46)/5.5
  const joint=cut+(wing?3*step:0)
  const tile=detail?'residenceTile':'mosaic'
  const slots:Opening[]=[]
  const ribs:number[]=[],panels:number[]=[]
  const group=(start:number)=>{
    for(const t of [.208,.761])slots.push({x:u(start+t*pitch),width:.212*pitch,kind:'window'})
    for(const t of [.411,.548])slots.push({x:u(start+t*pitch),width:.104*pitch,kind:'vent'})
    ribs.push(start+.48*pitch)
  }
  if(wing){
    const start=.082*w
    group(start)
    panels.push(start+pitch)
    slots.push({x:u(start+1.208*pitch),width:.212*pitch,kind:'window'})
    ribs.push(start+1.39*pitch)
  }else{
    for(let i=0;i<5;i++){
      const start=i*pitch+(i>=2?2.46:0)
      group(start)
      if(i===1||i>2)panels.push(start)
    }
    slots.push(fourth?{...fourStair,kind:'stair'}:{x:u(2*pitch+1.23),width:.94,kind:'stair'})
    slots.push({x:u(w-.282*pitch),width:.212*pitch,kind:'window'})
    panels.push(w-.5*pitch)
  }
  // Extend the salmon stair strip and the flank's blank return up to
  // the parapet. The far tip of the flank stays pale down to the ground.
  const bands=wing?[[0,.078*w,0],[.078*w,.588*w,joint],[.588*w,w,H]]:
    [[0,pitch*2,joint],[pitch*2,pitch*2+2.46,H],[pitch*2+2.46,w,joint]]
  const cladding=(l:number,r:number,lo:number,hi:number)=>{
    if(r-l<.0001||hi-lo<.0001)return
    for(const [a,b,t] of bands){
      const x=Math.max(l,u(second?b:a)),z=Math.min(r,u(second?a:b))
      if(z-x<.0001)continue
      const strip=(y:number,h:number,c:number)=>{
        if(h-y<=.0001)return
        const draw=(l:number,r:number,b:number,t:number)=>
          m.quad(p(l,b,0),p(r,b,0),p(r,t,0),p(l,t,0),c,tile,[l,b,r,t])
        if(fourth&&detail&&y<base)fourTiles(x,z,y,h,draw)
        else draw(x,z,y,h)
      }
      strip(lo,Math.min(hi,t),clay)
      strip(Math.max(lo,t),hi,chalk)
    }
  }
  if(!detail)cladding(0,w,0,H)
  slots.sort((a,b)=>a.x-b.x)
  let cursor=0
  for(const [j,s] of slots.entries()){
    const l=s.x-s.width/2,r=s.x+s.width/2
    if(detail)cladding(cursor,l,0,H)
    cursor=r
    let previous=0
    for(let k=0;k<b.floors;k++){
      if(!k&&!wing&&(fourth?s.x>11.5&&s.x<25:Math.abs(s.x-w*.5)<pairDoor.width/2+.31+s.width*.5))continue
      const y=k?base+step*(k-1):0
      const vent=s.kind==='vent',stair=s.kind==='stair'
      const byDoor=fourth&&s.x>11.5&&s.x<22
      if(fourth&&stair){
        const rise=(b.height-.69-fourStair.sill)/(b.floors-1)
        if(k===1&&detail)cladding(l,r,previous,fourStair.sill)
        const low=fourStair.sill+(k-1)*rise
        stairWall(m,f,low,low+rise,k,detail,k===b.floors-1)
        previous=low+rise
        continue
      }
      const lo=k===1&&byDoor?(vent?3.61:4.48):k?y+step*(vent?.112:stair?.314:.425):vent?.53:.875
      const hi=k===1&&byDoor?5.42:k?y+step*(stair?.827:.77):vent?3.19:2.958
      const seed=17*j+23*k+7*k*j+(second?62:41)+(wing?87:0)
      if(detail)cladding(l,r,previous,lo)
      if(!k&&!vent){
        const dx=(s.width-Math.min(s.width,.926))*.5
        if(detail){
          cladding(l,l+dx,lo,hi)
          cladding(r-dx,r,lo,hi)
        }
        aperture(m,f,{...s,width:s.width-2*dx},lo,hi,seed,detail,true,false,block)
      }else aperture(m,f,s,lo,hi,seed,detail,!k,lo>=joint,block)
      previous=hi
    }
    if(detail)cladding(l,r,previous,H)
  }
  if(!detail)return
  cladding(cursor,w,0,H)
  for(const s of ribs){
    const x=u(s)
    const y=fourth&&x>11.5&&x<25?base:0
    box(x,(joint+y)*.5,.041,.124,joint-y,.09,0xe4a398)
    box(x,(joint+H)*.5,.041,.124,H-joint,.09,chalk)
  }
  for(const t of panels){
    const x=u(t)
    const under=wing||Math.abs(x-door.x)>door.width*.5+.84
    for(const sign of sides){
      const a=x+sign*.718,low=under?0:base
      box(a,(joint+low)*.5,.065,.157,joint-low,.141,0xe8a79a)
      box(a,(joint+H)*.5,.065,.157,H-joint,.141,chalk)
    }
    for(let k=under?0:1;k<b.floors;k++){
      const y=k?base+step*(k-.398):1.97
      plates(m,f,x,y,y>joint)
    }
  }
  if(wing||fourth)return
  for(const x of [u(2*pitch),u(2*pitch+2.46)])
    box(x,H*.5,.092,.236,H,.19,0xe19b8f)
  // Narrow steel ties below the gallery canopy, clear of the main door.
  face(w/2,base-.067,1.178,w,.063,0xccd0c9,'metal')
  for(let j=0;j<=16;j++){
    const x=.26+j*(w-.52)/16
    if(Math.abs(x-w/2)>3.68)
      box(x,base-.178,.554,.058,.122,1.114,0x46565b,'metal')
  }
}
