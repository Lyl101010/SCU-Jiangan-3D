import type {Ring} from '../core/types'
import {frame,type Model,type Surface} from './api'

// SCU Security Office 1971, image 9. Horizontal positions are measured
// from vertex 3 towards vertex 0 of w914373394. Keep the paired narrow
// openings in the lower row and the uninterrupted blue stair window.
type Span=[number,number]
const high:Span[]=[
  [11.83,14.61],[19.37,20.62],[21.29,23.31],[23.99,26.17],[26.85,28.96],[29.64,31.77],
  [32.48,35.10],[35.79,37.96],[38.68,41.02],[41.74,43.94],[44.65,46.85],[47.52,52.24]
]
const low:Span[]=[
  [19.37,20.62],[21.29,23.31],[23.99,24.98],[25.70,26.17],[26.85,28.96],
  [29.64,30.07],[30.80,31.77],[32.48,33.20],[33.92,35.10],[35.79,37.96],
  [38.68,39.15],[39.83,41.02],[41.74,43.94],[44.65,46.85],[47.52,49.58],[50.29,51.27]
]
const left=11.53,end=52.24,bottom=8.19
const brown=0xcab5ae,rust=0xe27d68,shade=0x996054
const cream=0xfff6e7,stone=0xc5b7a9,metal=0xb6ada1,rail=0x536069

/** This side used to have flush service windows. Cut the backing prisms
 * inside the existing plan. The original uncut top still carries the roof. */
