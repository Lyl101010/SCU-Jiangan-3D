import type { Building, Point, Polygon, Ring, Vec } from '../core/types'
import { frame, type Model, type Surface } from './api'

const clinicId='w599573415',tennisId='w599562724'
export function isServiceBlock(b:Building){return b.id===clinicId||b.id===tennisId}

function face(a:Point,b:Point){
  const yaw=Math.atan2(a[1]-b[1],b[0]-a[0])
  return {...frame(a,yaw),yaw,w:Math.hypot(b[0]-a[0],b[1]-a[1])}
}
type Axis=ReturnType<typeof face>
function facade(m:Model,f:Axis){
  const {p,yaw}=f
  const box=(x:number,y:number,z:number,w:number,h:number,d:number,c:number,s:Surface='metal')=>
    m.box(p(x,y,z),[w,h,d],c,yaw,s)
  const panel=(x:number,y:number,z:number,w:number,h:number,c:number,s:Surface='metal')=>{
    const l=x-w/2,r=x+w/2,b=y-h/2,t=y+h/2
    m.quad(p(l,b,z),p(r,b,z),p(r,t,z),p(l,t,z),c,s)
  }
  const beam=(a:Vec,b:Vec,d:number,c:number,h=d)=>m.beam(p(...a),p(...b),d,h,c)
  // Fine tension rods use two crossing ribbons instead of solid boxes.
  const tie=(a:Vec,b:Vec,w:number,c:number)=>{
    const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2]
    const l=Math.hypot(dx,dz),L=Math.hypot(l,dy)
    const u=l?dx/l:1,v=l?dz/l:0
    const fin=(x:number,y:number,z:number)=>{
      const side=([i,j,k]:Vec,d:number)=>p(i+x*d,j+y*d,k+z*d)
      m.quad(side(a,-w/2),side(b,-w/2),side(b,w/2),side(a,w/2),c,'metal')
    }
    fin(v,0,-u)
    fin(u*dy/L,-l/L,v*dy/L)
  }
  return {...f,box,panel,beam,tie}
}
type Face=ReturnType<typeof facade>
const sides=[-1,1],cream=0xe8e1d4,zinc=0xc3c4bc,slate=0x3e494c

