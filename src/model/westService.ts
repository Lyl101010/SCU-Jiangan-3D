import type {Model,Surface,frame} from './api'

// Estimated from the corner of the tiled wall and the outer rain lip
// in the No. 8 gate photograph. u is to the right, v faces the street.
export const eighthDesk={x:4.72,w:4.28,front:-1.01,d:4.28}
const {x,w,front,d}=eighthDesk
const u=x-w/2,r=x+w/2,back=front-d
const left=u-.68,right=r+.3,lip=front+.31,end=back-.30
const near=front-.29,far=back+.35
export const ledges=[
  {l:u-.22,r:u+.164,back:far-.025,front:near+.017},
  {l:u+.297,r:r-.227,back:front,front:front+.12}
]

export function eighthDeskHit(a:number,v:number){
  return a>=left-.014&&a<=right&&v<=lip+.012&&v>=end
}

export function eighthService(m:Model,entry:ReturnType<typeof frame>&{yaw:number},detail:boolean){
  const {p,yaw}=entry
  const tile=0xf3efe6,steel=0xced0cc,edge=0xa5a6a2,rail=0x555a5a
  const box=(a:number,b:number,lo:number,hi:number,l:number,h:number,color:number,s:Surface='metal')=>
    m.box(p((a+b)/2,(lo+hi)/2,(l+h)/2),[b-a,hi-lo,h-l],color,yaw,detail?s:'mosaic')
  const apron=ledges[0].l
  const board=()=>{
    box(3.45,3.5,3.02,3.82,-4.78,-.91,0xf4efec)
    m.sign('学生社区',p(3.44,3.396,-2.13),2.04,.428,yaw-Math.PI/2,0xbc4643,'sans-serif',0,0,false,true)
  }
  if(!detail){
    box(u,r,0,2.70,back,front,tile)
    box(left,right,2.765,3.02,end,lip,steel)
    box(u-.013,u,1.16,2.42,far,near,0x49616a)
    box(apron,u+.164,1.083,1.169,far-.025,near+.017,0xdbd8cb)
    for(let i=1;i<4;i++){
      const z=far+(near-far)*i/4
      m.quad(p(u-.023,1.16,z-.022),p(u-.023,1.16,z+.022),p(u-.023,2.42,z+.022),p(u-.023,2.42,z-.022),steel,'mosaic')
    }
    board()
    return
  }
  // Recess the sliding service window between two ceramic cheeks.
  box(u,r,0,1.083,back,front,tile,'residenceTile')
  box(u,r,2.44,2.70,back,front,tile,'residenceTile')
  box(u,r,1.083,2.44,near,front,tile,'residenceTile')
  box(u,r,1.083,2.44,back,far,tile,'residenceTile')
  box(u+.17,r,1.083,2.44,far,near,0x52636b,'residenceTile')
  const flank=(a:number,b:number,lo:number,hi:number,offset:number,color:number,s:Surface='metal')=>{
    const v=u+offset
    m.quad(p(v,lo,a),p(v,lo,b),p(v,hi,b),p(v,hi,a),color,s)
  }
  const pitch=(near-far)/4
  for(let i=0;i<4;i++){
    const a=far+i*pitch,b=a+pitch
    flank(a,b,1.168,2.146,i%2?.088:.119,i%2?0x445663:0x65757a,'darkGlass')
    flank(a,b,2.15,2.414,.094,0x485765,'darkGlass')
  }
  for(let i=0;i<=4;i++){
    const z=far+i*pitch
    box(u+.024,u+.134,1.167,2.44,z-.021,z+.021,steel)
  }
  for(const y of [1.18,2.148,2.415])box(u+.008,u+.159,y-.023,y+.023,far,near,steel)
  // The small blue notice is visible but its wording cannot be confirmed.
  flank(near+.015,front-.034,1.964,2.186,-.008,0x484368)
  for(const sill of ledges)box(sill.l,sill.r,1.083,1.169,sill.back,sill.front,0xdbd8cb,'stone')
  for(const z of [far+.22,(far+near)*.5,near-.22]){
    box(u-.055,u,.76,1.082,z-.024,z+.024,rail)
    m.beam(p(u-.043,.813,z),p(apron+.023,1.073,z),.035,.038,rail)
  }

  // The road-facing pane is largely hidden by the brick pier.
  const a=u+.35,b=r-.28
  m.quad(p(a,1.174,front+.012),p(b,1.174,front+.012),p(b,2.428,front+.012),p(a,2.428,front+.012),
    0x485865,'darkGlass')
  for(let j=0;j<=4;j++){
    const t=a+(b-a)*j/4
    box(t-.022,t+.022,1.17,2.44,front+.012,front+.062,steel)
  }
  box(a,b,2.12,2.17,front+.012,front+.062,steel)

  // Folded two-level edge, narrow fascia, and ribs under the overhang.
  box(u-.04,r+.04,2.70,2.765,back-.03,front+.03,edge)
  box(left,right,2.765,2.965,end,lip,0xe2e2db)
  box(left,right,2.965,3.02,end,lip,steel)
  box(left-.014,left+.026,2.942,2.972,end,lip,0x847f76)
  box(left,right,2.942,2.972,lip,lip+.012,0x918d83)
  for(let i=0;i<5;i++){
    const z=back+i*d/4
    box(left+.105,u,2.712,2.765,z-.034,z+.034,edge)
  }
  box(left+.107,left+.22,2.703,2.765,end+.015,lip-.035,rail)
  box(u-.42,u-.326,2.718,2.756,far+.27,near-.28,0xffefd5,'lit')
  // Reproduce only the readable service designation, not the emblem.
  board()
  for(const z of [-4.47,-2.78,-1.17]){
    box(3.5,3.55,3.02,3.82,z-.025,z+.025,rail)
    m.beam(p(3.53,3.74,z),p(4.15,3.04,z),.035,.034,rail)
  }
}
