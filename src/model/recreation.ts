import type { Building, Point, Polygon } from '../core/types'
import { frame, type Model, type Surface } from './api'

const studio='w599562714',sports='w599640332'
const zinc=0xaab1b3,iron=0x455254,silver=0xd0d3d0,white=0xf0eee7
const blue=0x4f6a89,tile=0xecece6,red=0xbc4031
const both=[-1,1]

export function isRecreation(b:Building){return b.id===studio||b.id===sports}

// The two buildings share a south facade on the second outline segment.
// Other walls retain their own angles, including the slight shear at the track.
function axis(a:Point,b:Point){
  const yaw=Math.atan2(a[1]-b[1],b[0]-a[0])
  return {...frame(a,yaw),yaw,width:Math.hypot(b[0]-a[0],b[1]-a[1])}
}
function wall(m:Model,a:Point,b:Point,detail:boolean){
  const f=axis(a,b),{p,yaw}=f
  const face=(l:number,r:number,lo:number,hi:number,v:number,c:number,s:Surface='metal')=>
    m.quad(p(l,lo,v),p(r,lo,v),p(r,hi,v),p(l,hi,v),c,s)
  const box=(l:number,r:number,lo:number,hi:number,v0:number,v1:number,c:number,s:Surface='metal')=>
    m.box(p((l+r)/2,(lo+hi)/2,(v0+v1)/2),[r-l,hi-lo,v1-v0],c,yaw,s)
  // The loop road hugs the art building. Keep the frames less than 10 cm
  // proud of its frontage. Doors, fixed lights and fanlights share a batch.
  const pane=(l:number,r:number,lo:number,hi:number,n:number,tint:number,trim:number,offset=0)=>{
    face(l,r,lo,hi,offset+.026,tint,lo>3?'glass':'darkGlass')
    if(!detail)return
    for(let i=0;i<=n;i++){
      const u=l+(r-l)*i/n,t=i===0||i===n ? .039 : .023
      face(u-t,u+t,lo,hi,offset+.049,trim)
    }
    face(l-.024,r+.024,hi-.043,hi+.047,offset+.055,trim)
    if(hi-lo>1.6)face(l,r,hi-.53,hi-.471,offset+.058,trim)
    box(l-.047,r+.047,lo-.047,lo+.033,offset-.009,offset+.073,trim)
  }
  const door=(x:number,w:number,h:number,offset=0)=>{
    const a=x-w/2,b=x+w/2
    pane(a,b,.095,h,2,0x45595c,silver,offset)
    if(!detail)return
    for(const d of both){
      const u=x+d*.121
      box(u-.019,u+.019,.936,1.644,offset+.059,offset+.088,0xd4c8b5)
      for(const y of [1.01,1.57])box(u-.015,u+.015,y-.014,y+.014,offset+.015,offset+.069,iron)
    }
    face(a,b,1.095,1.157,offset+.052,0x97a9ac)
  }
  return {...f,m,detail,box,face,pane,door}
}
type Wall=ReturnType<typeof wall>