// The clinic faces the round corner of the second dining hall. The door
// and the glazed vertical shaft belong to the short, offset western wing.
const liftX=9.11,liftW=3.03,liftD=.46
function lobby(m:Model,f:Face,H:number,detail:boolean){
  const {box,panel,p,yaw,w}=f
  const start=liftX+liftW/2,span=w-start,x=start+span/2,step=H/4
  const width=span-.83
  // Pale tile piers and deep ribbon windows. The three different colours
  // of the grilles and their partial coverage are visible in the panorama.
  for(const side of sides)box(x+side*(span/2-.21),H/2,.091,.42,H,.202,0xd9d6c9,'plaster')
  for(let j=0;j<4;j++){
    const bottom=j*step
    const lo=bottom+(j?.39:.14),hi=bottom+step-(j===3?.84:.38),h=hi-lo,y=(lo+hi)/2
    box(x,bottom+step-(j===3?.42:.04),.089,span-.8,j===3?.84:.75,.19,0xe0dbcf,'plaster')
    panel(x,y,.045,width,h,[0x455c60,0x435960,0x76939a,0x3d6076][j],j<2?'darkGlass':'glass')
    if(!j)continue
    const col=[0,0x683836,0x916a3a,0x2d3a44][j]
    const grille=width*.705,a=x-width/2
    for(let k=0;k<=5;k++){
      const offset=grille*k/5
      panel(a+offset,y,.117,.057,h,col)
      if(k<5)panel(a+offset+grille/10,y,.124,grille/5,.055,col)
    }
    if(!detail)continue
    for(let k=1;k<5;k++)if(k!==2)
      panel(a+grille/2,lo+h*k/5,.122,grille,.047,col)
    for(const yy of [lo,hi])box(x,yy,.139,width+.08,.061,.22,0x8c8576)
    // Alternating folds of the drawn curtains on the upper storeys.
    const count=j===1?3:j===2?8:16
    for(let k=0;k<count;k++){
      const u=x+width/2-.06-k*.11
      panel(u,y,.064,.112,h-.07,k%2?0x7c9aaa:0x92b0bf,'darkGlass')
    }
    panel(a+grille*.47,y,.135,.047,h,col)
    panel(a+grille/2,hi-h*.4,.133,grille,.044,col)
    panel(a+grille/2,lo+h*.33,.137,grille,.036,col)
  }

  // Three sides of the lift enclosure, with rail and sill silhouettes
  // behind the horizontal silver framing. Glazing is opaque in this scene.
  const top=H+.78
  box(liftX,top/2,liftD/2,liftW,top,liftD,0x547786,'glass')
  for(let j=0;j<=8;j++){
    const h=.22+j*(top-.29)/8
    box(liftX,h,liftD/2,liftW+.12,.087,liftD+.147,zinc)
    if(!detail||j===8)continue
    for(const d of sides)panel(liftX+d*.67,h+.91,liftD+.015,.093,1.79,0x2e4347)
    panel(liftX,h+.46,liftD+.027,1.41,.104,0x34454b)
    if(j%2)panel(liftX,h+1.04,liftD+.011,1.31,.95,0x789194,'darkGlass')
  }
  for(const d of sides){
    box(liftX+d*liftW/2,top/2,liftD,detail?.074:.11,top,.078,0x737b7a)
    box(x+d*(width/4+.61),1.415,.135,width/2-1.22,2.58,.22,cream,'plaster')
    panel(x+d*.62,1.42,.107,1.21,2.57,d<0?0x243439:0x33494c,'darkGlass')
  }
  box(x,2.76,.163,width,.118,.34,0x788784)
  m.sign('江安医院',p(x,step-.04,.204),3.08,.53,yaw,0x12619f,'"KaiTi","STKaiti","Noto Serif CJK SC",serif')
  if(!detail)return
  for(const d of sides){
    for(const u of [.026,1.22])panel(x+d*u,1.44,.145,.048,2.62,0x91a3a4)
    box(x+d*.168,1.23,.201,.039,.59,.049,zinc)
    panel(x+d*.61,1.19,.147,1.17,.066,0x2b86a0)
    box(x+d*1.79,1.76,.265,.69,.92,.057,0xb7b4a8)
    panel(x+d*1.79,1.76,.301,.63,.85,0xe5edf0)
    panel(x+d*1.79,2.12,.308,.63,.13,0x377c97)
    for(let j=0;j<7;j++)panel(x+d*1.79,1.96-.08*j,.31,.48,.019,0x89a2a7)
    box(x+d*1.48,2.697,.228,.46,.03,.14,0xffffd4,'lit')
  }
  box(x,.137,.327,width,.073,.675,0xbdb4a4,'stone')
  const left=liftX-liftW/2
  for(let k=1;k<4;k++){
    panel(left/2,k*step+.145,.064,left,.095,0xd9bda9,'plaster')
    panel(left/2,k*step-.46,.064,left,.051,0xceb19d,'plaster')
    for(const u of [left*.11,left*.42,left*.78])
      panel(u,k*step-.16,.064,.061,.54,0xd7beac,'plaster')
  }
  // Framed noticeboard to the left of the entrance. No patient details.
  box(liftX,1.47,liftD+.117,2.87,1.46,.086,0x8c8d84)
  for(const d of sides){
    panel(liftX+d*.69,1.47,liftD+.164,1.31,1.36,0xe7ebe6)
    panel(liftX+d*.69,2.016,liftD+.171,1.31,.13,0x75999e)
    for(let j=0;j<7;j++)panel(liftX+d*.69,1.858-j*.117,liftD+.177,1.1,.018,0xacb7bc)
  }
  // Small rooftop aerial frame visible above the entrance in the photo.
  for(let k=0;k<3;k++){
    const u=x-1.85+k*1.47
    box(u,H+1.33,-1.56,.041,2.71,.048,slate)
    f.beam([u,H+1.61,-1.56],[u+.74,H,-2.35],.039,slate)
  }
  for(const h of [.9,1.54])box(x-.42,H+h,-1.56,4.37,.038,.035,slate)
}

