import type {Model,Surface} from './api'
import {artTitle} from './artTitle'
import {east,green,join,knee,lip,spur,terrace} from './artLawnPlan'
import {north,south,clearance,paving} from './artPassagePlan'

// The western opening is the end of the stone entrance wall. Keep a
// continuous masonry face over the lintel and below the bilingual sign.
const cream=0xece3d5,stone=0xf7e2c9,soffit=6.79
const frame=0x646664,metal=0x9a9b8d
export function artPassage(m:Model,detail:boolean){
  const box=(a:number,b:number,u:number,v:number,y:number,h:number,c:number,s:Surface='metal')=>
    m.box([(a+b)*.5,(y+h)*.5,(u+v)*.5],[b-a,h-y,v-u],c,0,s)
  const wall=spur-.036
  const veneer=(a:number,b:number,t:number)=>{
    const low=t>.2?1.61:4.33,high=t>.2?1.46:2.19
    const h=terrace(b),v=terrace(a)
    m.quad([wall,t,a],[wall,t,b],[wall,h,b],[wall,v,a],t>.2?stone:0xf6d9b3,'artStone',
      [a*1.23,t*1.3,b*1.23,t*1.3,b*1.23,h*1.3,a*1.23,v*1.3],[low,low,high,high])
  }
  // Return the facing across the end of the white tiled overhang.
  box(spur,east,south,join,.08,soffit+.026,stone,'artStone')
  veneer(north-.03,south,clearance)
  veneer(south,knee,.078)
  veneer(knee,lip,.078)
  m.beam([spur,green+.072,north],[spur,green+.072,join],.19,.23,0xf8e6ce,'artStone')
  box(wall+.003,spur+.47,north,south,clearance,soffit+.013,0xc4bfb4,'plaster')

  // Light falls off inside the gallery. Keep the outer paving bright,
  // and carry the same grading into both interior elevations.
  const row=[spur-.04,spur+.46,spur+3.24,spur+7.18,spur+12.45,east-6,east-2.42,east-.17,east+.08]
  const shade=[.99,.82,.51,.4,.38,.47,.69,.88,.97]
  for(let j=1;j<row.length;j++){
    const a=row[j-1],b=row[j],u=shade[j-1],v=shade[j]
    m.quad([a,paving,south],[b,paving,south],[b,paving,north],[a,paving,north],
      0xddd3c7,'paving',[a,south,b,north],[u,v,v,u])
    const cap=soffit-.013
    m.quad([a,cap,north],[b,cap,north],[b,cap,south],[a,cap,south],
      cream,'plaster',[a,north,b,south],[u*1.43,v*1.43,v*1.43,u*1.43])
    for(const end of [1,-1]){
      const z=end===1?north+.018:south-.018
      const l=end===1?a:b,r=end===1?b:a
      const left=end===1?u:v,right=end===1?v:u
      m.quad([l,.096,z],[r,.096,z],[r,cap,z],[l,cap,z],stone,'artStone',
        [l*1.19,0,r*1.19,cap*1.29],[left,right,right*.72,left*.72])
    }
  }
  // A series of beams spans the covered path, with short links between
  // them. The first one is stone-faced. Spacing inside is estimated.
  const centres=Array.from({length:8},(_,i)=>spur+.24+i*(east-spur-.49)/7)
  for(let i=1;i<centres.length;i++){
    const t=centres[i],a=centres[i-1],end=i===7,c=end?0xe1d0b4:i===1||i===6?0xbda784:0x96866f
    box(t-.19,t+.19,north,south,clearance,soffit+.01,c,'plaster')
    for(let j=1;j<5;j++){
      const z=north+j*(south-north)/5
      box(a+.16,t-.16,z-.106,z+.106,clearance+.124,soffit+.006,c,'plaster')
    }
    for(const z of [north+3.18,south-3.18]){
      const x=(t+a)*.5
      if(detail)box(x-.19,x+.19,z-.18,z+.18,6.709,6.78,frame)
      box(x-.122,x+.122,z-.116,z+.116,6.697,6.72,0xffffdc,'lit')
    }
  }
  // North glazing is recessed behind the beam-end line, the first
  // panel is an opaque door post. Keep two distinct groups of lights.
  for(const [u,v,h,n] of [[2.15,10.38,4.82,6],[14.35,20.64,3.32,5]]){
    const a=spur+u,b=spur+v,z=north+.031
    m.quad([a,.136,z],[b,.136,z],[b,h,z],[a,h,z],0x405263,'darkGlass')
    for(let j=0;j<=n;j++){
      const x=a+(b-a)*j/n
      box(x-.052,x+.052,z-.013,z+.082,paving,h,frame)
    }
    for(const y of [.21,2.57,h-.038])
      box(a,b,z-.02,z+.068,y-.038,y+.038,frame)
    if(!detail)continue
    for(const s of [-1,1]){
      const x=(a+b)*.5+.114*s
      box(x-.02,x+.02,z+.13,z+.16,.86,1.47,metal)
      for(const y of [.92,1.41])box(x-.019,x+.019,z+.019,z+.16,y,y+.032,metal)
    }
  }
  // Three doors and a row of high vents on the stone return. The
  // College photograph gives their count, not accurate depths.
  for(const [offset,width] of [[1.48,1.06],[4.58,1.13],[7.45,.93]]){
    const x=spur+offset,a=x-width*.5,b=x+width*.5
    box(a-.067,b+.067,south-.046,south-.017,paving,2.495,0x353532)
    box(a,b,south-.056,south-.044,paving,2.415,0x4c4c47,'wood')
    box(a,b,south-.088,south-.045,2.43,2.489,frame)
    if(!detail)continue
    box(b-.132,b-.097,south-.132,south-.054,1.06,1.29,metal)
    box(b-.25,b-.09,south-.145,south-.11,1.179,1.21,metal)
    box(x-.151,x+.151,south-.064,south-.032,2.637,2.769,0x6d7472)
  }
  for(let i=0;i<7;i++){
    const a=spur+.54+i*3.18,b=a+2.45
    box(a,b,south-.043,south-.016,5.41,6.028,0x2a2925)
    if(detail)for(const y of [5.51,5.64,5.77,5.9])
      box(a,b,south-.108,south-.04,y,y+.035,0x595651)
  }
  artTitle(m,detail)
}
