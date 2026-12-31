import {seeded} from '../core/geometry'
import type {Model} from './api'
import {parkedCycle} from './arenaCycles'
import {palms} from './palms'
import {cutHedge} from './cutHedge'
import {entranceRail,understorey,labBikes,shuimingFront,shuimingSlab,shuimingYaw,treeWells} from './shuimingPlan'

const {p}=shuimingFront
const yaw=shuimingYaw

// The trunks emerge through short, darker basal leaves. Keep these
// in the same foliage mesh as the hedge so the shoots need no draw.
function shoots(m:Model,u:number,v:number,seed:number){
  const rand=seeded(seed)
  const offset=rand()*Math.PI*2
  for(let i=0;i<4;i++){
    const a=offset+i*2.4,r=.21+rand()*.21
    const x=u+r*Math.cos(a),z=v+r*Math.sin(a)
    const size=.234+rand()*.32
    for(let j=0;j<8;j++){
      const t=a+j*2.401,angle=rand()
      const w=.024+.038*rand(),h=size*(1.12-.47*angle)
      const dx=Math.cos(t),dz=Math.sin(t)
      const pt=(s:number,k:number,y:number)=>{
        const l=k*size*(.4+.58*angle)
        return p(x+l*dx+s*w*dz,y*h,z+l*dz-s*w*dx)
      }
      const colour=[0x39693c,0x557e35,0x3c6629,0x235622][(i+j)%4]
      const a1=pt(-1,.57,.8),b1=pt(1,.56,.79)
      m.quad(pt(-.57,0,-.036),pt(.57,0,-.036),b1,a1,colour,'foliage',
        [0,0,.12,.28],[.37,.39,.96,.89])
      m.quad(a1,b1,pt(.094,1,1-.51*angle),pt(.002,1,1-.51*angle),colour,'foliage',
        [0,.28,.12,.47],[.89,.96,1.21,1.05])
    }
  }
}

// The standard clipped profile starts at the rim of a raised bed. Lower
// it into the grass, then use the same gentle waves on the shoots and
// the crown. Vertex shading keeps the sides continuous up to the top.
function leafHedge(m:Model,detail:boolean){
  const [u,v,width,length,top]=understorey.hedge
  const rnd=seeded(3342),half=width*.5
  const point=(x:number,y:number,z:number)=>{
    const side=Math.sign(x-u)
    const bulge=.024*Math.sin(z*4.76+side)+.021*Math.sin(13*z+y*7)
    const crest=.027*Math.sin(z*3.8+x*2.1)+.022*Math.sin(x*5+z*8.6)
    return p(x+(detail?side*bulge:0),y+(detail?y*crest:0),z)
  }
  const fade=(y:number)=>{
    const t=Math.max(0,y/top)
    return .185+.21*t+.72*t**4
  }
  cutHedge({quad:(a,b,c,d,tint,surface,uv)=>{
    // Small projecting leaves retain their own colour. On the shared
    // profile use a single base colour instead of a flat tone per face.
    const tip=Math.hypot(a[0]-c[0],a[1]-c[1],a[2]-c[2])<.089
    m.quad(a,b,c,d,tip?tint:0xc19772,surface,uv,[fade(a[1]),fade(b[1]),fade(c[1]),fade(d[1])])
  }},u,v,width,length,top+.184,0xe0a483,323,detail?'bed':'far',(x,y,z)=>point(x,y-.184,z))
  if(!detail)return
  // Sparse red shoots form small sprays at different angles along the
  // outer face. Every spray starts a little inside the clipped profile.
  for(let j=0;j<235;j++){
    const side=j%2?1:-1
    const upper=rnd()>.62
    const z=v+(rnd()-.5)*(length-.37)
    const x=u+side*(upper?half-.29*rnd()-.113:half-.065)
    const y=upper?top-.055:.15+rnd()*(top-.335)
    const leaf=(s:number,w:number,h:number)=>point(x+s*side,y+h,z+w)
    const phase=rnd()*Math.PI*2
    for(let k=0;k<4;k++){
      const angle=phase+k*1.76
      const tip=upper?.115*Math.sin(angle):.119+rnd()*.069
      const rise=upper?.089+.066*rnd():.084*Math.sin(angle)+.017
      const turn=.108*Math.cos(angle)
      const tint=(upper?[0xc16151,0xffb07b,0xc18264,0xe87d55]:
        [0x737239,0xb07256,0x826342,0x975644])[Math.floor(4*rnd())]
      const w=.012+rnd()*.014
      const blade=(i:number)=>leaf(tip*.55+(upper?Math.cos(angle)*w*i:0),
        turn*.51-Math.sin(angle)*w*i,rise*.57+(upper?0:Math.cos(angle)*w*i))
      m.quad(leaf(0,0,0),blade(-1),leaf(tip,turn,rise),blade(1),tint,'foliage',
        [0,0,.053,.088],[.46,1.05,1.42,1.22])
    }
  }
}