function studioFront(f:Wall,h:number,main:boolean){
  const {box,face,pane,door,width:w,detail}=f
  face(0,w,.017,.526,.009,0x888b89,'plaster')
  if(detail){
    for(let j=1;j<48;j++){
      const x=w*j/48
      face(x-.01,x+.01,.557,h-.18,.012,0xb1b5b3)
    }
    for(const y of [.608,4.547,8.13])face(0,w,y,y+.033,.016,0x989f9f)
    box(.029,main?21.51:w-.029,h-.123,h+.022,-.084,.091,0x777f80)
    if(main)box(31.751,w-.029,h-.123,h+.022,-.084,.091,0x777f80)
  }
  if(!main){
    // The school photograph shows a dark strip returning along this side.
    for(let i=0;i<11;i++){
      const x=3.23+i*5.07
      pane(x-2.23,x+2.23,5.13,8.98,4,i%3?0x44555a:0x51666b,iron)
      if(i>2&&i<9&&(x<24.5||x>35.5))pane(x-1.33,x+1.33,1.45,3.3,3,0x707f81,zinc)
    }
    box(25.93,34.08,.055,4.708,-.02,.021,0xb85233)
    door(29.729,2.83,3.16,.009)
    return
  }

  // The gallery on the pool side has an offset doorway in a taller red bay.
  // Its small canopy clears the pavement and all ground contacts stay inside
  // the narrow margin between the mapped wall and the driveway.
  for(let j=0;j<3;j++){
    const x=35.04+j*4.74
    pane(x-1.43,x+1.43,5.82,7.447,3,0x545f62,iron)
    if(j!==1)pane(x-1.64,x+1.64,1.327,3.662,3,0x8c9d9c,silver)
  }
  face(37.898,41.66,.063,3.706,.026,0x969991)
  box(37.79,41.79,3.71,3.874,-.038,.103,iron)
  if(detail)for(let i=1;i<25;i++)face(37.92,41.64,.145*i,.145*i+.019,.042,0x696f6d)
  for(let j=0;j<4;j++){
    const x=3.825+j*4.95
    pane(x-1.762,x+1.762,5.756,7.485,3,0x566165,iron)
    pane(x-2.135,x+2.135,.835,3.634,4,j%2?0x7a8a88:0x72898b,zinc)
  }
  box(1.09,21.58,4.083,4.264,-.032,1.407,zinc)
  box(21.53,31.735,.038,h+.308,-.127,.025,red)
  door(24.36,3.082,3.43,.01)
  if(!detail)return
  for(let i=0;i<6;i++){
    const u=1.5+i*3.914
    box(u-.046,u+.046,3.936,4.092,-.072,1.35,iron)
    f.m.beam(f.p(u,5.083,.03),f.p(u,4.262,1.303),.047,.049,iron)
  }
  for(let j=1;j<10;j++){
    const x=21.53+j*1.02
    face(x-.009,x+.009,j<=4?3.62:.16,h+.268,.048,0x973428)
  }
  box(22.652,26.066,3.508,3.645,-.02,.614,0xa73726)
  box(23.923,24.797,3.465,3.526,.273,.365,0xf0e6cd,'lit')
}

function media(m:Model,b:Building,detail:boolean){
  const r=b.plan[0],h=b.height,eave=h-2.28,ridge=h-1.251
  const f=wall(m,r[1],r[2],detail),w=f.width,depth=-f.local(r[0])[1]
  m.prism(b.plan,0,eave,0xc4c6c3,'plaster')
  studioFront(f,eave,true)
  studioFront(wall(m,r[3],r[0],detail),eave,false)
  // Two gently pitched sheets. A very narrow flat crest closes the end
  // faces without coincident triangles under the folded ridge covering.
  for(const end of [wall(m,r[0],r[1],detail),wall(m,r[2],r[3],detail)]){
    const {width:d,p}=end
    for(const side of both){
      const l=side<0?0:d/2+.095,t=side<0?d/2-.095:d
      m.quad(p(l,eave-.057,.008),p(t,eave-.057,.008),p(t,side<0?ridge:eave,.008),
        p(l,side<0?eave:ridge,.008),0xc4c6c3,'plaster')
    }
    end.face(d/2-.095,d/2+.095,eave-.057,ridge,.008,0xc4c6c3,'plaster')
    end.face(0,d,.021,.55,.016,0x919490,'plaster')
    if(detail)for(let i=1;i<17;i++)end.face(d*i/17-.014,d*i/17+.014,.628,eave,.013,0xaeb3b0)
  }
  for(const s of both){
    const a=s>0?0:w,t=w-a,v=s>0?0:-depth
    const z=-depth/2+.095*s
    m.quad(f.p(a,eave,v),f.p(t,eave,v),f.p(t,ridge,z),f.p(a,ridge,z),0x9ca39f,'metal')
    if(detail)for(let i=1;i<45;i++){
      const x=i*w/45,c=x-.021*s,d=x+.021*s
      m.quad(f.p(c,eave+.018,v),f.p(d,eave+.018,v),f.p(d,ridge+.018,z),f.p(c,ridge+.018,z),zinc,'metal')
    }
  }
  f.box(0,w,ridge-.075,ridge+.066,-depth/2-.24,-depth/2+.24,zinc)
  const end=wall(m,r[2],r[3],detail)
  end.box(13.89,17.61,.014,h,-.86,.151,red)
  if(detail){
    end.face(13.955,14.058,.291,h-.116,.159,0xe2654b)
    for(let i=1;i<9;i++)end.face(14.11,17.59,h*i/9,h*i/9+.018,.158,0x9a3526)
  }
}

