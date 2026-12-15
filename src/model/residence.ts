import type { Building, Point } from '../core/types'
import { frame, type Model, type Surface } from './api'
import { eastSixGate } from './eastResidences'

/** West compounds 2, 6 and 7 surround the axis in the 2008 courtyard view.
 * East 4/5 and 6 belong to two different generations of high-rise design.
 * Edge numbers refer to the clockwise rings archived with this project. */
type Wing={front:number; roof:number; gallery:number[]; blank?:number; end?:number}
const west:Record<string,Wing>={
  w599579627:{front:5,roof:6,gallery:[1,3],end:5},
  w599579628:{front:5,roof:3,gallery:[3],blank:4},
  w599579629:{front:11,roof:1,gallery:[1,10],blank:0},
  w599579630:{front:7,roof:1,gallery:[1,6],end:7},
  w599628789:{front:4,roof:2,gallery:[2]},
  w599628791:{front:11,roof:1,gallery:[1,3]}
}
const oldEast=['w923118807','w923118700']
const newEast='w956998276'
export function isResidence(b:Building){
  return Object.hasOwn(west,b.id)||oldEast.includes(b.id)||b.id===newEast
}

const cream=0xf4efe4, zinc=0xb6b9b6, iron=0x36454a
const brick=0xde9386, white=0xf2f0eb, dark=0x55595a
const panes=[0x395462,0x4f6974,0x3c5767,0x2f444e,0x456174,0x647980,0x455b69]
function elevation(m:Model,a:Point,b:Point){
  const yaw=Math.atan2(a[1]-b[1],b[0]-a[0]), w=Math.hypot(a[0]-b[0],a[1]-b[1])
  const {p}=frame(a,yaw)
  const box=(x:number,y:number,z:number,u:number,h:number,d:number,c:number,s:Surface='plaster')=>
    m.box(p(x,y,z),[u,h,d],c,yaw,s)
  // Most window parts are recessed behind balcony fins. A single quad
  // instead of a closed box avoids drawing thousands of invisible backs.
  function face(x:number,y:number,z:number,u:number,h:number,c:number,s:Surface='plaster'){
    const l=x-u*.5,r=x+u*.5,lo=y-h*.5,hi=y+h*.5
    m.quad(p(l,lo,z),p(r,lo,z),p(r,hi,z),p(l,hi,z),c,s)
  }
  function returnWall(x:number,lo:number,hi:number,v:number,u:number,c:number){
    m.quad(p(x,lo,v),p(x,lo,u),p(x,hi,u),p(x,hi,v),c,'plaster')
  }
  function shelf(x:number,y:number,w:number,v:number,u:number,c:number){
    const l=x-w*.5,r=x+w*.5
    m.quad(p(l,y,u),p(r,y,u),p(r,y,v),p(l,y,v),c,'plaster')
  }
  return {p,w,yaw,face,box,returnWall,shelf}
}
type Face=ReturnType<typeof elevation>

/** Recessed glazing, slim metal doors and an overhanging glass awning. */
function entry(m:Model,f:Face,detail:boolean,u:number,w:number,h:number,frameColor:number,name:string){
  const {box,face,p,yaw}=f
  box(u,h/2,.14,w,h,.42,frameColor,'stone')
  const width=w-.82
  face(u,h*.45,.39,width,h*.9,0x325465,'darkGlass')
  box(u,2.98,.96,w+.24,.13,2.16,zinc,'metal')
  if(!detail)return
  box(u,3.06,.98,w+.07,.06,2.01,0x729b9a,'glass')
  for(let i=1;i<6;i++){
    const x=u+width*(i/6-.5)
    box(x,h*.45,.435,.071,h*.9,.09,iron,'metal')
    if(i%2)box(x,2.89,1.025,.07,.13,1.98,iron,'metal')
  }
  for(const y of [1.27,2.47,h>4?3.81:2.84])face(u,y,.444,width,.084,iron,'metal')
  for(const dir of [-1,1])box(u+.12*dir,1.33,.54,.042,.72,.054,zinc,'metal')
  for(let j=0;j<2;j++)box(u,.099+.064*j,.81-j*.16,w+.36-j*.21,.102,1.52-.32*j,0xb5ada1,'stone')
  if(name)m.sign(name,p(u,h*.95,.49),2.13,.34,yaw,0x763e2f)
}