function clinicWindows(f:Face,detail:boolean,rise:number,floors:number,seed:number,end=f.w){
  const {box,panel}=f,n=Math.max(1,Math.round(end/3.6)),pitch=end/n
  const w=pitch-Math.min(.99,pitch*.29)
  for(let j=0;j<floors;j++)for(let k=0;k<n;k++){
    const x=(k+.5)*pitch,y=(j+.55)*rise,h=rise*.525
    const code=(k*5+seed+j*3)%11
    const col=[0x68848e,0x76919f,0x547185,0x88a2b1,0x5a7688][code%5]
    panel(x,y,.043,w,h,col,detail&&code===7?'lit':'glass')
    if(!detail)continue
    for(const d of sides){
      panel(x+d*w/6,y,.067,.051,h,zinc)
      panel(x+d*w/2,y,.073,.057,h,slate)
    }
    panel(x,y+h*.25,.081,w,.056,0x90999c)
    panel(x,y+h/2,.093,w+.08,.071,slate)
    box(x,y-h/2,.069,w+.13,.089,.18,0xd1c3b2)
    if(code%3===1)panel(x-w*.31,y-.22,.058,w*.28,h*.72,0x97aaba,'darkGlass')
  }
}

function clinic(m:Model,b:Building,detail:boolean){
  const r=b.plan[0],H=b.height,low=H*.75
  const facadeAt=(i:number)=>facade(m,face(r[i],r[(i+1)%r.length]))
  const upper=r.slice(2,6),entrance=facadeAt(2)
  const east=facadeAt(12),rear=facadeAt(8),cut=7.73
  const a=east.q(cut,0),z=rear.q(rear.w-cut,0)
  const tower=[a,z,...r.slice(9)],deck:Ring=[r[0],r[1],r[2],...r.slice(5,9),z,a]
  // Short fourth-storey end blocks keep the diagonal neck and the central
  // section lower, as in the campus axonometric. The base is the OSM ring.
  m.prism(b.plan,.015,low-.015,cream,'plaster')
  for(const ring of [upper,tower])m.prism([ring],low,H-low,cream,'plaster')
  for(const ring of [deck,upper,tower]){
    const h=ring===deck?low:H
    m.prism([ring],h,.062,0xa39d90,'roof')
    if(detail)ring.forEach(([x,v],i)=>{
      const [u,w]=ring[(i+1)%ring.length]
      if(ring===tower&&i===3)return
      m.beam([x,h+.087,v],[u,h+.087,w],.14,.174,0xd3c9b9,'plaster')
    })
  }
  lobby(m,entrance,H,detail)
  clinicWindows(entrance,detail,H/4,4,2,liftX-liftW/2)
  for(let i=0;i<r.length;i++){
    if(i===2||i===10)continue // the east connector touches the market
    const f=facadeAt(i),levels=i===3||i===4||i===9||i===11?4:3
    clinicWindows(f,detail,H/4,levels,i)
    if(i===8||i===12){
      const shift=i===8?f.w-cut:0
      const g=facade(m,face(f.q(shift,0),f.q(shift+cut,0)))
      for(const u of [cut*.25,cut*.75]){
        g.panel(u,H*.884,.045,2.43,1.75,0x597587,'glass')
        if(detail)for(const d of sides)g.panel(u+d*.405,H*.884,.068,.051,1.75,zinc)
      }
    }
    if(!detail)continue
    f.panel(f.w/2,.29,.041,f.w,.57,0xbfb29f,'stone')
    for(let j=1;j<levels;j++){
      f.panel(f.w/2,j*H/4,.047,f.w,.121,0xd7baa5,'plaster')
      f.panel(f.w/2,j*H/4-.295,.047,f.w,.061,0xd7baa5,'plaster')
    }
    if(f.w>8)f.box(.239,levels*H/8,.086,.093,levels*H/4,.075,0xc2b6a1)
  }
}

// The sports department specifically lists four indoor tennis courts at
// Jiang'an. The adjacent parcel of ten outdoor courts is in courts.ts.
// Structural bays are wider than the playing grid, leaving extra clearance
// between the outside singles courts and the perimeter screens.
const courtSpacing=19.85,pitch=20.95,half=2*pitch
const screenZ=20.4,postZ=21.78,gate=-2.41,gap=2.51
const dark=0x193a34,paint=0xfff9e6,steel=0x847f74,canvas=0xefdec0
function courtAxis(b:Building):Axis{
  const r=b.plan[0],f=face(r[1],r[2])
  return {...f,...frame(b.center,f.yaw)}
}

function courtArch(height:number,t:number){return 6.53+(height-6.53)*.57*(1-t*t)}

/** Approximate the underside of the arch with narrow strips. The room
 * below the trusses stays open, including the gaps between each screen. */