const reveal=2.64
const porchBays=[8.023,11.524,13.951,16.356,20.768,23.376,25.985,28.862]

function trackPlan(b:Building){
  const r=b.plan[0],f=axis(r[1],r[2]),{local,q,width}=f
  // The western wing continues to the street corner. Extend its courtyard
  // wall to the track and put the main doors behind the front row of piers.
  const [a,z]=local(r[4]),[u,v]=local(r[5])
  const divide=(h:number)=>q(a+(h-z)*(u-a)/(v-z),h)
  const [e,d]=local(r[3])
  const joint=divide(0),left=divide(-reveal),right=q(width+(e-width)*-reveal/d,-reveal)
  const body=[r[0],r[1],joint,left,right,r[3],r[4],r[5]]
  const office=[r[0],r[1],joint,r[4],r[5]],hall=[left,right,r[3],r[4]]
  const piers=porchBays.map((x,i)=>{
    const t=i===0 ? .138 : i===3||i===4||i===7 ? .224 : .168
    return {x,t,foot:[q(x-t,-.504),q(x+t,-.504),q(x+t,-.022),q(x-t,-.022)]}
  })
  return {joint,body,office,hall,piers}
}

// In Ground these polygons REPLACE the full w599640332 outline. The studio
// retains its normal footprint. No elevation change is needed for the portico.
export function recreationBarriers(blocks:Building[]):Polygon[]{
  const b=blocks.find(item=>item.id===sports)
  if(!b)return []
  const {body,piers}=trackPlan(b)
  return [[body],...piers.map(({foot})=>[foot])]
}

function officeWing(m:Model,b:Building,detail:boolean,office:Point[]){
  const H=b.height
  m.prism([office],0,H-.367,tile,'mosaic')
  m.prism([office],H-.367,.047,0xbbafa0,'roof')
  for(let i=0;i<office.length;i++){
    const f=wall(m,office[i],office[(i+1)%office.length],detail)
    const {width:w,pane,face,box}=f
    if(i===1){
      // The warm panel is inset between two white tiled returns, with a
      // small window low on the wall and a short bank of lights above.
      face(.67,4.661,.32,6.371,.024,0xde9d72,'plaster')
      pane(.77,4.56,6.442,7.01,4,0x4d6266,silver,.021)
      pane(1.959,3.3,2.024,2.69,2,0x697477,white,.018)
      face(.132,w-.141,7.31,H-.112,.071,white,'mosaic')
      pane(5.206,w-.395,4.483,7.258,3,0x788e92,white)
      pane(5.22,w-.386,.883,3.283,3,0x576d72,white)
      box(4.842,5.102,.017,H,-.04,.149,tile,'mosaic')
      if(detail){
        m.sign('体育学院',f.p(2.599,8.374,.103),3.917,.907,f.yaw,0xa73a2c)
        box(.184,4.946,7.162,7.247,-.021,.186,zinc)
        box(5.063,w-.058,3.798,3.95,-.064,.237,white,'mosaic')
      }
    }else if(i!==2){
      const n=Math.max(2,Math.round(w/4.321)),step=(w-.692)/n
      for(let j=0;j<n;j++){
        const x=.346+step*(j+.5),h=step*.351
        const entrance=i===0&&j===7
        if(entrance){
          f.door(x,2.39,3.01)
          box(x-1.884,x+1.884,3.194,3.337,-.094,1.226,silver)
        }else pane(x-h,x+h,1.019,3.075,3,j%3?0x516569:0x667777,silver)
        pane(x-h,x+h,5.104,7.568,3,0x697c87,silver)
        if(detail&&j%3===2)box(x+h+.123,x+h+.286,.027,8.405,-.012,.138,zinc)
      }
      face(0,w,3.883,4.12,.026,0xc9bea9,'mosaic')
    }
    if(i!==2)face(0,w,.029,.422,.013,0xa8a89f,'plaster')
    box(0,w,H-.432,H-.06,-.189,.023,white,'mosaic')
    if(detail)face(0,w,H-.487,H-.428,.046,zinc)
  }
}

