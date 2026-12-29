import roof from '../../data/qiming-roof.json'
import type {Vec} from '../core/types'
import type {Site} from './teaching'
import {backAt,end} from './qimingArcade'

// Keep the roof in the arcade's frame. Positive Z points towards the lake.
// Only the visible portions have been estimated. No equipment identities.
export const qimingRoofLevel=roof.slab
const deck=qimingRoofLevel
const trim=0xd2d1c6, flash=0xa9aba5, zinc=0x828984, dark=0x384049
type Row=typeof roof.rows[number]

/** The two visible blue pitches run uphill to the lake. The pale ribs and
 * cell boundaries share the inclined plane, even when seen edge-on. */
function rack(s:Site,r:Row,x:number,detail:boolean){
  const {quad,box,beam}=s
  const {depth,drop,top,z,pitch,count}=r
  const length=count*pitch,side=x+length
  const point=(u:number,t:number,recess=0):Vec=>[x+u,top-t*drop-recess,z-t*depth]
  const band=(a:number,b:number,t:number,v:number,hue:number)=>{
    quad(point(a,t),point(b,t),point(b,v),point(a,v),hue,'metal')
  }
  const rib=detail?.038:.052
  const colors=[0x49699a,0x43628c,0x4a6996,0x42608e]
  for(let i=0;i<count;i++){
    const a=i*pitch+rib,b=(i+1)*pitch-rib
    band(i?i*pitch-rib:0,a,0,1,trim)
    const n=detail?4:1
    for(let j=0;j<n;j++){
      const lo=j/n,hi=(j+1)/n
      const paint=(i*3+j)%4
      band(a,b,lo,lo+.013,j?0x899fad:flash)
      band(a,b,lo+.013,hi,j===0&&!detail?0x48668f:colors[paint])
    }
  }
  band(length-rib,length,0,1,trim)
  // Dark lake-facing edge, lights visible through the open frame below.
  for(const v of [0,1]){
    const a=point(0,v),b=point(length,v)
    const h=v?.105:.28
    quad(a,point(0,v,h),point(length,v,h),b,0x263343,'metal')
    if(detail)beam(point(.06,v,.124),point(length-.06,v,.124),.072,.088,v?zinc:dark)
  }
  for(const a of [0,length])
    quad(point(a,0),point(a,1),point(a,1,.12),point(a,0,.28),flash,'metal')

  const support=(i:number,back:boolean)=>{
    const k=back?.91:.068
    const [u,y,v]=point(Math.max(.094,Math.min(length-.094,i*pitch)),k,.042)
    if(detail){
      box(u-.055,u+.055,deck+.11,y+.042,v-.054,v+.054,0x696f70,'metal')
      box(u-.193,u+.193,deck-.012,deck+.154,v-.207,v+.207,0xa6a8a0)
    }else{
      quad([u-.065,deck,v],[u+.065,deck,v],[u+.065,y+.042,v],[u-.065,y+.042,v],zinc,'metal')
      quad([u-.209,deck,v+.18],[u+.209,deck,v+.18],
        [u+.209,deck+.067,v-.18],[u-.209,deck+.067,v-.18],flash,'metal')
    }
  }
  for(let i=0;i<=count;i++){
    support(i,false)
    if(detail||!(i%3)||i===count)support(i,true)
    if(detail&&(i===count||i%2===0)){
      const u=Math.max(.094,Math.min(length-.094,i*pitch))
      beam(point(u,.04,.12),point(u,.97,.12),.075,.108,zinc)
    }
  }
  if(detail)box(x+.04,side-.04,deck+.065,deck+.12,z-.182,z-.135,zinc,'metal')
}