export function tennisVolumes(b:Building,add:(p:Polygon,bottom:number,top:number)=>void){
  const {q}=courtAxis(b)
  const rect=(l:number,r:number,a:number,c:number):Polygon=>[[q(l,a),q(r,a),q(r,c),q(l,c)]]
  for(let i=-8;i<8;i++)add(rect(-half,half,i*postZ/8,(i+1)*postZ/8),
    courtArch(b.height,Math.max(Math.abs(i),Math.abs(i+1))/8)-1.28,b.height)
  fixtures((kind,x,z,w,d)=>{
    if(kind==='tower')add(rect(x-w/2,x+w/2,z-d/2,z+d/2),0,6.55)
  })
}

type Fixture='screen'|'tower'|'net'|'lamp'|'seat'|'divider'
function fixtures(add:(name:Fixture,x:number,z:number,w:number,d:number)=>void){
  for(const s of sides){
    const l=gate-gap/2,r=gate+gap/2
    add('screen',(l-half)/2,s*screenZ,half+l,.28)
    add('screen',(r+half)/2,s*screenZ,half-r,.28)
    add('screen',s*half,0,.28,2*screenZ)
    for(let i=-2;i<=2;i++){
      add('tower',i*pitch,s*postZ,1.13,1.21)
      if(Math.abs(i)<2)add('divider',i*courtSpacing,s*(screenZ-3.17),.117,6.34)
    }
    for(const i of [-1.5,-.5,.5,1.5])add('seat',i*courtSpacing+4.7*s,18.94*s,2.41,.59)
  }
  for(const i of [-1,0,1])for(let k=-2;k<=2;k++)add('lamp',i*courtSpacing,k*5.65,.23,.23)
  for(const i of [-1.5,-.5,.5,1.5])add('net',i*courtSpacing,0,12.9,.13)
}

// Keep the hall walkable under the entire canopy. The same objects supply
// the collision rectangles at both levels of detail, before any mesh loads.
export function serviceBarriers(blocks:Building[]):Polygon[]{
  const shapes:Polygon[]=[]
  for(const b of blocks){
    if(!isServiceBlock(b))continue
    const tennis=b.id===tennisId
    const {q}=tennis?courtAxis(b):face(b.plan[0][2],b.plan[0][3])
    const fence=(x:number,z:number,w:number,d:number)=>{
      const l=x-w/2,r=x+w/2,a=z-d/2,c=z+d/2
      shapes.push([[q(l,a),q(l,c),q(r,c),q(r,a)]])
    }
    if(tennis)fixtures((_,x,z,w,d)=>fence(x,z,w,d))
    else fence(liftX,(liftD+.18)/2,liftW+.12,liftD+.18)
  }
  return shapes
}

function court(m:Model,f:Face,x:number,detail:boolean){
  const {p,panel,box}=f
  const pad=(u:number,z:number,w:number,d:number,y=.116,c=paint)=>{
    const l=x+u-w/2,r=l+w,a=z-d/2,b=a+d
    m.quad(p(l,y,b),p(r,y,b),p(r,y,a),p(l,y,a),c,'plaster')
  }
  pad(0,0,10.97,23.77,.102,0x596d8c)
  for(const d of sides){
    pad(0,d*11.85,10.97,.07)
    pad(0,d*6.4,8.23,.063)
    for(const w of [4.115,5.45])pad(w*d,0,.069,23.63)
    pad(0,11.744*d,.058,.135)
  }
  pad(0,0,.058,12.74)
  // White headband, centre tape, posts and an open mesh, with the net
  // dropping from 1.07 m at the sides to 0.914 m in the middle.
  const net=0x1b2930,L=6.395
  for(const side of sides){
    const end=x+side*L
    box(end,.66,0,.117,1.124,.117,0x21524d)
    if(!detail)continue
    for(let k=0;k<10;k++){
      const t=k/10,a=1.004-.889*t,b=1.16-1.044*t
      const h=k===0?.068:.014
      m.quad(p(x,a,.004),p(end,b,.004),p(end,b-h,.004),p(x,a-h,.004),k?net:paint,'plaster')
    }
    for(let k=1;k<65;k++){
      const y=1.004+.156*k/65-.064
      panel(x+side*L*k/65,(y+.119)/2,0,.013,y-.119,net,'plaster')
    }
  }
  if(detail)panel(x,.562,.018,.057,.896,paint)
  else panel(x,1.063,0,2*L,.09,paint)
}

