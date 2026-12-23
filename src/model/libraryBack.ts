import lines from '../../data/library-back.json'
import {lakeJoin} from './libraryCore'
import type {Polygon,Ring,Vec} from '../core/types'
import type {frame,Model,Surface} from './api'

// Opposite bank of Mingyuan Lake, with the return towards Shuiming.
// The camera across the lake sees decreasing u from left to right.
type Axes=ReturnType<typeof frame>&{yaw:number}
type Strip=number[][]
const {upper,lower,middle,right}=lines
const stone=0xd8b293,metal=0x455660,dark=0x2d414b,roof=0x776f68
const sill=1.53,deck=25.79,join=-61.38
const tip=[7.23,18.82,-81.67]
const jamb=[-37.44,27.55,-68.21]
const wrap:Ring=[[-37.27,-69.03],[-37.44,-68.21],[-38.39,-66.42],[-37.11,-65.42],[-36.53,-67.56]]
export function lakeLibraryBarriers({q}:Axes):Polygon[]{
  return [[wrap.map(([u,v])=>q(u,v))]]
}
// Open top-hung sashes read from SCU 40394. Three exposed rows,
// indexed from the left of the high bay as seen across the lake.
export const lakeRows={
  upper:[21.95,4.28],lower:[17.48,4.37],right:[22.4,4.32]
} as const
const panels={upper:1,lower:2,middle:3,right:4,fold:5,return:6}
export const lakeOpen=[[2,6,8,10,14],[4,8,10,14],[6,10]]