// The two windows above the gold beam belong to different walls.
// Their sills and the pipe between them appear in 34850 and 35321.
function endWindow(s:Site,detail:boolean,x:number,upper:boolean,
  left:number,right:number,base:number,cap:number){
  const {box}=s
  const [l,r,y,t]=upper?[-7.72,-6.64,26.04,27.32]:[-12.69,-11.1,22.24,23.77]
  const z=(l+r)/2
  const hue=upper?0xc7c5be:0xd4d2c8
  for(const [a,b] of [[left,l],[r,right]])box(x-.28,x,base,cap,a,b,hue,'plaster')
  box(x-.28,x,base,y,l,r,hue,'plaster')
  box(x-.28,x,t,cap,l,r,hue,'plaster')
  box(x-.26,x-.152,y,t,l,r,0x33444c,'glass')
  box(x-.178,x-.043,t-.492,t-.421,l,r,0x899293,'metal')
  if(!detail)return
  for(const v of [l+.035,z,r-.035])
    box(x-.181,x-.084,y,t-.49,v-.031,v+.031,0x788683,'metal')
  box(x-.165,x+.049,y-.074,y+.013,l-.064,r+.064,trim,'metal')
}

export function classroomEndWall(s:Site,detail:boolean){
  const {box,beam}=s
  endWindow(s,detail,end,false,backAt(end),-.42,17.02,25.54)
  box(end-.034,end+.182,17.02,22.21,-13.91,-11.06,0xddd7c7,'plaster')
  box(end-.109,end+.216,22.161,22.28,-13.962,-11.021,trim,'metal')
  const z=-13.93
  box(end+.065,end+.212,22.14,25.36,z-.078,z+.078,0x927d69,'metal')
  if(detail)for(const y of [22.6,24.53,25.19])
    beam([end-.026,y,z],[end+.237,y,z],.21,.105,flash)
}

/** Three different returns. The first has a light rear cover, the
 * second exposes a strip of small vents, the last a plain weathered top. */
function room(s:Site,i:number,detail:boolean){
  const {box,quad}=s,[x,z,y,w,d]=roof.rooms[i]
  const right=x+w,back=z-d
  const face=right-.065
  box(x+.065,i===2?face-.28:face,deck-.04,y-.18,back+.065,z-.065,0xc7c5be,'plaster')
  if(i===2)endWindow(s,detail,face,true,back+.065,z-.065,deck-.04,y-.18)
  box(x,right,y-.18,y-.079,back,z,0x696964,'roof')
  for(const endX of [x,right-.133])
    box(endX,endX+.133,y-.164,y,back,z,trim,'metal')
  for(const endZ of [z-.128,back])
    box(x+.133,right-.133,y-.164,y,endZ,endZ+.128,flash,'metal')
  if(i===0){
    box(x+.064,right-.064,y-.08,y+.018,back,z-5.28,0xdfded3,'metal')
    box(x+.17,x+1.98,deck,y-.73,z-.069,z+.016,0x485353,'metal')
    if(detail){
      for(let j=1;j<4;j++){
        const v=back+j*(d-5.28)/4
        box(x,right,y+.01,y+.074,v-.047,v+.047,zinc,'metal')
      }
      for(const u of [x+.26,x+1.18,x+1.89])
        box(u-.035,u+.035,deck,y-.76,z,z+.094,flash,'metal')
    }
  }
  if(detail){
    const u=(x+right)*.5
    box(x+.03,right-.03,deck-.04,deck+.26,back+.03,z-.028,0x8d908e)
    if(i===1){
      for(let j=0;j<4;j++){
        const v=z-2.9-j*1.08
        box(u+.78,u+1.44,y-.097,y+.12,v-.31,v+.31,0xd5d6d0,'metal')
        box(u+.93,u+1.27,y+.12,y+.153,v-.187,v+.187,0x515655,'metal')
      }
      box(x-.96,x+.09,deck+.93,deck+1.46,z-3.15,z-1.9,0xa7adaa,'metal')
    }
    if(i!==2){
      const v=i===0?z-4.4:z-7.22
      quad([right-.055,deck+2.06,v],[right-.055,deck+2.06,v-.33],
        [right-.055,deck+2.45,v-.33],[right-.055,deck+2.45,v],dark,'metal')
    }
  }
}

/** A pale curved cap on an open, raised square. Make the silhouette with
 * rings rather than lit glass, so it does not turn into a lamp at night. */