// The repeated blue sections are short sloping roof panels between tile
// fins. The upper band behind them stays low and flat, as on the oblique map.
function blueSkirt(f:Wall,x0:number,x1:number,back:number,front:number,low:number,high:number){
  const {m,p,detail}=f
  m.quad(p(x0,low,front),p(x1,low,front),p(x1,high,back),p(x0,high,back),blue,'metal')
  if(!detail)return
  const n=Math.round((x1-x0)/.209)
  for(let i=1;i<n;i++){
    const x=x0+(x1-x0)*i/n
    m.quad(p(x-.017,low+.019,front),p(x+.017,low+.019,front),
      p(x+.017,high+.019,back),p(x-.017,high+.019,back),0x6883a0,'metal')
  }
}

// Fold the tile around a dark recess near the tip of each projecting pier.
function pier(f:Wall,x:number,t:number,back:number,front:number,h:number,recess:boolean){
  const {box,detail}=f
  if(!detail||!recess){
    box(x-t,x+t,.01,h,back,front,tile,'mosaic')
    return
  }
  const lo=h-.758,hi=h-.434,w=t*.62
  box(x-t,x+t,.01,lo,back,front,tile,'mosaic')
  box(x-t,x+t,hi,h,back,front,tile,'mosaic')
  box(x-t,x-w,lo,hi,back,front,tile,'mosaic')
  box(x+w,x+t,lo,hi,back,front,tile,'mosaic')
  f.face(x-w,x+w,lo,hi,front-.155,0x727978)
}

function balcony(f:Wall){
  const {pane,box,detail}=f
  pane(8.021,11.423,4.287,7.558,4,0x798989,white,-reveal)
  box(7.787,11.83,3.793,4.025,-2.735,-.017,white,'mosaic')
  box(7.796,11.71,4.996,5.079,-.196,-.091,iron)
  if(detail){
    for(let j=0;j<21;j++){
      const x=7.955+j*.181
      box(x-.019,x+.019,4.019,5.02,-.159,-.126,iron)
    }
    box(7.803,11.68,4.21,4.254,-.174,-.11,iron)
  }else f.face(7.829,11.687,4.044,5,-.167,0x626e69)
}