export function eastDiningFront(m:Model,r:Ring,H:number,detail:boolean){
  const yaw=Math.atan2(r[3][1]-r[0][1],r[0][0]-r[3][0])
  const {p,q}=frame(r[3],yaw)
  const recess=(ring:Ring,a:number,b:number,d:number):Ring=>
    [...ring,q(a,0),q(a,-d),q(b,-d),q(b,0)]
  const tile:Surface=detail?'residenceTile':'plaster'
  const wall=(l:number,r:number,a:number,b:number,z:number,c:number,key:Surface=tile)=>{
    if(r<=l)return
    m.quad(p(l,a,z),p(r,a,z),p(r,b,z),p(l,b,z),c,key)
  }
  const slab=(l:number,r:number,y:number,z:number,d:number,c:number)=>
    m.quad(p(l,y,z),p(r,y,z),p(r,y,d),p(l,y,d),c,'plaster')
  const jamb=(x:number,a:number,b:number,z:number,d:number,c:number)=>
    m.quad(p(x,a,z),p(x,a,d),p(x,b,d),p(x,b,z),c,tile)
  const box=(a:number,b:number,y:number,z:number,h:number,d:number,c:number,key:Surface='metal')=>
    m.box(p((a+b)/2,y,z),[b-a,h,d],c,yaw,key)

  function pane(l:number,r:number,a:number,b:number,z:number,n:number,rows:number,tint:number,light=false){
    wall(l,r,a,b,z,tint,'glass')
    if(!detail)return
    const frame=light?0xc9c6bd:metal
    for(let j=0;j<=n;j++){
      const x=l+j*(r-l)/n
      wall(x-.026,x+.026,a,b,z+.022,frame,'metal')
    }
    for(let j=0;j<=rows;j++){
      const y=a+j*(b-a)/rows
      wall(l,r,y-.026,y+.026,z+.034,frame,'metal')
    }
  }
  function rails(l:number,r:number,a:number,z:number,pale=false){
    const tint=pale?0xc1c1b7:rail
    const n=detail?Math.max(1,Math.ceil((r-l)/1.32)):1
    if(detail)box(l,r,a+.957,z,.053,.067,tint)
    else wall(l,r,a+.876,a+.99,z,tint,'metal')
    const rods=detail?6:1
    for(let i=0;i<rods;i++){
      const y=a+.095+i*.768/rods
      wall(l,r,y,y+(detail?.039:.079),z-.012,tint,'metal')
    }
    for(let j=0;j<=n;j++){
      const x=l+.025+j*(r-l-.05)/n
      wall(x-.021,x+.021,a,a+.945,z+.008,tint,'metal')
    }
  }
  function vent(l:number,r:number,a:number,b:number,z:number,c:number){
    wall(l,r,a,b,z,0x504f4c,'metal')
    if(!detail)return
    const n=Math.ceil((b-a)/.079)
    for(let i=0;i<n;i++){
      const y=a+i*(b-a)/n
      wall(l,r,y,y+.042,z+.023,c,'metal')
    }
  }

  // Continue the tile finish to the rear corner without replacing the
  // service glazing in the part beyond the left edge of the photograph.
  for(const [lo,hi,tint] of [[0,bottom,cream],[bottom,H,brown]]){
    wall(0,left,lo,hi,.015,tint)
    for(const u of [0,left])jamb(u,lo,hi,0,.015,tint)
  }

  // Orange returns are real surfaces, giving a deep reveal at grazing
  // angles. The high gallery opens at the right end onto a red side wall.
  function row(runs:Span[],y:number,top:number){
    let last=runs===low?14.47:left
    for(const [l,r] of runs){
      wall(last,l,y,top,0,brown)
      last=r
      if(l===41.74)continue
      const corner=r===end,narrow=l===50.29
      const d=corner?-1.61:-1.14
      jamb(l,y,top,0,d,rust)
      jamb(r,y,top,d,0,corner?shade:rust)
      slab(l,r,y,0,d,stone)
      slab(l,r,top,d,0,shade)
      rails(l,r,y,-.085)
      const edge=corner?50.05:r
      if(narrow)wall(l,r,y,top,d,shade)
      else{
        const cap=top-(l===47.52&&y<10?.64:.19)
        wall(l,edge,cap,top,d,shade)
        pane(l,edge,y,cap,d,Math.max(1,Math.round((edge-l)/.744)),4,l<35?0x617e90:0x7397a8)
        if(detail&&cap<top-.5)vent(l,edge,cap+.018,top-.024,d+.022,metal)
      }
      if(corner){
        wall(edge,r,y,top,d,rust)
        if(detail)box(edge-.077,edge+.077,top-.066,d/2,.132,-d,cream,'plaster')
      }
    }
    wall(last,end,y,top,0,brown)
  }
  row(high,13.44,16.49)
  row(low,9.26,12.39)
  wall(left,end,16.49,H,0,brown)
  wall(left,41.74,12.39,13.44,0,brown)
  wall(43.94,end,12.39,13.44,0,brown)
  wall(14.47,end,bottom,9.26,0,brown)
  wall(left,14.47,bottom,9.73,0,cream)
  wall(left,14.47,12.04,12.39,0,cream)
  wall(left,14.47,9.73,12.04,-1.14,stone)
  slab(left,14.47,9.73,0,-1.14,cream)
  slab(left,14.47,12.04,-1.14,0,cream)
  jamb(14.47,9.73,12.04,-1.14,0,cream)
  rails(left,14.47,9.73,-.086,true)

  // A single two-storey light, with just one set of low rails.
  for(const x of [41.74,43.94])jamb(x,9.26,16.49,0,-.205,rust)
  slab(41.74,43.94,9.26,0,-.205,stone)
  slab(41.74,43.94,16.49,-.205,0,shade)
  pane(41.74,43.94,9.26,16.49,-.205,3,9,0x7ca6ba,true)
  rails(41.74,43.94,9.26,-.074)
  if(detail){
    for(let i=0;i<3;i++){
      const l=41.74+2.2*i/3
      vent(l+.035,l+2.2/3-.035,11.04,11.74,-.145,0xd6cec4)
    }
    // Keep the vents below the existing roof height.
    for(const [u,y,h] of [[21.91,17.16,.73],[25.72,17.42,.44],[29.71,17.62,.43]]){
      vent(u-.64,u+.64,y-h/2,y+h/2,.016,0xddd9d0)
    }
  }

  // The white frame projects in front of seven narrow window columns
  // visible in photo 3. The drill's banner obscures most of the bottom row.
  const rear=-2.16
  wall(left,end,0,bottom,rear,0xc4ad9a)
  slab(left,end,bottom,rear,0,stone)
  slab(left,end,.078,0,rear,stone)
  jamb(left,0,bottom,0,rear,cream)
  jamb(end,0,bottom,rear,0,cream)
  const pier=(l:number,r:number,a:number,b:number,z:number)=>{
    wall(l,r,a,b,z,cream)
    jamb(l,a,b,rear,z,stone)
    jamb(r,a,b,z,rear,stone)
    if(a>0)slab(l,r,a,rear,z,stone)
  }
  pier(19.55,20.38,0,8.92,.035)
  pier(32.18,33.01,0,8.92,.035)
  pier(20.38,32.18,7.97,8.92,.035)
  slab(19.55,33.01,8.92,.035,0,cream)
  for(let i=0;i<7;i++){
    const x=22.38+1.14*i
    pane(x-.35,x+.35,4.66,7.96,rear+.032,1,4,0x495c64)
    pane(x-.35,x+.35,.43,3.94,rear+.032,1,4,0x415860)
    if(detail&&i%3===1)vent(x-.34,x+.34,7.6,7.95,rear+.078,0x797973)
  }

  // White-framed hall on the left and the balcony across the lower wing.
  pier(left,14.47,0,8.19,-.045)
  pane(15.3,18.98,4.62,7.95,rear+.04,5,4,0x566b73,true)
  pane(15.3,18.98,.32,3.88,rear+.04,5,4,0x445e65,true)
  box(14.48,19.54,4.31,-1.34,.102,1.62,0x879da0,'glass')
  if(detail)for(let i=0;i<7;i++)box(14.56+i*.807,14.62+i*.807,4.204,-1.34,.112,1.62,metal)
  for(const [l,r] of [[33.01,35.29],[36,40.08],[40.84,44.99],[45.73,51.62]]){
    const n=r-l<3?2:r-l>5?4:3
    for(let i=0;i<n;i++){
      const x=l+(i+.5)*(r-l)/n
      pane(x-.355,x+.355,.46,3.68,rear+.032,1,4,0x57707b)
      pane(x-.355,x+.355,4.64,7.96,rear+.032,1,4,0x557581)
    }
    rails(l,r,4.75,-.49)
  }
  pier(33.01,51.64,3.77,4.75,-.424)
  slab(33.01,51.64,4.75,-.424,rear,stone)
  for(const [l,r] of [[35.29,36],[40.08,40.84],[44.99,45.73],[51.62,52.24]]){
    pier(l,r,0,bottom,-.315)
    if(detail)box(l,r,bottom-.088,-1.084,.176,2.13,cream,'plaster')
  }

  // The vertical strip next to the stair is in the existing cream podium.
  pane(52.59,53.58,.33,15.23,-.206,2,15,0x436779,true)
  for(const x of [52.59,53.58])jamb(x,.33,15.23,0,-.206,cream)
  for(const [a,b] of [[0,.33],[15.23,16.17]])wall(52.59,53.58,a,b,0,cream)
  for(const y of [.33,15.23])slab(52.59,53.58,y,0,-.206,cream)
  if(detail)vent(54.39,54.96,10.98,11.31,.015,0xd6d6cf)
  return {
    remaining:q(left,0),
    main:(ring:Ring)=>recess(ring,left,end,2.4),
    stair:(ring:Ring)=>recess(ring,52.59,53.58,.25)
  }
}