function windbreak(m:Model,f:Face,detail:boolean){
  const {box,p,w}=f,n=Math.ceil(w/4.47)
  box(w/2,.23,0,w,.29,.27,0xb4a894,'stone')
  box(w/2,4.94,0,w,.077,.079,dark)
  const parts=detail?n*5:n
  const point=(i:number,y:number,fold:number)=>p(w*i/parts,y,fold*Math.sin(i*2.81))
  for(let k=0;k<parts;k++){
    const col=[0x345748,0x385948,0x3a5a4b,0x36584a][k%4]
    if(!detail){
      f.panel((k+.5)*w/parts,2.64,0,w/parts,4.56,col,'plaster')
      continue
    }
    const a=point(k,.35,.013),b=point(k+1,.35,.013)
    const c=point(k,1.88,.105),d=point(k+1,1.88,.105)
    m.quad(a,b,d,c,col,'plaster')
    m.quad(c,d,point(k+1,4.94,.016),point(k,4.94,.016),col,'plaster')
  }
  if(detail){
    box(w/2,.429,0,w,.056,.067,dark)
    for(let k=0;k<=n;k++)box(k*w/n,2.66,0,.063,4.66,.124,dark)
  }
}
function fittings(m:Model,f:Face,detail:boolean){
  const {box,beam,q,tie}=f
  for(const d of sides){
    const z=d*screenZ
    box(gate,3.79,z,gap,2.3,.094,0x355949,'plaster')
    box(gate,2.63,z,gap+.15,.102,.162,zinc)
    for(const s of sides){
      box(gate+s*gap/2,1.37,z,.092,2.52,.17,zinc)
      if(detail){
        const x=gate+s*(gap*.75)
        for(const y of [.31,2.51])box(x,y,z+d*.102,gap/2,.05,.051,zinc)
        box(x+s*gap/4,1.41,z+d*.102,.047,2.2,.051,zinc)
      }
    }
  }
  fixtures((name,x,z,w,d)=>{
    switch(name){
      case 'screen':{
        const side=w>d?face(q(x-w/2,z),q(x+w/2,z)):face(q(x,z-d/2),q(x,z+d/2))
        windbreak(m,facade(m,side),detail)
        return
      }
      case 'tower':
        if(!detail){box(x,3.23,z,.66,6.44,.62,zinc);return}
        box(x,.306,z,w,.603,d,0xa09d8f,'stone')
        for(const s of sides){
          for(const t of sides)box(x+s*.423,3.55,z+t*.454,.108,6.01,.108,zinc)
          for(let i=0;i<4;i++)tie([x-s*.423,.54+i*1.46,z+s*.454],
            [x+s*.423,2+i*1.46,z+s*.454],.084,zinc)
        }
        return
      case 'lamp':
        box(x,3.49,z,.106,6.81,.106,0x27433e)
        if(!detail){box(x,6.91,z,1.58,.16,.31,dark);return}
        for(const s of sides){
          beam([x,6.82,z],[x+s*.68,7.04,z],.078,dark)
          box(x+s*.69,7.076,z,.48,.123,.326,dark)
          box(x+s*.69,6.99,z,.43,.058,.271,0xfff3cb,'lit')
        }
        return
      case 'divider':{
        const a=z-Math.sign(z)*d/2
        box(x,2.17,a,.072,4.17,.068,dark)
        beam([x,4.21,a],[x,5.56,z+Math.sign(z)*d/2],.055,dark)
        if(detail){
          beam([x,1.42,a],[x,4.87,z],.053,dark)
          for(let j=1;j<=6;j++)tie([x,j*.29,z-d/2],[x,j*.29,z+d/2],.024,dark)
        }
        return
      }
      case 'seat':
        box(x,.562,z,w,.09,d,0x9d774d)
        for(const s of sides)box(x+.85*s,.309,z,.105,.457,.494,dark)
        return
      case 'net':return court(m,f,x,detail)
    }
  })
}

/** Eight tensioned fabric peaks in two rows. Each court spans the space
 * between two bow trusses. The arc and the attachment line of the fabric
 * use the same function, so the four bays meet at the steel frames. */
