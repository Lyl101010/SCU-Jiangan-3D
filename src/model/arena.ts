import {sportsMast,sportsMasts} from './sportsLamp'
import {arenaCycles} from './arenaCycles'
import type { Building,Point } from '../core/types'
import type { Model,Surface } from './api'
import { arenaApron,arenaPos as pos,arenaYaw as yaw,canopySupports,doorInset,
  drum,ellipse,gymCount as count,gymRow,openBay,servicePlan,serviceRing,
  stadium,tangent } from './arenaPlan'

const {p,q,local}=stadium
const {floor,lintel,ledge,head,slot,roof,rim,cap}=gymRow
const silver=0xa6bac9,panel=0x829db1,white=0xe1e4e1,shade=0x657f99,oxblood=0xa42f3b
const joint=0x455f76,jamb=0x253845,alloy=0x879daa
const seam=0x5f7489

function roundHall(m:Model,detail:boolean){
  const div=detail?6:3
  const ring=(d:number)=>Array.from({length:count*div},(_,i)=>q(...ellipse(i/div,d)))
  const strip=(i:number,j:number,low:number,high:number,d:number,color:number,s:Surface='metal')=>
    m.quad(pos(i,low,d),pos(j,low,d),pos(j,high,d),pos(i,high,d),color,s)
  const line=(i:number,y:number,end:number,d:number,w:number,c:number)=>
    m.beam(pos(i,y,d),pos(i,end,d),w,w,c)

  // The arcade recesses separately at the entrance and on the balcony.
  m.prism([drum(-.83,doorInset,div)],floor,lintel-floor,0x48677b,'darkGlass')
  m.prism([drum(-.71,doorInset+.119,div)],floor,.168,jamb,'stone')
  m.prism([ring(.04)],lintel,ledge-lintel,silver,'metal')
  m.prism([drum(0,-3.25,div)],ledge,head-ledge,panel,'metal')
  m.prism([ring(0)],head,roof-head-.34,0x9eb6cb,'metal')
  m.prism([ring(.074)],roof-.34,.34,joint,'metal')
  m.prism([ring(-.07)],roof,.12,0xb7504d,'roof')
  m.prism([ring(.28),ring(-1.17)],rim,cap-rim-.088,panel,'metal')
  m.prism([ring(.33),ring(-1.24)],cap-.088,.088,oxblood,'metal')

  for(let n=0;n<count;n++){
    if(n>=9&&n<16)continue
    const turn=tangent(n)
    m.box(pos(n,(floor+rim)/2,-.21),[.64,rim-floor,1.06],silver,turn,'metal')
    m.beam(pos(n,rim-.183,.1),pos(n,rim-.183,-2.78),.49,.366,silver)
    m.box(pos(n,(roof+rim)/2,-2.63),[.44,rim-roof,.53],silver,turn,'metal')
    m.box(pos(n,floor+.137,-.21),[.76,.274,1.22],joint,turn,'metal')
    if(detail){
      m.box(pos(n,(rim+lintel)/2,.326),[.412,rim-lintel,.067],0xb7cbd8,turn,'metal')
      for(const y of [1.47,2.39,lintel,4.324,ledge,6.37,7.41,head,9.52,10.63,11.12,12.08,13.28,14.57,roof,16.59,17.84])
        m.box(pos(n,y,.353),[.637,.035,.094],seam,turn,'metal')
      if(n===1||n===count-1){
        m.box(pos(n,4.04,.402),[.39,.588,.126],0xbec5c4,turn,'metal')
        m.box(pos(n,4.04,.482),[.22,.354,.064],0xffebc8,turn,'opal')
      }
    }

    for(let j=0;j<div;j++){
      const a=n+j/div,c=n+(j+1)/div,mid=(a+c)/2
      const opened=openBay(mid),central=Math.min(mid,count-mid)
      const low=opened?doorInset:-.83
      // A projecting frame aligns the operable high-level panes with
      // the solid panel grid above and below them.
      const highWindow=opened?central<.31:((mid%1)>.091&&(mid%1)<.92)
      if(highWindow){
        strip(a,c,slot-.51,slot+.51,.048,0x3e739e,'darkGlass')
        if(detail){
          line(a,slot-.52,slot+.52,.075,.039,joint)
          const open=opened?central<.105:(n%3===1?j===3:j===1||j===4)
          if(open){
            const v=[pos(a,slot-.452,.404),pos(c,slot-.452,.404),
              pos(c,slot+.49,.093),pos(a,slot+.49,.093)]
            m.quad(v[0],v[1],v[2],v[3],0x2d5168,'glass')
            for(let k=0;k<4;k++)m.beam(v[k],v[(k+1)%4],.065,.054,jamb)
            m.beam(pos(mid,slot-.528,.08),pos(mid,slot-.431,.392),.025,.035,alloy)
          }
        }
      }
      if(opened){
        strip(a,c,ledge+.032,head-.029,-3.184,0x6389a3,'lit')
        strip(a,c,floor+.18,lintel-.041,doorInset+.052,0x51727d,'lit')
        for(let k=1;k<=(detail?5:2);k++){
          const y=ledge+(detail?.192:.48)*k
          m.beam(pos(a,y,-.14),pos(c,y,-.14),.055,k===5?.074:.035,0x8298a6)
        }
        line(a,ledge-.04,ledge+1.,-.14,.061,alloy)
        if(detail){
          line(mid,ledge,ledge+.97,-.14,.035,joint)
          line(a,ledge+.05,head,-3.124,.069,alloy)
          strip(a,c,6.92,6.99,-3.119,alloy)
          m.beam(pos(a,head-.095,-.035),pos(a,head-.095,-3.15),.171,.223,shade)
          m.beam(pos(mid,head-.05,-1.5),pos(mid,head-.113,-1.5),.255,.237,0xffe4c4,'lit')
        }
      }
      if(!detail)continue

      const mainLeaf=opened&&j!==0&&j!==div-1
      const lip=low+.094
      strip(a,c,2.451,2.512,lip,alloy)
      line(a,.237,lintel,lip,.067,alloy)
      if(mainLeaf){
        // Pairs of entrance doors, horizontal safety strips and pulls.
        line(mid,.23,2.469,lip,.064,alloy)
        strip(a,c,1.082,1.115,lip+.01,0xa43832)
        for(const u of [mid-.013,mid+.013]){
          line(u,.895,1.652,lip+.136,.042,0xc1c9be)
          for(const y of [.946,1.581])m.beam(pos(u,y,lip+.018),pos(u,y,lip+.136),.035,.035,alloy)
        }
        strip(a,c,.231,.292,lip,central>.149?alloy:joint)
        m.beam(pos(a,lintel-.106,-1.09),pos(c,lintel-.106,-1.09),.17,.124,0xd5dedb)
      }else{
        strip(a,c,1.013,1.059,lip,alloy)
        if(opened)strip(a,c,1.08,1.809,lip+.007,0x618897,'glass')
      }
      if(opened&&(j===0||j===div-1)){
        const t=tangent(mid),face=lip+.04
        m.box(pos(mid,1.434,face),[.47,.716,.036],white,t,'metal')
        m.box(pos(mid,1.415,face+.022),[.413,.434,.023],0x428db4,t,'metal')
        m.box(pos(mid,1.724,face+.023),[.417,.041,.022],0x276995,t,'metal')
        for(const y of [1.497,1.428,1.369])m.box(pos(mid,y,face+.042),[.312,.018,.021],0xe0ebe9,t,'metal')
      }
      // Stagger the joints across the spandrel panels and the roof beam.
      for(const y of [4.324,6.37,7.41,head,9.52,10.59,slot-.51,slot+.51,13.27,14.49,rim+.4,cap-.37]){
        if(opened&&y>ledge&&y<head)continue
        const d=y<ledge?.067:y>rim?.297:.026
        strip(a,c,y,y+(y===head?.104:.032),d,joint)
      }
      if(j%2===0){
        line(a,lintel+.026,ledge,.065,.027,seam)
        line(a,opened?head:ledge,roof-.343,.021,.029,seam)
        line(a,rim,cap-.089,.293,.029,joint)
      }
    }
  }
}