function roof(f:Face,h:number,detail:boolean,tall=false){
  const {box,w,face}=f
  const u=w*(tall?.49:.35),a=tall?9.1:6.32,d=tall?4.68:3.41,z=-5.68,H=tall?3.56:1.65
  box(u,h+H*.5-.02,z,a,H,d,0xd4d2c8)
  box(u,h+H,z,a+.4,.18,d+.4,0x9f9f98,'roof')
  if(!detail)return
  for(const sign of [1,-1]){
    face(u+sign*a*.24,h+.58,z+d*.5+.02,a*.33,.75,iron,'metal')
    for(let i=0;i<5;i++)face(u+sign*a*.24,h+.30+i*.14,z+d*.5+.06,a*.33,.047,zinc,'metal')
  }
  for(let i=0;i<3;i++)box(u+a*.5+1.06+i*1.57,h+.363,z,1.19,.75,1.14,0xcacbc6,'metal')
}

/** The photo from West 2 and the oblique campus map agree on two low
 * ends facing one another. Partition the original footprint along its two
 * parallel long edges, so the ground-level perimeter remains unchanged. */
function shortWing(m:Model,b:Building,detail:boolean){
  const six=b.id==='w599579628'
  if(!six&&b.id!=='w599579629')return b.plan[0]
  const r=b.plan[0].slice(),i=six?4:0,j=i+1
  const left=r[i],right=r[j],d=six?11.65:10.64
  const cut=([x,z]:Point,[u,v]:Point):Point=>{
    const k=d/Math.hypot(u-x,v-z)
    return [x+(u-x)*k,z+(v-z)*k]
  }
  r[i]=cut(left,r[(i-1+r.length)%r.length])
  r[j]=cut(right,r[j+1])
  const a=[r[i],left,right,r[j]],H=six?4.36:7.28
  m.prism([a],0,3.26,0x788e80,'mosaic')
  m.prism([a],3.26,H-3.56,0xb0c0ac,'mosaic')
  m.prism([a],H-.3,.18,cream,'plaster')
  m.prism([a],H-.12,.12,0x90948f,'roof')
  for(let k=0;k<3;k++){
    const {w,face,box}=elevation(m,a[k],a[k+1])
    const n=k===1?4:3
    if(detail){
      box(w/2,H+.14,-.085,w,.34,.17,cream)
      box(w-.34,H*.49,.082,.128,H-.15,.124,zinc,'metal')
    }
    for(let l=0;l<n;l++){
      const x=(l+.5)*w/n
      const door=six&&k===1&&l===1
      for(let j=0;j<(six?1:2);j++){
        const u=six?1.46:1.04,v=door?2.46:j===0&&k===1?.72:1.52
        const y=j*3.28+(door?1.28:1.84)
        face(x,y,.145,u,v,0x3a525a,'darkGlass')
        if(!detail)continue
        face(x,y+v*.5+.065,.16,u+.12,.14,cream)
        face(x,y+v*.22,.167,u,.062,iron,'metal')
        for(let t=-1;t<=1;t++)face(x+t*u*.24,y-v*.14,.168,.045,v*.75,iron,'metal')
      }
    }
  }
  return r
}