function canopy(m:Model,f:Face,H:number,detail:boolean){
  const {beam,p,tie}=f,steps=detail?10:6,mid=steps/2,chord=-1.28
  const arch=(t:number)=>courtArch(H,t)
  const point=(x:number,t:number,h:number):Vec=>[x,arch(t)+h,postZ*t]
  for(let i=-2;i<=2;i++){
    const x=i*pitch
    for(let j=-steps;j<steps;j++){
      const a=j/steps,b=(j+1)/steps
      if(!detail){
        beam(point(x,a,-.19),point(x,b,-.19),.38,steel,.45)
        continue
      }
      beam(point(x,a,chord),point(x,b,chord),.169,steel)
      for(const d of sides){
        const u=x+d*.436
        beam(point(u,a,-.111),point(u,b,-.111),.123,0x756e61)
        tie(point(u,j%2?b:a,-.111),point(x,j%2?a:b,chord),.09,steel)
      }
      if(!(j%2))tie(point(x-.436,a,-.111),point(x+.436,a,-.111),.093,steel)
    }
    if(i===2)continue
    for(const d of sides){
      // Scalloped edge. A shorter drop towards the centre of the court
      // leaves a strip of sky above the smaller, separate side awning.
      const node=(k:number,j:number):Vec=>{
        const u=2*k/steps-1,v=2*j/steps-1,t=(1+v)*.5
        const x0=x+(u+1)*pitch/2
        const crown=Math.max(0,1-Math.sqrt(u*u+v*v))
        const h=arch(t)+(H-arch(.5))*Math.pow(crown,1.76)
        const z=postZ*t-(1-u*u)*2.24*t*t*t
        return p(x0,h,d*z)
      }
      const rows=Array.from({length:steps+1},(_,j)=>
        Array.from({length:steps+1},(_,k)=>node(k,j)))
      const below=([u,y,v]:Vec):Vec=>[u,y-.045,v]
      for(let j=0;j<steps;j++)for(let k=0;k<steps;k++){
        const a=rows[j][k],b=rows[j][k+1],c=rows[j+1][k+1],e=rows[j+1][k]
        const col=k%3===1?0xefe1c9:canvas
        // Split each patch along its radial seam. A fixed diagonal would
        // bury half of the four cables beneath the curved fabric.
        if((k<mid)===(j<mid)){
          if(d>0)m.quad(a,e,c,b,col,'plaster')
          else m.quad(a,b,c,e,col,'plaster')
        }else if(d>0)m.quad(e,c,b,a,col,'plaster')
        else m.quad(b,c,e,a,col,'plaster')
        if(detail&&k>0){
          m.quad(a,e,below(e),below(a),0xa99880,'metal')
        }
        if(j===steps-1)m.beam(e,c,.091,.107,steel)
      }
      if(detail){
        const anchor=point(x+pitch/2,d*.5,-.87)
        for(const s of sides){
          tie(anchor,point(x+pitch/2+s*pitch/2,d*.5,chord),.089,steel)
          for(const t of [0,d])tie(anchor,point(x+pitch/2+s*pitch/2,t,chord),.059,steel)
          m.beam(p(...anchor),rows[mid][mid+s],.081,.081,steel)
        }
        const tip=rows[mid][mid]
        m.beam(tip,p(...anchor),.128,.128,steel)
        for(const s of sides)for(const t of sides){
          for(let k=0;k<mid;k++){
            const a=rows[mid+t*k][mid+s*k],b=rows[mid+t*(k+1)][mid+s*(k+1)]
            m.quad(a,b,below(b),below(a),0x938570,'metal')
          }
        }
      }
      const lip=(u:number,t:number):Vec=>[u,5.01+1.78*t-.76*t*t,d*(postZ+.64-5.44*t)]
      const n=detail?3:1
      for(let j=0;j<n;j++){
        const t=j/n,k=(j+1)/n
        m.quad(p(...lip(x,t)),p(...lip(x+pitch,t)),p(...lip(x+pitch,k)),p(...lip(x,k)),0xe0d7ba,'plaster')
        if(detail)for(let l=0;l<4;l++){
          const u=x+pitch*l/4
          tie(lip(u,t),lip(u,k),.092,steel)
        }
      }
      beam(lip(x,1),lip(x+pitch,1),.108,steel)
      if(detail){
        for(let j=0;j<6;j++){
          const a=x+pitch*j/6,b=x+pitch*(j+1)/6
          const top=(u:number):Vec=>[u,7.26-.71*Math.abs(2*(u-x)/pitch-1),postZ*d]
          tie(top(a),top(b),.061,zinc)
          for(const u of [a,b])tie(top(u),lip((a+b)/2,.42),.056,zinc)
        }
      }
    }
  }
}

export function serviceBlock(m:Model,b:Building,detail:boolean){
  if(b.id===clinicId)return clinic(m,b,detail)
  if(b.id!==tennisId)return
  const f=facade(m,courtAxis(b))
  m.prism(b.plan,.015,.075,0x768a63,'plaster')
  fittings(m,f,detail)
  canopy(m,f,b.height,detail)
}