export function arena(m:Model,b:Building,detail:boolean){
  const box=(x:number,y:number,z:number,w:number,h:number,d:number,c:number,s:Surface='metal')=>
    m.box(p(x,y,z),[w,h,d],c,yaw,s)
  m.prism([arenaApron(b)],0,floor,0xffffff,'paving')
  roundHall(m,detail)
  arenaCycles(m,detail)
  sportsMast(m,sportsMasts.arena,detail)

  // Pick the three canopy tips independently of OSM winding and start index.
  const outline = b.plan[0].map(local)
  const north = outline.reduce((a,b) => a[0]<b[0] ? a : b)
  const south = outline.reduce((a,b) => a[0]>b[0] ? a : b)
  const east = outline.reduce((a,b) => a[1]<b[1] ? a : b)
  const wing = [north,south,east]
  m.prism([wing.map(pt=>q(...pt))],rim,cap-rim-.128,silver,'metal')
  m.prism([wing.map(pt=>q(...pt))],cap-.128,.128,oxblood,'roof')
  for (let i=0; i<3; i++) {
    const [a,c] = wing[i], [u,v] = wing[(i+1)%3]
    m.beam(p(a,rim+.43,c),p(u,rim+.43,v),.12,.084,joint)
    if (detail) {
      const steps = Math.round(Math.hypot(u-a,v-c)/1.642)
      for (let j=1; j<steps; j++) {
        const x=a+(u-a)*j/steps, z=c+(v-c)*j/steps
        m.beam(p(x,rim,z),p(x,cap-.112,z),.061,.052,joint)
      }
    }
  }

  // A shallow service wing under the roof leaves both pointed ends open.
  const service=serviceRing,plan=servicePlan
  m.prism([plan], .08,3.61,0x4b6677,'darkGlass')
  m.prism([plan], 3.69,6.9,0xa9bbc7,'metal')
  m.prism([plan], 10.59,2.33,0x607f91,'glass')
  m.prism([plan], 12.92,rim-12.92,silver,'metal')
  for (const [i,j] of [[0,1],[2,3],[3,4],[4,0]]) {
    const [x,z]=service[i], [u,v]=service[j]
    const bays=Math.ceil(Math.hypot(u-x,v-z)/(detail ? 5.9 : 10.5))
    for (let k=0; k<bays; k++) {
      const a=x+(u-x)*k/bays, c=z+(v-z)*k/bays
      box(a,(rim+floor)/2,c,.57,rim-floor,.57,white)
    }
    if (detail) for (const y of [1,3.68,5.56,8.12,10.57,11.83,12.98,15.5]) {
      m.beam(p(x,y,z),p(u,y,v),.14,.088,shade)
    }
  }
  for (const [x,z,w,d] of canopySupports) {
    box(x,1.23,z,w+.09,2.35,d+.09,joint,'stone')
    box(x,(2.405+rim)/2,z,w,rim-2.405,d,panel)
    if (detail) for (let k=0; k<10; k++) box(x,2.49+1.53*k,z,w+.045,.045,d+.045,shade)
  }

  // Six returning flights, on alternating runs, with a continuous landing
  // across both runs. The stair is visible in silhouette through the canopy.
  const rise=(roof+.117-floor)/6
  box(-44.84,(roof+floor)/2,17.09,.46,roof-floor,.56,white)
  for(let i=0;i<6;i++){
    const y0=floor+rise*i,y1=y0+rise,v=i%2?18.24:20.94
    const a=i%2?-43.38:-35.05,c=i%2?-35.05:-43.38
    const side=Math.sign(c-a),edge=v+1.28
    m.beam(p(a,y0-.097,v),p(c,y1-.097,v),2.6,.314,white)
    box(c+side*.887,y1-.156,19.59,1.789,.312,5.35,white)
    for(const dy of (detail?[.311,.628,.95]:[.95])){
      m.beam(p(a,y0+dy,edge),p(c,y1+dy,edge),.05,.05,joint)
      m.beam(p(c,y1+dy,22.2),p(c+1.74*side,y1+dy,22.2),.046,.046,joint)
      m.beam(p(c+1.74*side,y1+dy,16.97),p(c+1.74*side,y1+dy,22.2),.046,.046,joint)
    }
    if(detail){
      for(let k=0;k<21;k++){
        const t=(k+.5)/21
        box(a+(c-a)*t,y0+rise*t+.01,v,.408,.136,2.57,white,'stone')
      }
      for(let k=0;k<=8;k++){
        box(a+(c-a)*k/8,y0+rise*k/8+.485,edge,.044,.97,.046,joint)
      }
      for(let k=0;k<5;k++)box(c+1.74*side,y1+.48,22.2-1.24*k,.056,.969,.056,joint)
    }
  }
  // Standing seams stop at the respective edges of the two roofs.
  if (detail) {
    const line = (x:number, a:Point, c:Point) =>
      a[1]+(c[1]-a[1])*(x-a[0])/(c[0]-a[0])
    for (let x=Math.ceil(north[0])+1; x<south[0]-1; x+=1.6) {
      const z0=line(x,east,x>east[0] ? south : north), z1=line(x,north,south)
      if (z1-z0>1.1) m.beam(p(x,cap+.013,z0+.19),p(x,cap+.013,z1-.19),.056,.055,0x983c3f)
      if (Math.abs(x)>37.3) continue
      const z2=48.83*Math.sqrt(1-(x/37.61)**2)
      if (z2>z1+.65) m.beam(p(x,roof+.125,z1+.1),p(x,roof+.125,z2-.24),.058,.056,0x9e4040)
    }
  }
  // Short raised roof lights visible on the university's oblique map.
  for (let i=0; i<4; i++) for (let j=0; j<4; j++) {
    const x=-23+13*i, z=7-12*j
    if (x+1.1*z > -7 || (x/34)**2+(z/42)**2 > .96) continue
    box(x,cap+.208,z,7.6,.43,2.42,jamb)
    box(x,cap+.45,z,7.51,.1,2.32,0x678598,'glass')
    if (detail) for (const dx of [-1.9,0,1.9]) box(x+dx,cap+.503,z,.078,.075,2.4,silver)
  }
}
