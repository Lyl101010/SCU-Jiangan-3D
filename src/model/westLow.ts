import type {Model} from './api'
import type {Face} from './residence'
import type {Point} from '../core/types'

const blue=0x435d71,trim=0xe5e9e7,steel=0x68747c

function pipe(m:Model,{p,box}:Face,x:number,h:number){
  m.cylinder(p(x,h*.5,.112),.059,h,0xede9dc,'plaster',.059,10)
  for(let y=.31;y<h;y+=1.53){
    m.cylinder(p(x,y,.112),.071,.067,steel,'metal',.071,10)
    box(x,y,.043,.163,.045,.09,steel,'metal')
  }
  box(x,h,.085,.2,.19,.227,0xe9e4d9)
}

// Keep a gap in the upper UV selector so the low service panes can
// share the same program without adding a texture or a drawing pass.
function pane(m:Model,f:Face,x:number,y:number,w:number,h:number,style:number,detail:boolean){
  if(!detail){
    f.face(x,y,.074,w,h,0x637582,'darkGlass')
    return
  }
  const {p}=f,l=x-w/2,r=x+w/2,b=y-h/2,t=y+h/2
  m.quad(p(l,b,.074),p(r,b,.074),p(r,t,.074),p(l,t,.074),0x718698,
    'westGlass',[style*2,8,style*2+1,9])
}

function sash(m:Model,f:Face,x:number,y:number,u:number,h:number,detail:boolean,curtain=false){
  const {face,box}=f
  face(x,y,.065,u,h,blue,'metal')
  pane(m,f,x,y,u-.095,h-.105,curtain?4:h<.48?1:h<.75?3:0,detail)
  if(!detail)return
  box(x,y-h/2-.019,.079,u+.087,.054,.194,steel)
  if(curtain){
    // The southern projections have pale strips down to the plinth
    // beneath the blue frames, with the reveal wrapping both sides.
    for(const v of [-1,1])box(x+v*(u/2+.135),y,.054,.268,h+.046,.115,trim)
    face(x,(y-h/2)/2,.016,u,y-h/2,0xc1c6cf)
  }
  if(h>.94){
    face(x,y+h*.239,.088,u,.066,blue,'metal')
    face(x,y,.089,.064,h,blue,'metal')
  }
}

function eastDoor(m:Model,f:Face,detail:boolean){
  const {face,box}=f,x=1.25
  face(x,1.48,.053,1.015,2.75,0x293843,'metal')
  face(x,1.243,.069,.918,2.145,0x8299ad,'metal')
  face(x,2.557,.069,.922,.54,0x94a1a5,'metal')
  box(x,.102,.116,1.13,.15,.283,0x9c9e98)
  if(!detail)return
  for(let i=0;i<12;i++)face(x,2.311+i*.044,.08,.897,.018,steel,'metal')
  for(const pos of [.19,1.26,2.18])face(x,pos,.073,.9,.017,0x5b707e,'metal')
  box(x+.352,1.056,.098,.045,.147,.059,steel,'metal')
  box(x+.298,1.082,.135,.14,.028,.031,0xbac4c0,'metal')
  // Small oval building identifier and high surface drain.
  // A shallow oval sign in the wall plane.
  for(let i=0;i<10;i++){
    const angle=(j:number)=>(j/10-.5)*3.04
    const edge=(j:number,s:number)=>{
      const t=angle(j)
      return f.p(4.43+.128*Math.sin(t),3.52+s*.195*Math.cos(t),.045)
    }
    m.quad(edge(i,-1),edge(i+1,-1),edge(i+1,1),edge(i,1),0x32485b,'metal')
  }
  box(4.43,3.52,.019,.18,.233,.04,0x32485b,'metal')
  m.sign('6',f.p(4.43,3.53,.062),.157,.236,f.yaw,0xe9f1f2,'sans-serif')
  pipe(m,f,10.71,3.54)
}

function westSix(m:Model,faces:Face[],detail:boolean){
  const [,south,,step,east,back]=faces
  for(const x of [2.74,6.62])sash(m,south,x,2.01,1.22,1.54,detail,true)
  sash(m,step,1.106,2.851,1.71,.466,detail)
  if(detail){
    pipe(m,step,.147,3.493)
    step.face(1.106,2.851,.085,.054,.44,blue,'metal')
    for(const x of [1.21,1.94])step.face(x,2.85,.086,.022,.44,blue,'metal')
  }
  eastDoor(m,east,detail)
  for(const x of [3.88,6.59,7.66,9.47,10.39])sash(m,east,x,2.41,.71,.845,detail)
  for(let x=1.46;x<back.w-.62;x+=2.69)sash(m,back,x,2.182,1.33,1.234,detail)
}