export function shuimingGarden(m:Model,detail:boolean){
  // Three groups beneath the left canopy and one just behind the lamp.
  // The panorama does not identify the species or individual stems.
  palms({m,detail},understorey.fans.map(([u,v,h,r,seed])=>({
    root:p(u,0,v),h,r,seed,feather:true,raised:h<1.1?.23:.15
  })),true)
  if(detail)for(const [u,v,,,seed] of understorey.fans)shoots(m,u,v,seed)
  leafHedge(m,detail)
  for(const [u,v,w,d] of treeWells){
    m.box(p(u,.122,v),[w,.16,d],0xc3bfb7,yaw,'stone')
    m.box(p(u,.203,v),[w-.28,.052,d-.28],0x6c983d,yaw,'grass')
    if(!detail)continue
    // Split the edging into fitted stones, staying inside the bed.
    for(const k of [-1,1]){
      const n=Math.round(d/.86)
      for(let i=0;i<n;i++){
        m.box(p(u+k*(w/2-.07),.197,v+d*((i+.5)/n-.5)),
          [.143,.062,d/n-.012],i%2?0xd7d5ce:0xcfccc6,yaw)
      }
      for(const i of [-1,1])m.box(p(u+i*(w-.28)/4,.197,v+k*(d/2-.07)),
        [(w-.28)/2-.013,.062,.143],0xcac8c0,yaw)
    }
    // The tree heights and slim raised grass belong to separate layers.
    // Scatter low clusters just above the grass, not across the pavement.
    for(let i=0;i<50;i++){
      const a=u+.42*(w-.49)*Math.sin(i*2.4),b=v+.42*(d-.51)*Math.sin(5.83*i+1)
      if(Math.hypot(a-u,b-v)<.2)continue
      for(const t of [i*2.9,i*2.9+1.46]){
        const x=Math.cos(t)*.057,z=Math.sin(t)*.057,h=.276+.052*Math.cos(i*1.32)
        m.quad(p(a-x,.219,b-z),p(a+x,.219,b+z),p(a+x*.17+z*.53,h,b+z*.17-x*.53),
          p(a-x*.17+z*.53,h,b-z*.17-x*.53),[0x87a73e,0x66832b,0x527c39][i%3],'plaster')
      }
    }
  }
  for(const {origin,yaw,color} of labBikes)parkedCycle(m,detail,origin,shuimingSlab,yaw,color)
  const {p:bar,yaw:direction,length,feet,upper,lower}=entranceRail
  const blue=0x318fb2
  for(const y of [lower,upper]){
    m.box(bar(length/2,y,0),[length,.076,.075],0xe4e2d9,direction,'metal')
    if(detail){
      m.box(bar(length/2,y+.031,.035),[length,.011,.012],0xfffefa,direction,'metal')
      m.box(bar(length/2,y-.029,.037),[length,.013,.009],0xaaa9a4,direction,'metal')
    }
  }
  for(const u of feet){
    // The blue foot is wider than the open uprights. Its full base and
    // both horizontal bars use the same frame as the walk barriers.
    m.box(bar(u,shuimingSlab+.036,0),[.38,.072,.34],0x196586,direction,'metal')
    m.box(bar(u,shuimingSlab+.088,0),[.288,.044,.24],blue,direction,'metal')
    for(const d of [-.117,.117])
      m.box(bar(u+d,.407,0),[.025,.51,.097],0x477f99,direction,'metal')
    for(const y of [lower,upper]){
      m.box(bar(u,y,0),[.216,.133,.155],blue,direction,'metal')
      if(detail){
        m.box(bar(u,y+.047,.063),[.19,.021,.036],0x58bdea,direction,'metal')
        m.box(bar(u,y-.046,.065),[.188,.02,.034],0x1b658f,direction,'metal')
      }
    }
  }
  if(!detail)return
  // The broken white line is painted in labApron on both detail levels.
  m.box(p(12.72,.101,27.96),[.15,.119,22.84],0xb9b4a9,yaw)
  m.box(p(39.24,.101,29.97),[.18,.119,29.27],0xacaaa1,yaw)
}