export function lakeElevation(m:Model,{p,q}:Axes,detail:boolean,footprint:Ring){
  const post=(a:number[],y=a[1])=>p(a[0],y,a[2])
  const cover=(r:Ring,y:number,h:number,c:number,s:Surface='stone')=>
    m.prism([r.map(([u,v])=>q(u,v))],y,h,c,s)
  const beam=(a:Vec,b:Vec,w=.07,h=w,c=metal)=>m.beam(a,b,w,h,c,'metal')
  const link=(a:number[],b:number[],base:number,c:number,s:Surface)=>
    m.quad(post(a,base),post(b,base),post(b),post(a),c,s)

  // The mapped footprint constrains the foot of the facade. The shelf
  // visible in the east photo belongs to the lower wing, not the roof.
  const foot=footprint.filter(([,v])=>v< -56.5).sort(([x],[u])=>u-x)
  cover([...foot,[-36.7,-56.85]],0,sill,0xab9886)
  for(let i=1;i<foot.length;i++){
    const [x,z]=foot[i-1],[u,v]=foot[i]
    beam(p(x,sill,z),p(u,sill,v),.14,.14,0xcab49a)
    if(!detail)continue
    beam(p(x,.26,z),p(u,.26,v),.079,.175,0x695f55)
    beam(p(x,1.33,z),p(u,1.33,v),.047,.045,0x776851)
    const n=Math.round(Math.hypot(x-u,z-v)/1.29)
    for(let j=1;j<n;j++){
      const X=x+(u-x)*j/n,Z=z+(v-z)*j/n
      beam(p(X,.35,Z),p(X,1.32,Z),.032,.032,0x8f7863)
    }
  }
  // Close the roof of each bay behind its actual head. The back edge
  // matches the cut in the flat roof, including the two short returns.
  const inside=([x]:number[])=>p(...lakeJoin(x< -30.6?-30.6+(x+30.6)*5.2/6.84:x))
  function ceiling(row:Strip){
    for(let i=1;i<row.length;i++){
      const a=row[i-1],b=row[i]
      m.quad(post(b),post(a),inside(a),inside(b),roof,'roof')
    }
  }
  const eastEnd=[24.81,26.06,-63.71]
  const tall=upper.at(-1)!,waist=middle[0],end=middle.at(-1)!,high=right[0],last=right.at(-1)!
  // The narrow return drops to the upper course of the middle wall.
  // Reuse its exact station so it cannot open a slit at grazing angles.
  const fold=[waist[0],26.075,waist[2]]
  const bend=[-21.168,25.25,-78.35]
  // Fold the coping inward over a short curb. A full-width ramp here
  // would appear as a triangular wall above the middle glazing.
  const narrow=Array.from({length:4},(_,j)=>tall.map((x,k)=>x+(fold[k]-x)*j/3))
  for(let i=1;i<3;i++)narrow[i][2]-=.153
  const crest=[eastEnd,...upper,...narrow.slice(1)]
  const curb=crest.map(([x,,z])=>[x,waist[1],z+.58])
  const toRoof=crest.map(([x,h,z])=>[x,h,z+.58])
  ceiling(curb)
  for(let i=1;i<crest.length;i++){
    m.quad(post(crest[i]),post(crest[i-1]),post(toRoof[i-1]),post(toRoof[i]),metal,'metal')
    link(toRoof[i],toRoof[i-1],waist[1],0x928377,'stone')
  }
  link(fold,toRoof.at(-1)!,waist[1],metal,'metal')
  link(toRoof[0],eastEnd,waist[1],stone,'stone')
  const footHigh=[high[0],25.27,high[2]]
  ceiling([...middle,bend,footHigh])
  ceiling([...right,jamb])
  const lip=curb.at(-1)!
  m.quad(post(waist),post(lip),p(lip[0],(deck+waist[1])*.5,(join+lip[2])*.5),
    inside(lip),roof,'roof')
  link(eastEnd,upper[0],sill,stone,'stone')
  link(end,bend,sill,0x567482,'darkGlass')
  link(bend,footHigh,sill,0x58788a,'darkGlass')
  link(last,jamb,sill,0x475664,'metal')
  link(jamb,[...lakeJoin(-35.8)],sill,stone,'stone')
  // Side of the high wall visible above the central curve.
  const step=[-17.69,27.24,-73.12]
  link(step,high,25.21,0x8197a0,'glass')
  m.quad(post(high),post(step),inside(step),inside(high),roof,'roof')
  m.quad(post(step,25.21),post(step),inside(step),p(step[0],25.21,join),0xa5978a,'metal')
  if(detail){
    for(let i=0;i<6;i++){
      const at=(a:number[],b:number[])=>a.map((x,k)=>x+(b[k]-x)*i/6)
      const here=at(eastEnd,upper[0])
      beam(post(here,19.86),post(here),.028,.03,0x8b6d58)
    }
    for(let j=0;j<7;j++){
      const y=20.14+j*.855
      beam(post(eastEnd,y),post(upper[0],y),.031,.03,0x8b6d58)
    }
    beam(post(step),post(high),.12,.12)
    for(const y of [25.85,26.55,27.09])beam(post(step,y),post(high,y),.066,.076)
  }

  function glass(row:Strip,kind:keyof typeof panels){
    const west=kind==='right',low=kind==='lower'||kind==='return'
    const hue=west?0xb2c6cc:kind==='middle'?0x94aeb8:low?0x8caaba:0x9ab4be
    const [head,pitch]=lakeRows[west?'right':low?'lower':'upper']
    const trim=west?0x71828a:metal
    const code=-panels[kind]
    const base=kind==='return'?3.66:sill
    for(let i=0;i<row.length-1;i++){
      const a=row[i],b=row[i+1]
      const x=b[0]-a[0],z=b[2]-a[2],w=Math.hypot(x,z)
      // In these glass UVs x is continuous across curved bays and
      // negative v identifies the wall. Metal retains metric coordinates.
      const uv=(lo=0,hi=1):[number,number,number,number]=>[i+lo,code,i+hi,code]
      const at=(u:number,y:number,off=0)=>p(a[0]+u*x-z/w*off,y,a[2]+u*z+x/w*off)
      const strip=(y:number,h:number,d:number,color:number,matter:Surface='metal')=>{
        m.quad(at(0,y,d),at(1,y,d),at(1,y+h,d),at(0,y+h,d),color,matter,matter==='darkGlass'?uv():undefined)
      }
      const bar=(y:number,h:number,c=trim)=>strip(y-h/2,h,.034,c)
      const top=Math.min(a[1],b[1])
      m.quad(post(a,base),post(b,base),post(b),post(a),hue,'lit',uv())
      if(detail){
        beam(post(a),post(b),.115,.126,dark)
        if(i===0||i%5===0)beam(post(a,base),post(a),.068,.068,trim)
        else m.quad(at(0,base,.046),at(.064/w,base,.046),at(.064/w,a[1],.046),at(0,a[1],.046),trim,'metal')
      }
      // Thin reveals around each floor plate. Keep a continuous dark
      // band in the far mesh so the six floors remain legible.
      if(detail&&(kind==='upper'||kind==='fold'))bar(25.22,.112,metal)
      for(let k=0;k<6;k++){
        const y=head+pitch*(1-k)
        if(y-1.56<base||y>top-.055||(!west&&k===0))continue
        if(k>0&&y+.42<top)strip(y,.398,.018,west?0x80939e:0x6c7f88,'darkGlass')
        if(!detail)continue
        bar(y,.078,dark)
        if(k>0&&y+.42<top)bar(y+.402,.073)
        if(y+1.723<top)bar(y+1.715,.095)
        bar(y-1.562,.087)
        const open=west?lakeOpen[k-1]?.includes(i):
          kind==='fold'?i===1&&k===1:
          low?(k===1&&[6,7,12,13].includes(i)||k===2&&[2,9,11].includes(i)):
          kind==='middle'?((k===1||k===3)&&[2,4].includes(i)||k===2&&i===9):
          k===1&&(i===4||i===8)
        if(!open)continue
        // Turn the lower edge out around the top hinge. Recessed jambs
        // stay visible through the triangular gap at the two sides.
        const d=west?.309:kind==='fold'?.42:.256+.047*((i+2*k)%4)
        const lo=y-Math.sqrt(1.56**2-(d-.058)**2)
        const A=at(.034,lo,d),B=at(.966,lo,d),C=at(.966,y,.058),D=at(.034,y,.058)
        m.quad(A,B,C,D,0x7e9ead,'glass',uv(.034,.966))
        beam(A,B,.077,.075,dark)
        beam(A,D,.05,.064,dark)
        beam(B,C,.05,.064,dark)
        if(d>.32){
          beam(at(.046,lo+.05,.05),at(.046,lo+.47,d*.68),.03,.038)
          beam(at(.954,lo+.05,.05),at(.954,lo+.47,d*.68),.03,.038)
        }
      }
    }
    if(detail)beam(post(row.at(-1)!,base),post(row.at(-1)!),.09,.09,dark)
  }
  // Three narrow lights face back towards the central bay.
  glass(upper,'upper')
  glass(narrow,'fold')
  glass(middle,'middle')
  glass(right,'right')

  // Small wing in front of the high east shoulder. Only the last
  // few metres of its side are visible from the opposite bank.
  const tail=lower.at(-1)!
  const stop=[tail[0],tip[1],tail[2]]
  const heel=[lower[0][0],lower[0][1],-63.55]
  link(heel,lower[0],sill,stone,'stone')
  glass(lower,'lower')
  const flank=[stop,tip,[7.42,18.96,-79.12],[7.66,19.06,-77.18],[7.94,19.17,-75.21],[8.36,19.27,-72.49]]
  glass(flank,'return')
  // Below the short projecting window stay inside the mapped toe.
  // The soffit is well above the eye height of the adjacent walk.
  const toe=[tip[0],3.66,-80.97]
  const footGlass=flank.map(([u,,v],i)=>i===1?toe:[u,3.66,v])
  for(let i=1;i<footGlass.length;i++)
    link(footGlass[i-1],footGlass[i],sill,0x5b7580,'darkGlass')
  m.quad(post(tip,3.66),post(stop,3.66),post(toe),post(flank[2],3.66),0x927962,'metal')
  // Fold the roof back into the main volume. The last facet has a
  // shallower head, with a solid step between the two levels.
  const inner=(a:number[])=>p(a[0],a[1]-.06,-63.66)
  for(let i=1;i<lower.length;i++){
    const a=lower[i-1],b=lower[i]
    m.quad(post(b),post(a),inner(a),inner(b),roof,'roof')
  }
  m.quad(post(stop),post(tail),inner(tail),inner(stop),0x988979,'metal')
  for(let i=1;i<flank.length-1;i++){
    const a=flank[i],b=flank[i+1],c=flank[0]
    const rear=(r:number[])=>p(c[0],c[1]-.06*(r[2]-c[2])/(-63.66-c[2]),r[2])
    m.quad(post(a),post(b),rear(b),i===1?post(c):rear(a),roof,'roof')
  }
  const endCap=flank.at(-1)!
  m.quad(post(endCap),inner(endCap),inner(stop),p(stop[0],18.88,endCap[2]),roof,'roof')
  link(endCap,[endCap[0],endCap[1]-.06,-63.66],sill,metal,'metal')
  // Stone stair return at the other end of the lake, beside the slit
  // of the west elevation. Keep the original field of view at the slit.
  cover(wrap,0,27.51,stone)
  const left=[-37.54,25.89,-68.21],rightEdge=[-38.412,25.89,-66.62]
  const rail=(a:number[],b:number[],y:number)=>beam(post(a,y),post(b,y),.099,.096)
  link(left,rightEdge,1.58,0x99b3c3,'glass')
  if(detail){
    cover(wrap,27.51,.09,0xbaa590,'roof')
    beam(post(left,1.58),post(left),.114,.12)
    beam(post(rightEdge,1.58),post(rightEdge),.114,.12)
    for(let k=0;k<=11;k++)rail(left,rightEdge,25.9-2.165*k)
    for(let k=0;k<5;k++){
      const y=22.17-4.33*k
      const a=[left[0]-.18,y,left[2]-.09],b=[rightEdge[0]-.18,y,rightEdge[2]-.09]
      m.quad(post(a,y-1.47),post(b,y-1.47),post(rightEdge,y),post(left,y),0x82a0b5,'glass')
      rail(a,b,y-1.47)
      beam(post(a,y-1.47),post(left,y),.055)
      beam(post(b,y-1.47),post(rightEdge,y),.055)
    }
  }
}