/** Sage wall tiles, narrow stair lights and ivory box balconies. */
function westWing(m:Model,b:Building,detail:boolean,wing:Wing){
  const r=shortWing(m,b,detail),H=b.height,step=(H-.85)/b.floors
  const pale=b.id.startsWith('w599628')
  const wall=pale?0xd8ddd8:0xb7c8b8
  m.prism([r],0,step+.03,pale?0x9faeaf:0x809484,'mosaic')
  m.prism([r],step+.03,H-step-.84,wall,'mosaic')
  m.prism([r],H-.81,.74,cream,'plaster')
  m.prism([r],H-.07,.07,0x9c9d99,'roof')
  r.forEach((a,i)=>{
    const f=elevation(m,a,r[(i+1)%r.length]),{w,face,box,shelf,returnWall}=f
    const main=wing.front===i,end=wing.end===i
    if(i===wing.roof)roof(f,H,detail)
    if(detail&&w>7){
      face(w/2,H+.10,.008,w,.22,cream)
      box(w/2,H+.47,-.11,w,.063,.067,iron,'metal')
      for(let k=.26;k<w;k+=3.93)face(k,H+.30,-.083,.07,.43,iron,'metal')
    }
    if(w<6.05||wing.blank===i)return
    const gallery=wing.gallery.includes(i),count=end?3:b.id==='w599579627'&&i===6?4:Math.max(2,Math.round(w/(gallery?3.97:3.65)))
    const span=w/count,door=Math.floor(count*.5)
    if(detail&&w>9){
      const x=end?(b.id==='w599579627'?w-.38:.38):.26
      box(x,(H-.9)*.5,.115,.146,H-.81,.151,zinc,'metal')
      if(!gallery&&w>24)box(w-.22,(H-.9)*.5,.11,.14,H-.81,.145,zinc,'metal')
    }
    // The left corner of West 7 has stacked balconies over the footpath.
    if(end&&b.id==='w599579630'){
      const x=-.82,u=1.69
      face(x,(H+step)*.5,-1.03,u,H-step,wall)
      returnWall(-1.67,step,H,-1.03,-.08,wall)
      returnWall(.02,step,H,-1.03,-.08,wall)
      for(let k=1;k<b.floors;k++){
        const y=k*step
        face(x,y+.50,-.08,u,1.02,cream)
        face(x,y+1.59,-1.01,u*.86,2.47,0x354846,'darkGlass')
        shelf(x,y,u,-1.04,-.07,cream)
        if(!detail)continue
        face(x,y+1.13,-.065,u,.059,zinc,'metal')
        face(x,y+2.41,-.32,u,.044,zinc,'metal')
        if(k%3)face(x+(k%2-.5)*.47,y+1.91,-.38,.62,.85,k%2?0xd2c1b4:0x697e81)
      }
      shelf(x,H,u,-1.04,-.07,cream)
    }
    if(main){
      entry(m,f,detail,(door+.5)*span,Math.min(span*1.33,5.58),3.14,cream,'')
      if(detail&&namePlate(b.id)){
        const x=(door+.5)*span
        box(x,3.28,1.915,2.18,.453,.17,cream)
        m.sign(b.name,f.p(x,3.28,2.02),1.68,.32,f.yaw,0x773f37)
      }
    }
    for(let j=0;j<count;j++){
      const x=(j+.5)*span
      const service=b.id==='w599579627'&&i===6?(j===0||j===count-1):end?(b.id==='w599579627'?j===2:j===0):w>=19&&j%6===0
      const balcony=gallery&&!service&&((j+count)%4===1||i===6&&j===0)
      const u=Math.min(service?.88:balcony?2.15:1.47,span*.64),v=service?1.16:1.75
      if(service&&!end&&detail&&w>26)face(x,(H-.89)*.5,.06,span*.62,H-.91,0xe7e6dc)
      if(detail&&balcony) {
        for(const d of [-1,1])returnWall(x+d*span*.39,step,H-.79,.04,.94,cream)
        shelf(x,H-.80,span*.78,.04,.94,cream)
      }
      for(let k=0;k<b.floors;k++){
        if(!k&&main&&j===door)continue
        const y=(k+.55)*step
        const tint=panes[(7*i+5*j+3*k+i*j)%panes.length]
        const rail=balcony&&k>0
        const gy=rail?y-.07:y
        face(x,gy,detail?.135:.23,u,rail?2.43:v,tint,(k+j*3+i)%5===0?'lit':'darkGlass')
        if(!detail)continue
        if(rail){
          shelf(x,k*step+.13,span*.78,0,.95,cream)
          face(x,k*step+.49,.95,span*.78,.96,cream)
          face(x,k*step+1.07,.95,span*.71,.066,iron,'metal')
          face(x,gy,.164,.076,2.43,zinc,'metal')
          if((i*3+j+2*k)%7===0){
            face(x-.31,gy+.34,.72,.67,.85,[0x68798c,0xd9cbb8,0xc6d1cd][j%3])
            face(x+.36,gy+.24,.72,.42,1.13,0x6c7e80)
          }
        }else{
          face(x,gy+.014,.081,u+.077,v+.244,cream)
          face(x,gy+v*.205,.177,u,.058,iron,'metal')
          if(!service&&(end||k<4||j%2))face(x,gy-v*.14,.176,.061,v*.72,iron,'metal')
          if(end&&k===b.floors-1&&!service)for(const d of [-1,1])face(x+d*(u*.5+.098),gy,.17,.178,v,cream)
          if(!service&&!end&&k>0&&span>3.24&&(j+2*k)%7===0){
            const ax=x+u*.5+.43
            box(ax,gy-.38,.218,.77,.49,.38,0xecebe2,'metal')
            face(ax-.07,gy-.38,.412,.48,.36,0x808784,'metal')
            face(ax-.07,gy-.38,.42,.49,.036,zinc,'metal')
          }
        }
      }
    }
  })
}
function namePlate(id:string){return id==='w599579627'||id==='w599579629'||id==='w599579630'||id==='w599628789'}

