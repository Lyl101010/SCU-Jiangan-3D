import type { Building, Point } from '../core/types'
import { frame, type Model, type Surface } from './api'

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
const brick=0xe0947c, white=0xece8df, dark=0x48484c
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

/** Inward elevations of East 4 and 5 overlook the broad passage visible
 * from the dining hall. Recessed windows alternate with paired vent panels. */
function eastPair(m:Model,b:Building,detail:boolean){
  const r=b.plan[0],H=b.height,n=b.floors,step=(H-.69)/n
  const cut=step*7,second=b.id===oldEast[1]
  m.prism(b.plan,0,cut,brick,'mosaic')
  m.prism(b.plan,cut,H-cut-.18,white,'mosaic')
  m.prism(b.plan,H-.18,.18,0xa1958a,'roof')
  r.forEach((a,i)=>{
    const f=elevation(m,a,r[(i+1)%r.length]),{w,face,box,returnWall,shelf}=f
    const front=i===3,flank=second?i===6:i===0,end=second?i===4:i===2
    if(detail)box(w*.5,H+.20,-.082,w,.42,.187,cream)
    if(front){
      roof(f,H,detail,true)
      entry(m,f,detail,w*.5,6.57,3.90,brick,b.name)
    }
    const count=front?14:flank?7:end?1:Math.max(1,Math.round(w/4.25)),span=w/count
    if(end||flank){
      const offset=second?w*.75:w*.23
      face(offset,H*.5,.085,Math.min(w*.45,5.57),H-.18,brick,'mosaic')
    }
    for(let j=0;j<count;j++){
      const service=(front&&[1,2,6,7,11,12].includes(j))||(flank&&(j===2||j===4))
      const x=end?(second?w*.72:w*.26):(j+.5)*span
      const u=service?span*.52:end?1.16:Math.min(2.25,span*.66)
      if(detail&&front&&j>0){
        const z=service||j%4===3?.145:.25
        const cx=j*span
        box(cx,cut*.5,z,.15,cut,z*2,0xc97460)
        box(cx,(H+cut)*.5,z,.15,H-cut,z*2,cream)
      }
      for(let k=0;k<n;k++){
        if(front&&!k&&Math.abs(x-w*.5)<3.48)continue
        const base=k*step,wy=base+step*.592,y=service?base+step*.54:wy
        const high=k>=7,c=high?white:brick
        const tint=panes[(i+3*j+k*4)%panes.length]
        const h=service?step*.72:end?step*.58:step*.45
        face(x,y,detail?.145:.243,u,h,service?0x565050:tint,service?'metal':(k+3*j+i)%5===0?'lit':'darkGlass')
        if(!detail)continue
        if(service){
          for(let l=0;l<7;l++)face(x,y+(l-3)*h/7,.242,u+.12,.107,high?0xd3cdc2:0xc5755e,'metal')
        }else if(front||flank){
          const sill=y-h*.5
          shelf(x,sill,u,.14,.48,c)
          for(const d of [-1,1])returnWall(x+d*u*.5,sill,sill+h,.14,.48,c)
          face(x,sill+.33,.45,u,.065,cream,'metal')
          if(k===0||k%3===0)face(x,y,.20,.068,h,zinc,'metal')
          if((j+k)%3===0&&span>3.35){
            const ax=x+u*.5+.32
            face(ax,y,.175,.44,1.25,high?0xd1cabc:0xbb7767)
            for(let l=-1;l<=1;l++)face(ax,y+l*.31,.191,.12,.12,0x796459,'metal')
          }
        }else{
          face(x,y,.21,.064,h,zinc,'metal')
          face(x,y-h/2,.222,u+.11,.082,cream)
        }
      }
    }
  })
}

/** Paired ivory gallery bays, coral vertical ribs and a dark two-storey plinth.
 * The newer tower is based on the 2020 completion photo and the map's
 * paired massing. The project's serial number is not a residence address. */