function westSeven(m:Model,[back,side,south]:Face[],detail:boolean){
  for(const x of [2.94,4.94,6.95,8.96]){
    const {face,box}=south
    sash(m,south,x,2.78,.827,.664,detail)
    const y=5.53
    face(x,y,.055,.821,1.574,0x36485b,'metal')
    pane(m,south,x,y,.764,1.492,2,detail)
    if(!detail)continue
    box(x,y+.881,.045,.83,.188,.127,trim)
    box(x,y-.789,.073,.853,.059,.173,steel)
    face(x,y+.362,.092,.794,.053,blue,'metal')
    for(let j=-2;j<=2;j++)box(x+j*.142,y-.218,.094,.035,1.133,.056,blue,'metal')
    // One partly opened leaf. Its far edge remains within the wall lip.
    const r=x-.284
    for(const h of [y+.316,y-.758])m.beam(south.p(r,h,.108),south.p(r+.118,h,.189),.028,.029,blue,'metal')
    box(r+.118,y-.221,.189,.028,1.08,.031,blue,'metal')
  }
  // These two faces are not visible enough to infer individual openings.
  for(const f of [side,back]){
    for(let x=1.08;x<f.w-.91;x+=2.38){
      sash(m,f,x,2.76,.81,.69,detail)
      sash(m,f,x,5.49,1.013,1.489,detail)
    }
  }
  if(detail)pipe(m,side,side.w-.161,6.98)
}

export function lowResidence(m:Model,a:Point[],H:number,six:boolean,detail:boolean,faces:Face[]){
  const plinth=six?3.49:3.78,rim=H-(six?.40:.55),deck=H-.389
  if(six){
    // The two green walls meeting at the drain are different shades.
    // Use a continuous closed base, then a single panel per wall.
    m.prism([a],0,.09,0x6a7e74,'residenceTile')
    const colours=[0x657971,0x6d7973,0x56665f,0x85948c,0x82948d,0x81948f]
    for(let i=0;i<a.length;i++){
      const [x,z]=a[i],[u,v]=a[(i+1)%a.length]
      m.quad([x,.09,z],[u,.09,v],[u,plinth,v],[x,plinth,z],colours[i]??0x81948f,'residenceTile')
    }
  }else m.prism([a],0,plinth,0x6f7d74,'residenceTile')
  m.prism([a],plinth,rim-plinth,six?0x949f9b:0xa5b2a9,'residenceTile')
  const colour=six?0x929f9b:0xcdd6e1
  m.prism([a],rim,deck-rim+.075,colour,'residenceTile')
  m.prism([a],deck+.075,.021,six?0x908980:0x9fa3a0,'roof')
  // Return the parapets on every exposed edge. The closing edge is
  // already against the tall block and has no freestanding top rail.
  for(const {w,p,box} of faces){
    const h=H-deck-.071
    box(w/2,deck+.071+h/2,-.066,w,.99*h,.129,six?0x6e7773:0xbbc3bf)
    // One continuous fascia, spaced from the exposed roof edge on
    // both sides of the coping. A split here shimmers when viewed below.
    const lip=.033
    m.quad(p(0,rim,lip),p(w,rim,lip),p(w,H,lip),p(0,H,lip),colour,'residenceTile')
    m.quad(p(0,rim,0),p(w,rim,0),p(w,rim,lip),p(0,rim,lip),colour,'plaster')
    for(const x of [0,w])m.quad(p(x,rim,0),p(x,rim,lip),p(x,H,lip),p(x,H,0),colour,'plaster')
    box(w/2,H-.022,-.054,w+.053,.045,.206,six?0xb3b8b5:trim)
  }
  if(six){
    if(faces.length<6)return
    westSix(m,faces,detail)
    const {box}=faces[1]
    box(3.264,H-.228,-3.79,5.39,.162,3.58,0x55625f,'roof')
    for(const dir of [-1,1]){
      box(3.264+dir*2.679,H-.108,-3.79,.104,.129,3.65,steel,'metal')
      box(3.264,H-.108,-3.79+dir*1.746,5.47,.129,.103,steel,'metal')
    }
  }else westSeven(m,faces,detail)
}