/** Continuous ground canopy and the paired screens in SCU 12556.
 * Local u starts at the near end of the west wall of the courtyard.
 * Continue the observed near bays in a repeated rhythm beyond the stair. */
function inward(m:Model,f:Face,b:Building,detail:boolean,ground:number,step:number,cut:number,second:boolean){
  const {face,returnWall,shelf,box,w}=f,H=b.height
  const u=(v:number)=>second?w-v:v
  const silk=0xe2a098,frame=0x65575a
  const door=w*.5
  entry(m,f,detail,door,6.57,ground,brick,b.name)
  box(door,ground-.09,.55,w,.146,1.22,0x58585b,'metal')
  if(detail){
    face(door,ground-.05,1.171,w,.04,0xc5b7ac,'metal')
    for(let j=0;j<13;j++){
      const x=(j+.5)*w/13
      if(Math.abs(x-door)>3.72)box(x,ground-.26,.41,.08,.26,.86,iron,'metal')
    }
  }
  const bay=(w-2.46)/5.5
  const slots:{x:number;width:number;vent:boolean}[]=[]
  const add=(pos:number,width:number,vent=false)=>slots.push({x:u(pos),width,vent})
  const rib=(v:number,width:number,d:number)=>{
    const x=u(v)
    if(detail){
      box(x,cut*.5,d/2,width,cut,d,silk)
      box(x,(H+cut)*.5,d/2,width,H-cut,d,white)
    }else if(width>.29){
      face(x,cut*.5,d,width,cut,silk)
      face(x,(H+cut)*.5,d,width,H-cut,white)
    }
  }
  for(let i=0;i<5;i++){
    const start=i*bay+(i>=2?2.46:0)
    for(const j of [.195,.769])add(start+j*bay,bay*.209)
    for(const j of [.409,.566])add(start+j*bay,bay*.103,true)
    if(i>0)rib(start,.19,.45)
    rib(start+.487*bay,.107,.28)
  }
  const stair=bay*2+1.23
  face(u(stair),H*.5,.034,2.46,H,brick,'residenceTile')
  rib(stair-1.23,.36,.51)
  add(stair,.82)
  add(w-bay*.282,bay*.202)
  rib(w-bay*.5,.15,.35)
  for(const [j,{x,width,vent}] of slots.entries()){
    for(let k=0;k<b.floors;k++){
      if(!k&&Math.abs(x-door)<3.57+width*.5)continue
      const h=k?step:ground,y=k?ground+(k-1)*step:0
      const high=k>=6,c=high?white:brick
      const seed=3*k+5*j+(second?2:0)
      const sill=y+h*(vent?.156:k?.357:.25)
      const height=h*(vent?.72:k?.427:.535)
      const cy=sill+height/2
      if(vent){
        face(x,cy,.129,width,height,high?0x665f5a:0x683d3b,'metal')
        if(!detail)continue
        // The slats read edge-on at the far end of the passage.
        for(let l=0;l<9;l++)face(x,sill+(l+.5)*height/9,.18,width,.091,high?0xd3cbc2:0xb76b63,'metal')
        face(x,cy,.207,.034,height,high?0xbfb3a9:0xa66356,'metal')
        continue
      }
      const lit=seed%6===0,glass=panes[seed%panes.length]
      face(x,cy,.084,width,height,lit?0x586e74:glass,lit?'lit':'darkGlass')
      if(!detail)continue
      const d=.368
      shelf(x,sill,width,.073,d,c)
      shelf(x,sill+height,width,.073,d,high?0xb1aaa2:0xaf7065)
      for(const sign of [-1,1])returnWall(x+sign*width/2,sill,sill+height,.066,d,c)
      face(x,cy,.112,.05,height,frame,'metal')
      face(x,sill+height*.77,.137,width,.052,frame,'metal')
      for(const h of [.118,.347])face(x,sill+h,d-.02,width,.04,0xb8b7af,'metal')
      if(width>1.55&&k&&seed%4!==0){
        const ax=x+(j%4===0?-1:1)*(width*.5+.18)*(second?-1:1)
        face(ax,cy,.17,.246,.95,high?0xc6bdb4:0xce817b)
        for(const offset of [-.23,0,.23])face(ax,cy+offset,.186,.103,.095,0x825f58,'metal')
      }
    }
  }
}