function eastTower(m:Model,b:Building,detail:boolean){
  const r=b.plan[0],H=b.height,step=(H-.64)/b.floors,plinth=step*2
  m.prism(b.plan,0,plinth,dark,'stone')
  m.prism(b.plan,plinth,H-plinth-.12,brick,'mosaic')
  m.prism(b.plan,H-.12,.12,0xb2a7a0,'roof')
  r.forEach((a,i)=>{
    const f=elevation(m,a,r[(i+1)%r.length]),{w,face,box,shelf,returnWall}=f
    const front=i===7,wing=i===4,side=i===6
    if(front)roof(f,H,detail,true)
    if(detail){
      box(w*.5,H+.13,-.08,w,.33,.18,brick)
      box(w*.5,plinth,.11,w+.06,.16,.39,dark,'metal')
    }
    if(front||wing){
      // One service slot slightly off-centre sits behind the dark stone portal.
      const pairs=front?7:4,span=(w-1.6)/pairs,stair=front?2:1
      const center=.8+(stair+.5)*span
      if(front){
        entry(m,f,detail,center,span+1.20,plinth+.52,0x33363a,'')
        const post=span*.5+.68
        for(const dir of [-1,1])box(center+dir*post,plinth*.5+.23,.34,.84,plinth+.48,1.0,0x3a3d40,'stone')
        box(center,plinth+.25,.34,post*2+.86,.62,1.0,0x3a3d40,'stone')
        if(detail){
          for(let j=-3;j<=3;j++)face(center+j*span/7,plinth*.5,.535,.061,plinth-.06,zinc,'metal')
          face(center,plinth*.51,.558,span,.124,zinc,'metal')
        }
      }
      for(let j=0;j<pairs;j++){
        const x=.8+(j+.5)*span,voidBay=j===stair
        const rear=x-(voidBay?span*.13:0)
        const low=voidBay?plinth:step*.98
        const broad=span*(voidBay?.64:.76)
        const mid=(H+low)*.5
        face(rear,mid,.077,broad,H-low,voidBay?0x924437:0xc9c7bb)
        if(!voidBay){
          // The return faces touch the masonry at their backs. The reveals
          // are visible in oblique views and cast on the glazing behind them.
          for(const d of [-1,1]){
            const edge=x+d*broad*.5
            if(detail)returnWall(edge,low,H,.05,1.02,white)
            face(edge-d*.118,mid,1.02,.24,H-low,white)
          }
          const divider=span*.17
          face(x,mid,1.03,divider,H-low,cream)
          if(detail){
            for(const dir of [-1,1])returnWall(x+dir*divider*.5,low,H,.05,1.03,white)
            for(let k=-1;k<=1;k++)face(x+k*.29,mid,1.057,.076,H-low,zinc,'metal')
          }
        }
        for(let k=0;k<b.floors;k++){
          if(k<2&&front&&voidBay)continue
          const y=k*step
          if(!k||voidBay){
            const u=voidBay?span*.63:span*.46
            face(rear,y+step*.51,.15,u,step*(voidBay?.69:.47),0x344649,'darkGlass')
            if(voidBay){
              face(x+span*.362,y+step*.54,.15,span*.175,step*.45,0x446679,'glass')
              if(detail){
                face(rear,y+.39,.29,span*.65,.78,brick)
                face(rear,y+1.09,.29,span*.65,.087,zinc,'metal')
              }
            }
            continue
          }
          const rail=k===1?.52:.93
          face(x,y+rail*.5,1.018,broad,rail,white)
          if(detail){
            shelf(x,y+.10,broad,.06,1.035,white)
            for(let q=0;q<2;q++)face(x,y+rail+.13+q*.13,1.037,broad,.057,zinc,'metal')
            for(let q=0;q<6;q++)face(x+(q-2.5)*broad*.143,y+rail+.105,1.043,.046,.246,zinc,'metal')
          }
          for(const d of [-1,1]){
            const cx=x+d*span*.207
            const g=panes[(2*j+3*k+d+1)%panes.length]
            face(cx,y+step*.511,.137,span*.283,step*.81,g,(j+k+d)%4===0?'lit':'darkGlass')
            if(detail){
              face(cx,y+step*.545,.163,.07,step*.73,iron,'metal')
              face(cx,y+step*.72,.188,span*.277,.081,iron,'metal')
            }
          }
        }
        const gap=voidBay?broad*.73:broad
        box(x-span*.5,H+1.24,.003,.55,2.68,.51,brick)
        face(x,H-.11,1.02,gap,.66,voidBay?brick:white)
        if(detail)box(x,H-.031,.50,gap,.18,1.15,voidBay?brick:white)
      }
      box(w*.5,H+2.59,.003,w+.12,.25,.56,0x9d5449,'metal')
      box(w-.8,H+1.24,.003,.55,2.68,.51,brick)
    }else if(w>6.5){
      const count=side?1:Math.max(2,Math.round(w/4.18))
      const span=w/count
      for(let j=0;j<count;j++){
        const x=side?w*.59:(j+.5)*span
        if(detail&&j%3===0)box(x-span*.38,H*.5,.17,.136,H,.21,0xb0644f)
        for(let k=0;k<b.floors;k++){
          const y=(k+.57)*step,g=panes[(j+k*3)%panes.length]
          face(x,y,detail?.14:.20,side?1.17:span*.48,1.52,g,(j+k)%6===0?'lit':'darkGlass')
          if(detail){
            face(x,y,.16,.06,1.51,iron,'metal')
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