function portico(f:Wall,plan:ReturnType<typeof trackPlan>){
  const {m,box,pane,face,detail}=f
  const center=(porchBays[3]+porchBays[4])/2
  const left=f.local(plan.joint)[0],right=f.width
  box(left-.015,right-.023,.001,.068,-reveal-.041,.143,0xc2bcb0,'paving')
  box(11.562,right,3.836,4.093,-reveal-.106,-.093,0xd5d3cc,'mosaic')
  box(11.562,right,4.262,4.67,-reveal-.1,-.064,white,'mosaic')
  face(11.606,right,4.075,4.31,-.57,0x505558)
  blueSkirt(f,11.592,right-.144,-2.826,-.083,4.654,6.027)
  for(let i=0;i<plan.piers.length;i++){
    const {x,t}=plan.piers[i]
    const top=i<2?8.166:6.646
    pier(f,x,t,-.504,-.022,top,i>0&&i!==3&&i!==4)
    if(i>0)box(x-t,x+t,3.86,top,-2.738,-.504,tile,'mosaic')
    if(i===0)continue
    const prev=plan.piers[i-1]
    if(i!==4){
      const a=prev.x+.236,b=x-.232
      pane(a,b,.809,3.125,Math.max(2,Math.round((b-a)/.778)),i%2?0x637879:0x6b8282,white,-reveal)
      if(detail)box(a,b,.215,.381,-reveal-.016,-reveal+.073,0xaaaba3,'plaster')
    }
  }
  f.door(center,2.477,3.128,-reveal)
  for(const s of both){
    const u=center+s*1.597
    pane(u-.271,u+.271,.286,3.126,1,0x526163,white,-reveal)
  }
  box(16.159,20.967,3.836,6.638,-.416,.018,0xf3efe7,'mosaic')
  if(detail){
    m.sign('体质测试与健康促进中心',f.p(center,5.407,.056),4.254,.517,f.yaw,0x9c3f31)
    for(const x of [9.778,13.916,center,23.355,27.389]){
      box(x-.367,x+.367,3.756,3.851,-1.583,-1.45,0xf1e3c7,'lit')
    }
    for(const side of both){
      const u=center+side*2.152
      box(u-.038,u+.038,.063,3.47,-reveal,-reveal+.138,zinc)
    }
  }
  balcony(f)
}

function sportsWing(m:Model,b:Building,detail:boolean){
  const r=b.plan[0],plan=trackPlan(b),{hall,office}=plan
  officeWing(m,b,detail,office)
  const f=wall(m,r[1],r[2],detail),side=wall(m,r[2],r[3],detail)
  // Set the upper plate back under the pitched east eave. The folded roof
  // and its fascia wrap the lower wall continuously around the track corner.
  const cap=[hall[0],side.q(reveal,-1.907),side.q(side.width,-1.907),r[4]]
  m.prism([hall],0,4.563,0xdddcd5,'mosaic')
  m.prism([cap],4.563,1.407,0xdddcd5,'mosaic')
  m.prism([cap],5.97,.082,0xbca992,'roof')
  const depth=f.local(r[4])[1]
  const upper=[hall[0],f.q(11.612,-reveal),f.q(11.612,depth),r[4]]
  m.prism([upper],5.914,2.227,tile,'mosaic')
  m.prism([upper],8.141,.068,0xc1b299,'roof')
  blueSkirt(f,7.84,11.61,-2.734,-.328,7.245,8.203)
  f.box(7.805,11.603,7.064,7.275,-2.73,-.296,white,'mosaic')
  portico(f,plan)

  const court=wall(m,r[4],r[5],detail)
  for(let j=0;j<4;j++){
    const x=court.width*(j+.5)/4
    court.pane(x-1.47,x+1.47,1.054,3.18,3,0x566869,silver)
    court.pane(x-1.47,x+1.47,5.264,7.553,3,0x728285,silver)
  }
  const rear=wall(m,r[3],r[4],detail)
  for(let j=0;j<5;j++){
    const x=rear.width*(j+.5)/5
    rear.pane(x-1.365,x+1.365,1.096,3.517,3,0x587073,white)
  }
  rear.box(0,rear.width,5.827,6.214,-.265,.069,white,'mosaic')

  const first=2.78,last=side.width-.14,pitch=(last-first)/6
  blueSkirt(side,first,last,-1.936,.263,4.647,6.137)
  side.box(first,last,4.298,4.654,-.185,.256,white,'mosaic')
  side.box(first,last,6.043,6.143,-2.03,-1.917,blue)
  for(let j=0;j<=6;j++){
    const x=first+j*pitch
    pier(side,x,.152,-.171,.142,6.654,true)
    side.box(x-.152,x+.152,j===0||j===6?4.553:5.749,6.654,-2.113,-.171,tile,'mosaic')
    if(j<6)side.pane(x+.486,x+pitch-.486,.813,3.129,4,0x6f858a,silver)
  }
}

export function recreation(m:Model,b:Building,detail:boolean){
  if(b.id===studio)media(m,b,detail)
  else if(b.id===sports)sportsWing(m,b,detail)
}