function eastPair(m:Model,b:Building,detail:boolean){
  const r=b.plan[0],H=b.height,n=b.floors,ground=3.88,step=(H-.69-ground)/(n-1)
  const cut=19.32,second=b.id===oldEast[1]
  const tile=detail?'residenceTile':'mosaic'
  m.prism(b.plan,0,cut,brick,tile)
  m.prism(b.plan,cut,H-cut-.18,white,tile)
  m.prism(b.plan,H-.18,.18,0xa1958a,'roof')
  r.forEach((a,i)=>{
    const f=elevation(m,a,r[(i+1)%r.length]),{w,face,box,shelf,returnWall}=f
    const front=i===3,flank=second?i===6:i===0,end=second?i===4:i===2
    if(detail)box(w*.5,H+.20,-.082,w,.42,.187,cream)
    if(front){
      roof(f,H,detail,true)
      inward(m,f,b,detail,ground,step,cut,second)
      return
    }
    // This return is a blank wall behind the single stair window.
    if(second?i===5:i===1){face(w/2,H*.5,.045,w,H,brick,tile);return}
    const count=flank?7:end?1:Math.max(1,Math.round(w/4.25)),span=w/count
    if(end||flank){
      const band=end?4.12:w*.39
      const x=end?(second?w-band/2:band/2):(second?band/2:w-band/2)
      face(x,(H+cut)*.5,.04,band,H-cut,brick,tile)
    }
    for(let j=0;j<count;j++){
      const index=second?count-1-j:j
      if(flank&&index>4)continue
      const service=flank&&(index===1||index===3)
      const x=end?(second?w-3.31:3.31):(j+.5)*span
      const u=service?span*.55:end?1.31:Math.min(2.25,span*.62)
      for(let k=0;k<n;k++){
        const base=k?ground+(k-1)*step:0,h=k?step:ground
        const y=base+h*(end&&k?.66:service?.54:.59)
        const high=k>=6,c=high?white:brick
        const tint=panes[(i+3*j+k*4)%panes.length]
        const sy=service?h*.72:end?h*.52:h*.45
        face(x,y,.121,u,sy,service?0x634e4b:tint,service?'metal':(k+3*j+i)%5===0?'lit':'darkGlass')
        if(!detail)continue
        if(service){
          for(let l=-4;l<=4;l++)face(x,y+l*sy/9,.183,u+.061,.093,high?0xd3cdc2:0xc57562,'metal')
          for(const d of [-1,0,1])face(x+d*u*.28,y,.199,.066,sy,c)
        }else if(flank||end){
          const sill=y-sy*.5
          shelf(x,sill,u,.09,.28,c)
          for(const d of [-1,1]){
            returnWall(x+d*u*.5,sill,sill+sy,.087,.28,end?brick:c)
            face(x+d*u*.28,y,.165,.053,sy,iron,'metal')
          }
          if(!end)face(x,sill+.33,.27,u,.065,cream,'metal')
        }else{
          face(x,y,.21,.064,sy,zinc,'metal')
          face(x,y-sy/2,.222,u+.11,.082,cream)
        }
      }
    }
  })
}

/** A two-storey stone portal, including recessed green glazing,
 * upper lights and four door leaves below the transom. */
