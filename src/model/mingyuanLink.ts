import type {Site} from './teaching'

/** Along Mingyuan's facade, in metres. See data/mingyuan-link.json.
 * The SCU views show ten centres and a raised glazed strip near the hall.
 * The concealed end bay, roof and opposite face are estimates. */
export const linkFrame={
  start:-21.08,end:.22,front:-6.50,back:-10.24,depth:.121,
  first:-18.45,pitch:1.76,base:4.20,sill:5.18,waist:6.54,head:8.08,top:8.57,
  raised:9.31
} as const
export const linkPost=(i:number)=>linkFrame.first+i*linkFrame.pitch

// Different local frame. Main axis of Yiming starts at (101.40,326.64).
// Leave the shade panels above and below the landing intact.
export const linkOpening={left:5.78,right:9.86,low:4.12,high:8.72} as const

export function skyway({box}:Site,detail:boolean){
  const {start:a,end:b,front,back,depth:d,base,sill,waist,head,top,raised}=linkFrame
  const steel=0x33434e,edge=0x596570,cap=0x839094
  // Leave the road clear. A steel sill and separate recessed blue-grey
  // panels support the window line, with a narrow strip above the roof.
  box(a,b,base,base+.24,back+.06,front-.06,steel,'metal')
  box(a,b,base+.24,sill,back+.14,front-.14,0x697989,'metal')
  box(a,b,sill-.012,head,back+d,front-d,0x5b929b,'glass')
  box(a,b,head,head+.113,back+.053,front-.053,cap,'roof')
  for(const [z,sign] of [[front,-1],[back,1]]){
    const face=(x:number,w:number,lo:number,hi:number,p:number,q:number,c:number)=>{
      const v=z+sign*p,u=z+sign*q
      box(x-w*.5,x+w*.5,lo,hi,Math.min(v,u),Math.max(v,u),c,'metal')
    }
    for(let i=0;i<=10;i++){
      const x=linkPost(i)
      face(x,.114,base+.046,top,.0,d+.038,steel)
      if(detail){
        face(x,.028,base+.069,head+.04,-.015,.003,edge)
        face(x,.112,head+.08,head+.19,.051,.303,steel)
      }
    }
    for(const y of [base+.12,sill,waist,head,top-.033]){
      const r=y===base+.12?.094:y===waist?.028:.044
      face((a+b)/2,b-a,y-r,y+r,.016,d+.008,steel)
    }
    if(!detail)continue
    for(let i=0;i<10;i++){
      const x=(linkPost(i)+linkPost(i+1))*.5
      face(x,1.697,base+.19,sill-.032,.093,.156,i%3===0?0x657883:0x768492)
      face(x,1.637,base+.27,base+.321,.076,.121,edge)
    }
    face((a+b)/2,b-a,sill+.052,sill+.074,.032,.173,cap)
  }
  // The raised bay occupies a single division. The return also has thin
  // verticals. Model the framing even where the side turns away from view.
  const left=linkPost(7),right=linkPost(8)
  box(left,right,head+.064,raised,back+.205,front-.16,0x60888f,'glass')
  box(left-.04,right+.04,raised-.025,raised+.063,back+.12,front-.06,edge,'roof')
  if(!detail)return
  for(let i=0;i<=10;i++){
    const x=linkPost(i)
    box(x-.058,x+.058,top-.063,top-.014,back+.052,front-.052,steel,'metal')
    box(x-.054,x+.054,base-.025,base+.032,back+.12,front-.12,edge,'metal')
  }
  for(let i=0;i<=3;i++){
    const x=left+(right-left)*i/3
    box(x-.033,x+.033,head,raised,front-.207,front-.063,steel,'metal')
    box(x-.033,x+.033,head,raised,back+.122,back+.247,steel,'metal')
  }
  for(const x of [left,right])for(let i=0;i<=6;i++){
    const z=back+.165+(front-back-.292)*i/6
    box(x-.047,x+.047,head+.11,raised,z-.037,z+.037,steel,'metal')
  }
}