function cap(s:Site,detail:boolean){
  const {box,m,p,beam,quad}=s
  const {x,z,center,radius}=roof.cap
  const table=28.37,shade=0x7b7972
  for(const dx of [-1,1])for(const dz of [-1,1]){
    const u=x+dx*1.02,v=z+dz*1.09+.27
    box(u-.129,u+.129,deck,table-.1,v-.129,v+.129,shade,'metal')
    if(detail)box(u-.33,u+.33,deck-.03,deck+.21,v-.33,v+.33,0x928e83)
  }
  box(x-1.32,x+1.32,table-.18,table,z-1.26,z+1.71,0xb8b3a4)
  if(detail){
    for(const dir of [-1,1]){
      const v=z+.27+dir*1.09
      beam([x-.98,deck+.22,v],[x+.98,table-.2,v],.056,.056,zinc)
      beam([x+.98,deck+.22,v-.068],[x-.98,table-.2,v-.068],.056,.056,zinc)
    }
    beam([x+1.11,table-.21,z+.58],[x+2.1,deck+.036,z+.58],.063,.063,zinc)
  }
  const sides=detail?20:12
  const layer=(start:number,finish:number,r:number,R:number,hue:number)=>{
    m.cylinder(p(x,(start+finish)/2,z),r,finish-start,hue,'metal',R,sides)
  }
  layer(table,center-.42,.837,.893,0xcacbc5)
  layer(center-.425,center-.306,.952,.953,0x82939e)
  layer(center-.307,center,.953,radius,0xe7eff5)
  const count=detail?6:4
  const ring=(i:number,j:number):Vec=>{
    const a=i*2*Math.PI/sides,b=j*1.535/count
    const r=radius*Math.cos(b)
    return [x+r*Math.cos(a),center+radius*Math.sin(b),z-r*Math.sin(a)]
  }
  for(let i=0;i<sides;i++)for(let j=0;j<count;j++)
    quad(ring(i,j),ring(i+1,j),ring(i+1,j+1),ring(i,j+1),0xf5f9ff,'metal')
  layer(center+radius-.001,center+radius,.035,.035,trim)
}

function masts(s:Site,detail:boolean){
  const {box,beam}=s
  for(const [x,z,top] of roof.masts){
    const height=top-deck
    box(x-.073,x+.073,deck,top,z-.071,z+.071,0x5d6566,'metal')
    box(x-.22,x+.22,deck,deck+.58,z-.23,z+.23,0x767879)
    const head=height>10?1.98:1.4
    box(x-.149,x+.134,top-head,top,z+.06,z+.208,0xd9dbd5,'metal')
    if(detail)for(let i=0;i<4;i++){
      const a=.524+i*Math.PI*.5
      const u=x+Math.cos(a)*2.06,v=z+Math.sin(a)*2.06
      box(u-.224,u+.224,deck-.012,deck+.122,v-.187,v+.187,0xb2b5ae)
      beam([u,deck+.116,v],[x,deck+height*.402,z],.033,.033,0x757e80)
      beam([u,deck+.08,v],[x,deck+.13,z],.063,.063,zinc)
    }
  }
}