function towerPortal(f:Face,detail:boolean){
  const {face,box}=f
  const {x,width,d,top}=eastSixGate
  const pier=2.27,inside=width-2*pier,head=1.38,h=top-head
  const basalt=0x43494a,sash=0x334144
  for(const sign of [-1,1])box(x+sign*(inside+pier)/2,h/2,d/2,pier,h,d,basalt,'stone')
  box(x,h+head/2,d/2,width,head,d,basalt,'stone')
  face(x,h/2,.395,inside,h,0x3d6364,'darkGlass')
  box(x,3.20,.604,inside,.22,.44,sash,'metal')
  box(x,.051,.95,inside+.44,.118,1.94,0xa39c91,'stone')
  if(!detail)return
  box(x,.141,.815,inside+.22,.087,1.59,0xc6beb1,'stone')
  for(let j=0;j<=8;j++){
    const u=x+inside*(j/8-.5)
    box(u,h/2,.545,j%2?.065:.105,h,.225,sash,'metal')
    if(j===3||j===5){
      for(const e of [-1,1])box(u+e*.125,1.44,.719,.048,.78,.091,zinc,'metal')
    }
  }
  face(x,3.26,.839,inside,.086,0xbccccc,'metal')
  for(const y of [.27,2.53,5.65])face(x,y,.676,inside,.075,0x4e6264,'metal')
  for(const i of [-3.5,-2.5,2.5,3.5]){
    const u=x+inside*i/8
    face(u,1.37,.416,inside/8-.112,1.87,0x527374,'glass')
    face(u,4.53,.416,inside/8-.112,1.54,0x5a7477,'lit')
  }
  for(let k=-6;k<=6;k++)face(x+k*width/13,h+head*.5,d+.012,.026,head,0x272e30)
  for(const sign of [-1,1]){
    const u=x+sign*(inside+pier)/2
    for(let i=1;i<=6;i++)face(u,i*h/7,d+.012,pier,.026,0x2b3437)
    face(u,top*.5,d+.012,.036,top,0x30383a)
  }
  box(x,top+.025,d*.46,width+.14,.085,d*1.25,0x71807f,'metal')
}

/** Paired ivory gallery bays, coral returns and the open frame above
 * the eaves in the 2020 East Garden completion photo. The construction
 * serial number is independent of the present dormitory address. */
