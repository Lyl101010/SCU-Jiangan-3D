import type { Building } from '../core/types'
import type { Model } from './api'
import {sixEntry} from './sixEntry'
import {elevation,foyer,type Face} from './residenceFace'
import {towerFace} from './eastTowerFace'
import {sixStakes} from './eastStakes'
import {eastScreens} from './eastScreens'
import {eastPairDoor} from './eastPairDoor'
import {eastSixGate,renderEastRoof,roofRoom as roof} from './eastTowerPlan'
import {lowResidence} from './westLow'
import {westReveals} from './westTiles'
import {endCap,sideBalconies} from './westEnds'
import { westWindows } from './westWindows'

import {west,oldEast,newEast,westBays,shortEnd,pairDoor,entranceStep,entryLamps,type Wing} from './residencePlan'
export function isResidence(b:Building){
  return Object.hasOwn(west,b.id)||oldEast.includes(b.id)||b.id===newEast
}

const cream=0xf4efe4, zinc=0xb6b9b6, iron=0x36454a
const brick=0xe79990, white=0xf2f0eb, dark=0x84949c
const panes=[0x395462,0x4f6974,0x3c5767,0x2f444e,0x456174,0x647980,0x455b69]
export type {Face} from './residenceFace'

/** Recessed glazing, slim metal doors and an overhanging glass awning. */
function entry(m:Model,f:Face,detail:boolean,u:number,w:number,h:number,frameColor:number,name:string,id:string){
  const {box,face,p,yaw}=f
  box(u,h/2,.14,w,h,.42,frameColor,'stone')
  const width=w-.82
  foyer(m,f,u,width,h*.9,.39,id)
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
  for(const t of entranceStep)box(u,t.y,t.z,w+t.extra,t.h,t.d,0xb5ada1,'stone')
  for(const offset of entryLamps(w)){
    box(u+offset,2.89,1.54,.79,.044,.21,iron,'metal')
    face(u+offset,2.877,1.65,.68,.054,0xffe4b2,'opal')
  }
  if(name){
    box(u,3.254,2.005,2.71,.485,.235,0x814236,'metal')
    m.sign(name,p(u,3.254,2.134),2.17,.39,yaw,0xffefd4,'serif',0,.68)
  }
}

/** Model the two low wings separately from the main blocks. */
function shortWing(m:Model,b:Building,detail:boolean){
  const end=shortEnd(b)
  if(!end)return b.plan[0]
  const {r,a,H,six}=end
  const faces=a.slice(0,-1).map((pt,i)=>elevation(m,pt,a[i+1]))
  lowResidence(m,a,H,six,detail,faces)
  return r
}