// Some ducts, raised pale covers and the two small blue housings are
// visible from the panorama. Simplify the feet at campus scale.
function fittings(s:Site,detail:boolean){
  const {box,beam,quad}=s
  for(const [x,z] of roof.hoods){
    box(x-.49,x+.49,deck,deck+1.32,z-.73,z+.75,0xa29f97,'metal')
    box(x-.602,x+.602,deck+1.318,deck+1.44,z-.81,z+.82,0xdfdbce,'metal')
    const dir=x<105?-1:1
    beam([x,deck+.76,z],[x+dir*1.83,deck+.76,z],.76,.81,trim)
    if(detail)box(x+dir*1.84-.18,x+dir*1.84+.18,deck+.31,deck+1.19,z-.456,z+.456,dark,'metal')
  }
  for(const [x,z,dir] of [[36.08,-13.72,1],[129.69,-6.81,-1]]){
    const u=x+dir*.96
    box(x-.64,x+.64,deck,deck+1.23,z-.66,z+.7,0x4b90b3,'metal')
    box(u-1.31,u+1.31,detail?deck+.12:deck,deck+1.06,z-2.71,z-1.36,0xb6b5ab,'metal')
    box(u-1.36,u+1.36,deck+1.05,deck+1.18,z-2.76,z-1.31,0xdfdbd0,'metal')
    if(detail){
      box(x-.433,x+.433,deck+.21,deck+1.018,z+.69,z+.74,0x223748,'metal')
      for(let j=-2;j<=2;j++){
        const y=deck+.633+j*.131
        box(x-.42,x+.42,y-.021,y+.021,z+.739,z+.76,0x537284,'metal')
      }
      for(const sign of [-1,1]){
        const a=u+sign*.68
        box(a-.073,a+.073,deck,deck+.16,z-2.52,z-1.55,dark,'metal')
        for(const dx of [-.14,.14])
          beam([a+dx,deck+1.16,z-2.02],[a+dx,deck+1.76,z-2.12],.082,.082,trim)
      }
    }
    beam([x,deck+.75,z],[x,deck+.75,z-1.48],.77,.79,0xbebbae)
    beam([x,deck+.81,z-2.67],[x-1.72*dir,deck+.81,z-2.67],.92,.83,trim)
  }
  if(!detail)return
  for(const [x,z] of [[26.54,-15.57],[29.44,-12.39]]){
    beam([x,deck+.77,z],[31.2,deck+.77,z],.82,.87,0xc4bfb2)
    box(x-.13,x+.3,deck,deck+1.26,z-.48,z+.48,0x444a47,'metal')
  }
  for(let i=0;i<5;i++){
    const x=123.09+i*1.313,z=-6.26
    box(x-.2,x+.2,deck,deck+.55,z-.31,z+.31,0x8b908a)
    box(x-.126,x+.126,deck+.54,deck+1.8,z-.12,z+.12,flash,'metal')
    quad([x-.124,deck+1.55,z+.124],[x+.124,deck+1.55,z+.124],
      [x+.124,deck+1.7,z+.124],[x-.124,deck+1.7,z+.124],dark,'metal')
  }
}

export function qimingRoof(s:Site,detail:boolean){
  const {box,beam}=s
  box(end-.31,end+.05,deck-.28,26.14,-25.67,-.41,trim)
  for(const row of roof.rows){
    const span=row.pitch*row.count
    for(let i=0;i<row.groups;i++)rack(s,row,row.x+i*(span+row.gap),detail)
    if(detail)for(let i=1;i<row.groups;i++){
      const u=row.x+i*(span+row.gap)
      for(const t of [.08,.71]){
        const h=row.top-t*row.drop-.12
        box(u-row.gap-.14,u+.14,h-.025,h+.03,row.z-row.depth*t-.05,row.z-row.depth*t+.05,flash,'metal')
      }
    }
  }
  for(let i=0;i<roof.rooms.length;i++)room(s,i,detail)
  cap(s,detail)
  masts(s,detail)
  fittings(s,detail)
  // The long pale seam and the crosswise joint remain visible from
  // across the lake at aerial viewing distances.
  for(let i=1;i<roof.trace.length;i++){
    const [x,z]=roof.trace[i-1],[u,v]=roof.trace[i]
    beam([x,deck+.012,z],[u,deck+.012,v],.255,.07,0xb4a890)
  }
  const [[a,b],[u,v]]=roof.joints
  for(const k of [-.62,0,.59]){
    const r=k===0
    beam([a+k,deck+.061,b],[u+k,deck+.061,v],r?.31:.16,.139,r?0x974a2c:flash)
  }
  if(!detail)return
  for(const x of [96.74,129.78])
    box(x-.069,x+.069,deck,deck+.11,x===96.74?-21.67:-19.41,x===96.74?-1.32:-13.15,trim,'metal')
  for(const [x,z,w,h] of [[51.6,-14.56,15,.119],[80,-23.24,54.49,.086],[69.3,-14.42,25.88,.084]])
    box(x,x+w,deck,deck+h,z-.047,z+.044,flash,'metal')
  beam([51.6,deck+.064,-14.56],[51.6,deck+.064,-7],.106,.132,flash)
  beam([51.6,deck+.064,-7],[60.5,deck+.064,-7],.11,.127,flash)
}