function eastTower(m:Model,b:Building,detail:boolean){
  const r=b.plan[0],H=b.height,plinth=eastSixGate.plinth
  const step=(H-.64-plinth)/(b.floors-2)
  const coral=0xe69c85,tile=detail?'residenceTile':'mosaic'
  m.prism(b.plan,0,plinth,dark,'stone')
  m.prism(b.plan,plinth,H-plinth-.12,coral,tile)
  m.prism(b.plan,H-.12,.12,0xb2a7a0,'roof')
  r.forEach((a,i)=>{
    const f=elevation(m,a,r[(i+1)%r.length]),{w,face,box,shelf,returnWall}=f
    const front=i===7,wing=i===4,side=i===6
    if(front){
      roof(f,H,detail,true)
      towerPortal(f,detail)
    }
    if(detail){
      box(w*.5,H+.13,-.08,w,.33,.18,coral)
      box(w*.5,plinth,.19,w+.06,.158,.67,dark,'metal')
      face(w*.5,plinth-.22,.02,w,.22,0x3f4748,'stone')
    }
    if(front||wing){
      const pairs=front?7:4,stair=front?2:1
      const span=front?6.9:(w-1.6)/pairs
      const roofFrame=(u:number)=>box(u,H+1.3,.093,.54,2.71,.55,coral)
      for(let j=0;j<pairs;j++){
        const opening=j===stair
        const pitch=front&&opening?8.97:span
        const left=front?3.12+j*span+(j>stair?2.07:0):.8+j*span
        const x=left+pitch*.365
        const inGate=front&&(opening||j===3)
        const low=inGate?eastSixGate.top:plinth*.47
        const mid=(H+low)/2
        const width=pitch*(opening?.588:.727),half=width*.5
        const center=opening?left+pitch*.321:x
        // First floor and the lower pair of windows stop at the portal.
        if(!inGate){
          face(x,low*.51,.091,width*.81,low*.60,0x394b4f,'darkGlass')
          if(detail){
            for(let l=-2;l<=2;l++)face(x+l*width*.149,low*.51,.119,.061,low*.60,iron,'metal')
            face(x,low*.51,.135,width*.81,.045,zinc,'metal')
          }
        }
        roofFrame(left-.27)
        if(opening){
          // The central slot is much darker than the outer wall but
          // does not form a solid ribbon of glazing across the façade.
          face(center,mid,.077,width,H-low,0x86433a,'plaster')
          const windowX=left+pitch*.839
          for(let k=2;k<b.floors;k++){
            const y=plinth+(k-2)*step
            face(center-width*.23,y+step*.51,.14,width*.455,step*.57,0x392f36,k%5===1?'lit':'darkGlass')
            face(windowX,y+step*.51,.14,pitch*.163,step*.518,0x455b69,'glass')
            const band=Math.max(y,low)
            if(y+step*.19>band)face(center,(y+step*.19+band)/2,.81,width,y+step*.19-band,coral,tile)
            if(!detail)continue
            shelf(center,y+step*.19,width,.04,.81,coral)
            if(y>=low)shelf(center,y,width,.04,.81,0x704037)
            face(windowX,y+step*.51,.19,.055,step*.52,iron,'metal')
            if(k%4===1)face(windowX+pitch*.038,y+step*.59,.201,pitch*.073,step*.36,0x8c9a9c,'glass')
            for(const l of [-1,0,1])face(center-width*.23+l*.52,y+step*.51,.226,.061,step*.57,iron,'metal')
          }
          for(const dir of [-1,1]){
            const px=center+dir*half
            returnWall(px,low,H,.05,.82,coral)
            face(px+dir*.173,mid,.82,.35,H-low,coral,tile)
          }
          box(center,H-.22,.43,width,.52,.87,coral)
          continue
        }
        face(x,mid,.063,width,H-low,0xb6aca1,tile)
        const divider=span*.192
        face(x,mid,1.043,divider,H-low,0xe5e5df,tile)
        for(const d of [-1,1]){
          const edge=x+d*half
          face(edge-d*.096,mid,1.024,.196,H-low,white,tile)
          if(!detail)continue
          returnWall(edge,low,H,.055,1.024,white)
          returnWall(x+d*divider*.5,low,H,.055,1.043,cream)
        }
        if(detail)for(let k=-3;k<=3;k++)face(x+k*.163,mid,1.066,.035,H-low,0x93999a,'metal')
        for(let k=inGate?2:1;k<b.floors;k++){
          const y=k===1?low:plinth+(k-2)*step
          const h=k===1?plinth-low:step
          const sill=Math.max(y,low)
          const rail=k===1?.46:.947
          const c=k===1?0xbebeb4:white
          face(x,(sill+y+rail)/2,1.018,width,y+rail-sill,c,tile)
          for(const d of [-1,1]){
            const cx=x+d*span*.223
            const g=panes[(2*j+3*k+d+1)%panes.length]
            face(cx,y+h*.506,.15,span*.255,h*.834,g,(j+k+d)%4===0?'lit':'darkGlass')
            if(detail){
              face(cx,y+h*.55,.174,.069,h*.75,iron,'metal')
              face(cx,y+h*.72,.19,span*.254,.079,iron,'metal')
              if((j+k+d)%6===1)face(cx+d*.445,y+h*.523,.204,.72,h*.386,0x849293,'glass')
            }
          }
          if(!detail)continue
          if(sill===y)shelf(x,y+.106,width,.055,1.025,white)
          shelf(x,y+rail,width,.055,1.053,cream)
          if(sill===y)face(x,y+.059,1.05,width,.054,0x888e90,'metal')
          for(let q=0;q<2;q++)face(x,y+rail+.13+q*.166,1.06,width,.052,zinc,'metal')
          for(let q=0;q<8;q++)face(x+(q-3.5)*width*.116,y+rail+.15,1.069,.04,.291,zinc,'metal')
          for(let q=0;q<7;q++)face(x,sill+(q+.46)*(y+h-sill)/7,1.074,divider,.035,0x93999a,'metal')
        }
        face(x,H-.19,1.02,width,.62,white,tile)
        if(detail)box(x,H-.031,.50,width,.18,1.14,white)
      }
      box(w*.5,H+2.556,.093,w+.08,.228,.56,0xa85c4b,'metal')
      roofFrame(w-.72)
    }else if(w>6.5){
      const count=side?1:Math.max(2,Math.round(w/4.18)),span=w/count
      for(let j=0;j<count;j++){
        const x=side?w*.59:(j+.5)*span
        if(detail&&j%3===0)box(x-span*.38,H*.5,.17,.136,H,.21,0xb77461)
        for(let k=0;k<b.floors;k++){
          const y=k<2?(k+.54)*plinth*.5:plinth+(k-1.43)*step
          const g=panes[(j+k*3)%panes.length]
          face(x,y,detail?.141:.2,side?1.17:span*.48,1.52,g,(j+k)%6===0?'lit':'darkGlass')
          if(detail){
            face(x,y,.168,.06,1.51,iron,'metal')
            face(x,y-.81,.18,side?1.29:span*.51,.096,cream)
          }
        }
      }
    }
  })
}

export function residence(m:Model,b:Building,detail:boolean){
  if(Object.hasOwn(west,b.id))westWing(m,b,detail,west[b.id])
  else if(oldEast.includes(b.id))eastPair(m,b,detail)
  else if(b.id===newEast)eastTower(m,b,detail)
}