/** Sage wall tiles, narrow stair lights and ivory box balconies. */
function westWing(m:Model,b:Building,detail:boolean,wing:Wing){
  const r=shortWing(m,b,detail),H=b.height,step=(H-.85)/b.floors
  const pale=b.id.startsWith('w599628')
  const wall=pale?0xd8ddd8:b.id==='w599579627'?0xadb9b2:0xa8b5ae
  const tile=pale?'mosaic':'residenceTile'
  const plinth=pale?step+.03:3.13
  const rim=H-(pale?.81:b.id==='w599579630'?1.45:1.34)
  m.prism([r],0,plinth,pale?0x9faeaf:0x698074,tile)
  const six=b.id==='w599579627',seven=b.id==='w599579630'
  m.prism([wing.end!==undefined?westReveals(r,six):r],plinth,rim-plinth,wall,tile)
  const top=six||seven?H-.27:H
  m.prism([r],rim,top-.07-rim,pale?cream:0xf3f8ff,pale?'plaster':tile)
  m.prism([r],top-.07,.07,0x9c9d99,'roof')
  r.forEach((a,i)=>{
    const f=elevation(m,a,r[(i+1)%r.length]),{w,face,box,shelf,returnWall}=f
    const main=wing.front===i,end=wing.end===i
    if(end)endCap(m,f,six,H,rim,detail)
    else if(i===wing.roof&&!six)roof(f,top,detail)
    if(detail&&w>7&&!end&&(six||seven)){
      box(w/2,top+.254,-.113,w,.037,.043,iron,'metal')
      box(w/2,top+.098,-.113,w,.031,.043,iron,'metal')
      for(let k=.12;k<w;k+=1.52)box(k,top+.135,-.113,.037,.274,.04,iron,'metal')
    }else if(detail&&w>7&&!end){
      face(w/2,H+.10,.008,w,.22,cream)
      box(w/2,H+.47,-.11,w,.063,.067,iron,'metal')
      for(let k=.26;k<w;k+=3.93)face(k,H+.30,-.083,.07,.43,iron,'metal')
    }
    if(w<6.05||wing.blank===i)return
    const {gallery,count,span,start,door,x:doorX,width:doorWidth}=westBays(b,i,w,wing)
    if(detail&&w>9&&!end&&!(six&&i===6)){
      const x=.26
      box(x,(H-.9)*.5,.115,.146,H-.81,.151,zinc,'metal')
      if(!gallery&&w>24)box(w-.22,(H-.9)*.5,.11,.14,H-.81,.145,zinc,'metal')
    }
    if(end&&seven)sideBalconies(f,detail)
    if(main){
      entry(m,f,detail,doorX,doorWidth,3.14,cream,'',b.id)
      if(detail&&namePlate(b.id)){
        const x=doorX
        box(x,3.28,1.915,2.18,.453,.17,cream)
        m.sign(b.name,f.p(x,3.28,2.02),1.68,.32,f.yaw,0x773f37)
      }
    }
    if(westWindows(m,b,i,detail,f))return
    for(let j=0;j<count;j++){
      const x=start+(j+.5)*span
      const service=w>=19&&j%6===0
      const laundry=seven&&i===6&&j===count-2
      const balcony=gallery&&!service&&!laundry&&((j+count)%4===1||i===6&&j===0)
      const u=Math.min(service?.88:balcony?2.15:1.47,span*.64),v=service?1.16:1.75
      if(service&&detail&&w>26)face(x,(H-.89)*.5,.06,span*.62,H-.91,0xe7e6dc)
      if(detail&&balcony) {
        for(const d of [-1,1])returnWall(x+d*span*.39,step,H-.79,.04,.94,cream)
        shelf(x,H-.80,span*.78,.04,.94,cream)
      }
      for(let k=0;k<b.floors;k++){
        if(!k&&main&&j===door)continue
        if(laundry&&k>0){
          const centre=3.28+(k-1)*2.82+1.24
          face(x,centre,.13,1.68,2.29,0x415965,'darkGlass')
          if(detail)face(x,centre,.151,.061,2.29,zinc,'metal')
          continue
        }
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
          if(!service&&(k<4||j%2))face(x,gy-v*.14,.176,.061,v*.72,iron,'metal')
          if(!service&&k>0&&span>3.24&&(j+2*k)%7===0){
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

/** The two 17-storey towers enclose a pedestrian court. The front and
 * flank are true pierced walls. Keep the roof separate so a solid prism
 * cannot cover the recessed glass. Rear elevations are approximate. */
function eastPair(m:Model,b:Building,detail:boolean){
  const r=b.plan[0],H=b.height,n=b.floors,ground=pairDoor.height,step=(H-.69-ground)/(n-1)
  const cut=19.32,second=b.id===oldEast[1]
  const tile=detail?'residenceTile':'mosaic'
  m.prism(b.plan,H-.18,.18,0xa1958a,'roof')
  r.forEach((a,i)=>{
    const f=elevation(m,a,r[(i+1)%r.length]),{w,face,box,shelf,returnWall}=f
    const front=i===3,flank=second?i===6:i===0,end=second?i===4:i===2
    if(detail)box(w*.5,H+.20,-.082,w,.42,.187,cream)
    if(front||flank){
      if(front){
        roof(f,H,detail,true)
        if(second){
          entry(m,f,detail,w/2,pairDoor.width,ground,brick,b.name,b.id)
          box(w/2,ground-.073,.558,w,.089,1.218,0x74868a,'metal')
        }else eastPairDoor(m,f,detail)
      }
      eastScreens(m,f,b,detail,flank,cut,step)
      return
    }
    // Blank return behind the column of stair lights.
    const top=H-.18
    if(second?i===5:i===1){face(w/2,top*.5,0,w,top,brick,tile);return}
    face(w/2,cut/2,0,w,cut,brick,tile)
    const band=end?4.12:0,ym=(top+cut)*.5
    if(end)face(second?w-band/2:band/2,ym,0,band,top-cut,brick,tile)
    face((w+(second?-band:band))*.5,ym,0,w-band,top-cut,white,tile)
    const count=end?1:Math.max(1,Math.round(w/4.25)),span=w/count
    for(let j=0;j<count;j++){
      const x=end?(second?w-3.31:3.31):(j+.5)*span
      const u=end?1.31:Math.min(2.25,span*.62)
      for(let k=0;k<n;k++){
        const base=k?ground+(k-1)*step:0,h=k?step:ground
        const y=base+h*(end&&k?.66:.59)
        const tint=panes[(i+3*j+k*4)%panes.length]
        const sy=end?h*.52:h*.45
        face(x,y,.073,u,sy,tint,(k+3*j+i)%5===0?'lit':'darkGlass')
        if(!detail)continue
        if(end){
          const sill=y-sy*.5
          shelf(x,sill,u,.065,.145,0xd2b9ae)
          for(const d of [-1,1]){
            returnWall(x+d*u*.5,sill,sill+sy,.064,.145,brick)
            face(x+d*u*.28,y,.09,.053,sy,iron,'metal')
          }
        }else{
          face(x,y,.098,.064,sy,zinc,'metal')
          face(x,y-sy/2,.115,u+.11,.082,cream)
        }
      }
    }
  })
}

/** Paired ivory gallery bays, coral returns and the open frame above
 * the eaves in the 2020 East Garden completion photo. The construction
 * serial number is independent of the present dormitory address. */
function eastTower(m:Model,b:Building,detail:boolean){
  const r=b.plan[0],H=b.height,plinth=eastSixGate.plinth
  const step=(H-.64-plinth)/(b.floors-2)
  const coral=0xeca38f,tile=detail?'residenceTile':'mosaic'
  m.prism(b.plan,0,plinth,dark,'stone')
  m.prism(b.plan,plinth,H-plinth-.12,coral,tile)
  m.prism(b.plan,H-.12,.12,0xb2a7a0,'roof')
  renderEastRoof(m,b,detail)
  r.forEach((a,i)=>{
    const f=elevation(m,a,r[(i+1)%r.length]),{w,face,box}=f
    const front=i===7,wing=i===4,side=i===6
    if(front){
      sixEntry(m,f,detail,b.name)
      if(detail)sixStakes(m)
      const {x,width,pier,top,head,glass}=eastSixGate
      foyer(m,f,x,width-2*pier,top-head,glass,newEast)
    }
    if(detail){
      box(w*.5,plinth,.19,w+.06,.158,.67,dark,'metal')
      face(w*.5,plinth-.22,.02,w,.22,0x3f4748,'stone')
    }
    if(front||wing){
      towerFace(m,b,f,i,detail,front)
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
