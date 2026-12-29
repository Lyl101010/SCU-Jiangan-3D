import * as T from 'three'
import { seeded } from '../core/geometry'
import type { Campus, Point, Quality, Ring, Vec } from '../core/types'
import { bridgeFrame } from '../model/axialPlan'
import { VisitorShade, afternoonLayout, goldenLayout, morningLayout, shadowLayout, closeSlots, shadeCapacity } from './visitorShade'
import { qimingFrame,qimingYaw } from '../model/qimingArcade'
import { plazaHeight } from '../model/plaza'
import {marketOrigin,marketYaw} from '../model/marketLane'
import {marketHeight} from '../model/market'
import { diningCenter,diningYaw,youthHeight } from '../model/youthPlan'
import {campusShader,type Materials} from './materials'
import {walkPoint,walkYaw} from '../model/qimingWalkPlan'
import {linkPlan,deckY} from '../model/wingBridge'
import {westWalkway,westLane,westLaneYaw} from '../model/westLanePlan'
import {courtPlan,courtYaw} from '../model/eastCourtPlan'
import {visitorLight} from './visitorLight'

const { PI,cos,sin,hypot,min,max,abs,sqrt } = Math
const tau=2*PI
const clamp=(v:number,l=0,r=1)=>min(r,max(l,v))
const smooth=(x:number)=>x*x*(3-2*x)
const mod=(x:number,p:number)=>x-Math.floor(x/p)*p

// All route dimensions are in metres. u points down the straight, v to
// the right. The two people in a pair follow concentric arcs at the ends.
type Course={
  x:number;z:number;c:number;s:number;start:number;length:number;v:number
  radius:number;lap:number;bridge:boolean;speed:number
  deck?:number
}
const footway=(o:Point,yaw:number,l:number,r:number,v:number,radius:number,speed:number,bridge=false):Course=>({
  x:o[0],z:o[1],c:cos(yaw),s:-sin(yaw),start:l,length:r-l,v,radius,
  lap:2*(r-l)+tau*radius,bridge,speed
})
// Out towards Youth Plaza. Allow both umbrellas and people to pass each
// side of the lamps. The sign before them leaves less room on the right.
const marketRoute=footway(marketOrigin,marketYaw+.003,-34,89,-.025,1.72,1.28)
const marketBend=2.72
const gardenPath=footway(westLane.origin as Point,westLaneYaw+PI*.5,17.9,77.4,0,1.3,1.236)
// SCU 12556 shows the paved forecourt and companions, not everyday
// traffic. Keep both straights clear of the central East 4–5 sightline.
const eastCourt=footway(courtPlan.origin as Point,courtYaw,2.4,45.4,14.2,3.32,1.25)
const rampSlope=(t:number)=>6*t*(1-t)
type Location={x:number;z:number;c:number;s:number;turn:number;distance:number}
const location=():Location=>({x:0,z:0,c:1,s:0,turn:0,distance:0})

/** Tangent-continuous paths. The odometer accounts for the different inside
 * and outside radii through a turn, keeping both partners in step with the ground. */
function follow(o:Location,p:Course,d:number,offset:number,personal=false) {
  const radius=p.radius+offset,travelR=personal?radius:p.radius
  const lap=p.length*2+tau*travelR
  const n=Math.floor(d/lap),a=d-n*lap,w=p.length,b=PI*travelR
  let theta=0,u=0,v=0
  if(a<w) {
    u=a
    v=radius
  } else if(a<w+b) {
    theta=(a-w)/travelR
    u=w+radius*sin(theta)
    v=radius*cos(theta)
  } else if(a<2*w+b) {
    theta=PI
    u=2*w+b-a
    v=-radius
  } else {
    theta=PI+(a-2*w-b)/travelR
    u=radius*sin(theta)
    v=radius*cos(theta)
  }
  // A shallow meander in the straight sections breaks up parallel lines.
  const q=theta===0?1:theta===PI?-1:0
  let drift=0
  if(q!==0) {
    const amp=p.deck ? .057 : (p.bridge||p===avenue||p===gardenPath) ? .069 : .19
    const k=tau*Math.max(1,Math.round(w/38))/w
    const t=sin(k*u)
    v+=amp*t*t*t
    // The heading reverses along the second straight, but dv/du does not.
    let slope=amp*3*t*t*cos(k*u)*k
    if(p===marketRoute){
      const x=p.start+u
      if(q===1&&x< -2){
        // Widen in two stages, passing on the inside of the direction post.
        const a=clamp((x+33)/11.8),b=clamp((x+12.3)/10.3)
        v+=.68*smooth(a)+(marketBend-.68)*smooth(b)
        slope+=.68*rampSlope(a)/11.8+(marketBend-.68)*rampSlope(b)/10.3
      }else{
        // Approach the two lights from the north, or converge before the stairs.
        const run=x< -2?30:-18,k=clamp(1+(x+2)/run)
        v+=q*marketBend*smooth(k)
        slope+=q*marketBend*rampSlope(k)/run
      }
    }
    drift=Math.atan(slope)
    if(p===marketRoute&&offset){
      // Keep companions beside each other in the local normal direction.
      // Displacing along v alone pinches a pair on the steeper bends.
      u-=q*offset*sin(drift)
      v+=q*offset*(cos(drift)-1)
    }
  }
  // Looking down the avenue, outbound walkers keep to the trees.
  const side=p===avenue||p===gardenPath?-1:1
  v*=side
  const angle=(theta-drift)*side
  o.x=p.x+(p.start+u)*p.c-(p.v+v)*p.s
  o.z=p.z+(p.start+u)*p.s+(p.v+v)*p.c
  o.c=p.c*cos(angle)+p.s*sin(angle)
  o.s=p.s*cos(angle)-p.c*sin(angle)
  const toApex=abs(mod(a,w+b)-w-b*.5)
  o.turn=smooth(clamp((b*.5+1.26-toApex)/2.52))/radius
  o.distance=personal?d:d+offset*(theta+n*tau)
}

const bridgeX=bridgeFrame.q(0,0),bridgeAngle=Math.atan(.25)
const libraryX:Point=[-107.5,88.225],libraryAngle=Math.atan2(60.63,62.72)
const bc=cos(bridgeAngle),bs=sin(bridgeAngle)
const lc=cos(libraryAngle),ls=sin(libraryAngle)

// Restrict the exact point-in-polygon tests to the overlapping stone
// strips. The knowledge plaza itself is continuous at y=.056.
function contains(r:Ring,x:number,z:number) {
  let hit=false
  for(let i=0,j=r.length-1;i<r.length;j=i++) {
    const a=r[i],b=r[j]
    if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])hit=!hit
  }
  return hit
}
class Paving {
  private bands:{l:number;r:number;top:number;bottom:number;rings:Ring[]}[]=[]
  private crossings:Ring[]=[]
  constructor(data:Campus){
    for(const a of data.areas) {
      if(a.layer==='path'&&a.plan[0].some(v=>abs(v[0]-bridgeX[0])<28&&abs(v[1]-bridgeX[1])<24))
        this.crossings.push(a.plan[0])
      if(a.id!=='zigzag')continue
      let l=Infinity,r=-Infinity,top=Infinity,bottom=-Infinity
      for(const [x,z] of a.plan[0]){
        l=min(l,x);r=max(r,x);top=min(top,z);bottom=max(bottom,z)
      }
      this.bands.push({l,r,top,bottom,rings:a.plan})
    }
  }
  height(x:number,z:number,bridge:boolean) {
    if(bridge) {
      const u=(x-bridgeX[0])*bc-(z-bridgeX[1])*bs
      const v=abs((x-bridgeX[0])*bs+(z-bridgeX[1])*bc)
      if(u<-381.4){
        const across=abs(v-8.5)
        return abs(mod(u+381.4+1.56+1.605,3.21)-1.605)<1.24&&min(across,abs(across-3.21))<1.24?.107:.096
      }
      if(u<-379)return .096+(u+381.4)*.035
      if(u<=0) {
        const pitch=379/118
        const along=mod(u+379,pitch)
        const across=abs(v-8.5)
        if(abs(mod(u+379-.053+4*pitch,8*pitch)-4*pitch)<.042)return .197
        return abs(along-pitch*.5)<1.241&&min(across,abs(across-pitch))<1.241?.193:.18
      }
      for(let i=0;i<this.crossings.length;i++)if(contains(this.crossings[i],x,z))return .074
      return .056
    }
    if(x< -830&&westWalkway(x,z))return .074
    if(x< -530)return marketHeight(x,z)||youthHeight(x,z)
    const dx=x-libraryX[0],dz=z-libraryX[1]
    const u=dx*lc-dz*ls,v=dx*ls+dz*lc-15.4
    const r2=u*u+v*v
    if(r2<4.18*4.18)return r2<1.11*1.11?.1205:.1015
    let y=plazaHeight(u,v+15.4)
    next:for(let i=0;i<this.bands.length;i++) {
      const b=this.bands[i]
      if(x<b.l||x>b.r||z<b.top||z>b.bottom||!contains(b.rings[0],x,z))continue
      for(let j=1;j<b.rings.length;j++)if(contains(b.rings[j],x,z))continue next
      y=.092
      break
    }
    return y
  }
}

enum Joint {
  Body,Head,LeftThigh,LeftCalf,LeftShoe,RightThigh,RightCalf,RightShoe,
  LeftUpper,LeftLower,LeftHand,RightUpper,RightLower,RightHand,
  Cycle,Crank,Sunshade,Pelvis,RearWheel,FrontWheel,Count
}
enum Dye {
  Skin,Hair,Top,Trim,Jeans,Pack,Accent,Shoe,Sole,Metal,Rubber,Eye,Lip,Bike,Parasol,Count
}
const ink=Dye.Rubber,metal=Dye.Metal
type Section=[number,number,number,number,number?] // height, x centre, radii x,z, optional z centre
type Pattern={
  pos:Float32Array;norm:Float32Array;index:Uint16Array
  dye:Uint8Array;shade:Float32Array;joint:Uint8Array
}

/** A few reusable garment cuts and hair profiles, each made from elliptical
 * sections in joint space. No per-frame tessellation or normal reconstruction. */
class Tailor {
  private xyz:number[]=[]
  private faces:number[]=[]
  private joint:number[]=[]
  private dye:number[]=[]
  private shade:number[]=[]
  constructor(readonly lod:number){}
  get near(){return this.lod===2}
  get mid(){return this.lod!==0}
  private vertex(j:Joint,c:Dye,k:number,x:number,y:number,z:number) {
    this.xyz.push(x,y,z)
    this.joint.push(j)
    this.dye.push(c)
    this.shade.push(k)
  }
  loft(j:Joint,c:Dye,rows:Section[],n:number,k=1,flutes=0) {
    const start=this.joint.length,end=start+(rows.length-1)*n
    for(let i=0;i<rows.length;i++) {
      const [y,x,rx,rz,z=0]=rows[i]
      const shade=k*(.88+.12*i/(rows.length-1))
      for(let l=0;l<n;l++) {
        const t=tau*l/n
        // Tight fabric bows between the ribs, more at the rim than the hub.
        const span=flutes?(1-cos(t*flutes))*.5*rx:0
        this.vertex(j,c,shade*(1-.13*span),x+(rx-.082*span)*cos(t),y+.048*span,z+(rz-.082*span)*sin(t))
        if(i===0)continue
        const a=start+(i-1)*n+l,b=start+(i-1)*n+(l+1)%n
        this.faces.push(a,a+n,b+n,a,b+n,b)
      }
    }
    for(let i=1;i<n-1;i++)this.faces.push(start,start+i,start+i+1,end,end+i+1,end+i)
  }
  oval(j:Joint,c:Dye,x:number,y:number,z:number,rx:number,ry:number,rz:number,k=1,n=this.near?8:5) {
    this.loft(j,c,[[y-ry,x,rx*.34,rz*.34,z],[y,x,rx,rz,z],[y+ry,x,rx*.34,rz*.34,z]],n,k)
  }
  rod(j:Joint,c:Dye,a:Vec,b:Vec,r:number,k=1,n=5) {
    const start=this.xyz.length
    const dy=new T.Vector3().fromArray(b).sub(new T.Vector3().fromArray(a))
    const length=dy.length()
    dy.normalize()
    const dx=new T.Vector3(0,abs(dy.z)>.94?1:0,abs(dy.z)>.94?0:1).cross(dy).normalize()
    const dz=dx.clone().cross(dy)
    this.loft(j,c,[[0,0,r,r],[length,0,r,r]],n,k)
    for(let i=start;i<this.xyz.length;i+=3) {
      const x=this.xyz[i],y=this.xyz[i+1],z=this.xyz[i+2]
      this.xyz[i]=a[0]+x*dx.x+y*dy.x+z*dz.x
      this.xyz[i+1]=a[1]+x*dx.y+y*dy.y+z*dz.y
      this.xyz[i+2]=a[2]+x*dx.z+y*dy.z+z*dz.z
    }
  }
  ring(radius:number,thick:number,c:Dye,n=26,joint=Joint.Cycle,sides=5) {
    const base=this.joint.length
    for(let i=0;i<n;i++)for(let j=0;j<sides;j++) {
      const t=i*tau/n,angle=tau*j/sides,r=radius+thick*cos(angle)
      this.vertex(joint,c,1,r*cos(t),r*sin(t),thick*sin(angle))
      const a=base+sides*i,b=base+sides*((i+1)%n),k=(j+1)%sides
      this.faces.push(a+j,b+j,b+k,a+j,b+k,a+k)
    }
  }
  finish(rider=false):Pattern {
    const pos=new Float32Array(this.xyz),index=new Uint16Array(this.faces)
    // A seated rider's jacket folds up over the lap, keeping the waist clear.
    for(let i=0;i<this.joint.length;i++)if(this.joint[i]===Joint.Body&&
      (this.dye[i]===Dye.Top||this.dye[i]===Dye.Trim)){
      const lift=.023+(rider?max(0,pos[3*i])*.54:0)
      pos[3*i+1]+=lift*clamp((.14-pos[3*i+1])/.16)
    }
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.BufferAttribute(pos,3))
    g.setIndex(new T.BufferAttribute(index,1))
    g.computeVertexNormals()
    return {pos,index,norm:g.attributes.normal.array as Float32Array,joint:new Uint8Array(this.joint),
      dye:new Uint8Array(this.dye),shade:new Float32Array(this.shade)}
  }
}


type Outfit={hair:number;short:boolean;bag:boolean;jacket:boolean}
const looks:Outfit[]=[
  {hair:0,short:true,bag:true,jacket:false},
  {hair:1,short:true,bag:false,jacket:false},
  {hair:2,short:false,bag:true,jacket:true},
  {hair:3,short:true,bag:true,jacket:false},
  {hair:4,short:false,bag:false,jacket:true},
  {hair:0,short:false,bag:true,jacket:false},
  {hair:2,short:true,bag:true,jacket:false},
  {hair:1,short:false,bag:true,jacket:true}
]

function head(f:Tailor,style:Outfit) {
  const j=Joint.Head,n=f.near?12:f.mid?7:5
  const h=style.hair,skin=Dye.Skin,hair=Dye.Hair
  if(!f.mid){
    f.loft(j,skin,[[.018,.029,.065,.071],[.155,.018,.094,.09]],n)
    f.loft(j,hair,[[.137,-.012,.096,.096],[.248,-.009,.084,.081]],n)
    return
  }
  f.loft(j,skin,[[.009,.047,.036,.041],[.033,.036,.065,.065],[.093,.023,.087,.081],
    [.142,.019,.089,.086],[.202,.007,.072,.073]],n)
  // Sloping fringe and a lower contour behind the ears.
  f.loft(j,hair,[[.036,-.041,.046,.064],[.115,-.026,.076,.092],
    [.168,.002,.108,.103],[.224,-.003,.091,.088],[.259,-.002,.04,.039]],n)
  if(h===1||h===4) {
    f.loft(j,hair,[[h===1?-.085:-.009,-.078,.043,.104],
      [.03,-.067,.063,.106],[.135,-.046,.061,.097]],n)
  }
  if(h===2) {
    f.oval(j,hair,-.105,.173,0,.046,.056,.05)
    f.loft(j,hair,[[-.094,-.17,.019,.024],[.058,-.153,.044,.048],[.165,-.126,.03,.036]],n)
    if(f.near)f.oval(j,Dye.Accent,-.126,.16,0,.035,.018,.041)
  }
  if(h===3) {
    f.loft(j,Dye.Pack,[[.167,.006,.117,.11],[.219,.006,.102,.097],[.272,-.002,.045,.046]],n)
    f.oval(j,Dye.Pack,.118,.166,0,.079,.011,.088,1.1)
  }
  if(h===4)f.oval(j,hair,-.067,.241,0,.069,.061,.066)
  if(!f.near)return
  // Small stylised features. No portrait textures.
  f.loft(j,skin,[[.073,.106,.008,.014],[.083,.109,.011,.012],[.124,.104,.004,.006]],7,1.03)
  f.oval(j,Dye.Lip,.101,.053,0,.005,.0037,.017)
  for(const side of [-1,1]) {
    const z=.034*side
    f.oval(j,Dye.Eye,.103,.115,z,.005,.0056,.0095,1,6)
    f.rod(j,hair,[.105,.132,z-.012],[.101,.134,z+.012],.0032)
    if(h===1||h===4) f.oval(j,hair,.021,.059,side*.079,.043,.095,.018)
    else f.oval(j,skin,-.012,.096,side*.082,.017,.025,.011)
    if(h!==3) {
      f.oval(j,hair,.067,.167,side*.048,.043,side>0?.037:.025,.041)
      f.oval(j,hair,-.014,.143,.083*side,.045,.046,.015)
    }
  }
}

function torso(f:Tailor,style:Outfit) {
  const j=Joint.Body,n=f.near?12:f.mid?7:5
  const width=style.hair===1||style.hair===2?.163:.182
  if(!f.mid) {
    f.loft(j,Dye.Top,[[-.022,0,.128,.165],[.432,0,.127,.202],[.523,0,.086,.101]],n)
    if(style.bag)f.loft(j,Dye.Pack,[[.018,-.16,.065,.13],[.393,-.151,.067,.129]],n)
    return
  }
  f.loft(j,Dye.Top,[[-.036,.003,.123,width+.012],[.017,.002,.136,width+.014],
    [.145,-.003,.117,width-.015],[.314,.004,.134,width-.006],
    [.425,0,.124,width+.015],[.478,-.008,.101,width+.012],[.515,-.013,.084,.089]],n)
  f.loft(j,Dye.Skin,[[.473,.012,.058,.065],[.601,.027,.048,.052]],n,.91)
  f.loft(j,Dye.Trim,[[.486,.002,.087,.096],[.531,-.009,.071,.073]],n)
  if(style.bag) {
    f.loft(j,Dye.Pack,[[.01,-.172,.065,.103],[.054,-.179,.093,.136],
      [.33,-.17,.082,.137],[.416,-.154,.064,.099],[.438,-.136,.046,.073]],n)
    if(f.near){
      f.loft(j,Dye.Pack,[[.049,-.237,.039,.093],[.073,-.238,.059,.116],
        [.17,-.244,.054,.118],[.206,-.227,.033,.108]],10,1.15)
      f.rod(j,metal,[-.289,.17,-.08],[-.289,.17,.08],.004)
      f.rod(j,Dye.Accent,[-.256,.306,-.023],[-.256,.306,.023],.013)
      f.rod(j,Dye.Pack,[-.158,.412,-.048],[-.161,.464,0],.012)
      f.rod(j,Dye.Pack,[-.161,.464,0],[-.158,.412,.048],.012)
    }
  }
  if(!f.near) {
    // Preserve both shoulder straps on approach. The short rods follow
    // the chest and converge below the armhole, just as in the close mesh.
    if(style.bag)for(const side of [-1,1]){
      const z=side*(width-.064)
      f.rod(j,Dye.Pack,[-.129,.377,z],[-.037,.499,z],.022,1,4)
      f.rod(j,Dye.Pack,[-.037,.499,z],[.091,.465,z*.89],.024,1,4)
      f.rod(j,Dye.Pack,[.091,.465,z*.89],[.129,.32,z*.81],.022,1,4)
      f.rod(j,Dye.Pack,[.129,.32,z*.81],[.1,.174,z*.92],.022,1,4)
      f.rod(j,Dye.Pack,[.1,.174,z*.92],[.012,.126,side*(width-.006)],.021,1,4)
    }
    return
  }
  for(const side of [-1,1]) {
    if(style.bag) {
      const z=side*(width-.064)
      f.rod(j,Dye.Pack,[-.141,.366,z],[-.046,.498,z],.02)
      f.rod(j,Dye.Pack,[-.046,.498,z],[.02,.51,z],.021)
      f.rod(j,Dye.Pack,[.019,.51,z],[.095,.461,z*.89],.021)
      f.rod(j,Dye.Pack,[.095,.463,z*.89],[.128,.322,z*.81],.021)
      f.rod(j,Dye.Pack,[.128,.323,z*.81],[.102,.179,z*.92],.02)
      f.rod(j,Dye.Pack,[.102,.181,z*.92],[.013,.121,side*(width-.006)],.019)
      f.rod(j,Dye.Pack,[.013,.121,side*(width-.006)],[-.134,.109,side*.121],.018)
      f.rod(j,metal,[.12,.26,z*.86],[.124,.283,z*.84],.022,1,4)
    }
    if(style.jacket) {
      f.rod(j,Dye.Trim,[.121,.003,side*.012],[.123,.194,side*.013],.006)
      f.rod(j,Dye.Trim,[.123,.194,side*.013],[.138,.314,side*.015],.006)
      f.rod(j,Dye.Trim,[.138,.314,side*.015],[.077,.493,side*.047],.007)
      f.rod(j,Dye.Trim,[.119,.16,side*.054],[.077,.084,side*.134],.005)
    }
  }
  if(!style.jacket)f.rod(j,Dye.Trim,[.133,.355,.018],[.119,.352,.063],.009)
  f.loft(j,Dye.Top,[[-.039,.004,.128,width+.013],[-.007,.001,.134,width+.015]],n,.81)
}

const thigh=.446,calf=.433,shoulder=.31,forearm=.278
function limbs(f:Tailor,style:Outfit,bike:boolean) {
  const n=f.near?9:f.mid?6:4
  if(f.mid)f.loft(Joint.Pelvis,Dye.Jeans,[[-.126,-.012,.069,.097],[-.081,-.006,.097,.148],
    [-.024,-.006,.096,.149],[.027,.003,.084,.129]],n)
  for(let i=0;i<2;i++) {
    const upper=Joint.LeftUpper+i*3,lower=upper+1,hand=upper+2
    const leg=Joint.LeftThigh+i*3,shin=leg+1,shoe=leg+2
    const c=Dye.Jeans,shirt=Dye.Top,sleeve=style.short?Dye.Skin:shirt
    f.loft(leg,c,f.mid?[
      [-thigh-.034,0,.063,.064],[-thigh+.034,.006,.068,.067],
      [-.207,0,.089,.077],[-.128,-.003,.081,.068],[-.071,-.003,.064,.049],[.009,0,.041,.038]
    ]:[[-thigh-.025,0,.062,.064],[.055,0,.099,.089]],n)
    f.loft(shin,c,f.mid?[
      [-calf+.023,0,.055,.054],[-calf+.061,-.006,.056,.057],
      [-.144,-.012,.067,.061],[-.047,.001,.064,.062],[.028,0,.06,.06]
    ]:[[-calf+.037,0,.056,.055],[.021,0,.069,.067]],n,.97)
    if(f.mid) {
      f.loft(shin,c,[[-calf+.014,.001,.057,.06],[-calf+.049,.001,.06,.061]],n,.84)
      f.loft(shoe,Dye.Sole,[[-.078,.049,.125,.049],[-.054,.045,.133,.055]],n)
      f.loft(shoe,Dye.Shoe,[[-.053,.046,.132,.054],[-.023,.039,.125,.052],
        [.019,-.007,.074,.048],[.043,-.008,.058,.047]],n)
      if(f.near) {
        f.rod(shoe,Dye.Sole,[.105,-.014,-.034],[.105,-.014,.034],.004)
        f.rod(shoe,Dye.Sole,[.08,-.002,-.039],[.08,-.002,.039],.005)
        f.rod(shoe,Dye.Sole,[.045,.013,-.037],[.045,.013,.037],.005)
      }
    } else f.loft(shoe,Dye.Shoe,[[-.078,.04,.139,.058],[.026,.003,.078,.055]],n)
    if(f.mid&&style.short) {
      f.loft(upper,Dye.Skin,[[-shoulder-.025,0,.044,.045],[-.103,0,.058,.051]],n)
      f.loft(upper,shirt,[[-.198,.002,.069,.065],[-.047,.004,.073,.068],
        [.002,0,.066,.063],[.037,0,.05,.046],[.049,0,.023,.022]],n)
      if(f.near)f.loft(upper,Dye.Trim,[[-.207,.003,.069,.065],[-.191,.003,.07,.066]],n)
    } else if(f.mid) {
      f.loft(upper,shirt,[[-shoulder-.026,.003,.059,.055],[-.256,.003,.064,.058],
        [-.068,0,.071,.066],[.001,0,.067,.064],[.036,0,.05,.048],[.051,0,.021,.022]],n)
    } else f.loft(upper,shirt,[[-shoulder-.026,.003,.061,.055],[.042,0,.072,.065]],n)
    const r=style.short?.032:.049
    f.loft(lower,sleeve,f.mid?[
      [-forearm+.004,0,r,r*.94],[-.1,-.004,r+.013,r+.009],[.024,.002,r+.014,r+.01]
    ]:[[-forearm,0,r,r],[.022,0,.054,.05]],n)
    if(f.near&&!style.short)f.loft(lower,Dye.Trim,[[-forearm+.003,0,.047,.046],[-forearm+.049,0,.052,.05]],n)
    if(f.mid) {
      if(bike)f.oval(hand,Dye.Skin,0,-.008,0,.037,.045,.027)
      else f.loft(hand,Dye.Skin,[[-.119,.006,.019,.012],[-.102,.003,.033,.018],
        [-.048,0,.039,.026],[-.016,0,.031,.027],[.018,0,.03,.026]],n)
      if(f.near)f.oval(hand,Dye.Skin,.027,-.038,i===0?.017:-.017,.013,.035,.013)
    }
  }
}


const wheelR=.331, wheelBase=1.053, axle=wheelBase/2
const crankX=-.026,crankY=.293,pedalR=.162
const gripX=.385,gripY=1.102,gripZ=.237
function bicycle(f:Tailor) {
  const j=Joint.Cycle,c=Dye.Bike
  const rear:Vec=[-axle,wheelR,0],front:Vec=[axle,wheelR,0]
  const bb:Vec=[crankX,crankY,0],join:Vec=[-.145,.747,0]
  const fork:Vec=[.419,.705,0],stem:Vec=[.363,.927,0]
  const tube=(a:Vec,b:Vec,r:number,dye=c)=>f.rod(j,dye,a,b,r,1,f.mid?6:4)
  tube(bb,join,.024)
  tube([-.048,.394,0],fork,.031)
  tube(fork,stem,.032)
  tube(stem,[gripX,gripY,0],.016,metal)
  tube(join,[-.179,.863,0],.019,metal)
  tube([gripX,gripY,-gripZ],[gripX,gripY,gripZ],.014,metal)
  f.oval(j,ink,-.148,.87,0,.129,.032,.083)
  if(!f.mid) {
    tube(rear,join,.018)
    tube(rear,bb,.026)
    tube(fork,front,.021)
    for(const wheel of [Joint.RearWheel,Joint.FrontWheel])f.ring(.299,.032,ink,14,wheel,3)
    return
  }
  for(const d of [-1,1]) {
    const z=d*.057
    tube([rear[0],wheelR,z],join,.012)
    tube([rear[0],wheelR,z],[bb[0],bb[1],d*.034],.013)
    tube([front[0],wheelR,z],[fork[0],fork[1],d*.018],.016)
    tube([gripX,gripY,d*.178],[gripX,gripY,d*.291],.021,ink)
  }
  f.oval(j,metal,crankX,crankY,.071,.098,.098,.015,.72)
  f.oval(j,ink,-axle,wheelR,.07,.051,.051,.016)
  for(const d of [-1,1])tube([crankX,crankY+d*.087,.072],[-axle,wheelR+d*.048,.072],.006,ink)
  const k=Joint.Crank
  for(const d of [-1,1]) {
    f.rod(k,metal,[0,0,d*.082],[d*pedalR,0,d*.089],.012)
    f.rod(k,ink,[d*pedalR,0,d*.087],[d*pedalR,0,d*.172],.012)
  }
  if(!f.near)return
  // Shallow, open wire basket over the front wheel.
  const frame=metal
  for(const z of [-.144,.144]) {
    tube([.418,.83,z],[.704,.83,z],.008,ink)
    tube([.397,1.031,z],[.757,1.031,z],.01,ink)
    tube([.447,.829,z],[.419,.729,0],.008,frame)
    for(let k=0;k<=5;k++){
      const i=k/5
      tube([.418+.286*i,.83,z],[.397+.36*i,1.031,z],.004,ink)
    }
  }
  for(const d of [-1,1]) {
    const x=d<0?.397:.757
    tube([x,1.031,-.144],[x,1.031,.144],.009,ink)
    for(let i=-2;i<=2;i++)
      tube([d<0?.418:.704,.83,i*.047],[x,1.031,i*.047],.004,ink)
  }
  for(let i=0;i<6;i++)tube([.421+i*.056,.827,-.144],[.421+i*.056,.827,.144],.005,ink)
  tube([-.625,.719,-.09],[-.31,.719,-.09],.009,metal)
  tube([-.625,.719,.09],[-.31,.719,.09],.009,metal)
  for(const z of [-.09,.09])tube([-.606,.719,z],[-axle,wheelR,z*.68],.009,metal)
  for(let i=0;i<5;i++)tube([-.625+i*.079,.719,-.09],[-.625+i*.079,.719,.09],.008,metal)
  tube([-.31,.719,0],join,.009,metal)
  f.oval(j,Dye.Lip,-.638,.716,0,.019,.03,.045,1.2)
  f.oval(j,Dye.Sole,.467,.778,0,.041,.039,.034)
}

const pairCover={radius:.823,lip:.887,rise:.255}
const singleCover={radius:.503,lip:.782,rise:.226}
function umbrella(f:Tailor,shared:boolean) {
  const j=Joint.Sunshade,c=Dye.Parasol
  const {radius,lip,rise}=shared?pairCover:singleCover
  const y=lip+rise,mid=lip+.75*rise,w=radius*.574
  f.rod(j,metal,[0,-.11,0],[0,y+.024,0],.0085)
  // Start underneath the crown, follow its concave underside to the tips
  // and fold back to the top. A closed, flat bottom would cover the ribs.
  f.loft(j,c,[[y-.016,0,.031,.031],[mid-.012,0,w,w],[lip-.005,0,radius-.007,radius-.007],
    [lip,0,radius,radius],[lip+.049,0,.97*radius,.97*radius],[mid,0,w,w],[y,0,.031,.031]],f.near?40:f.mid?20:10,1,10)
  if(!f.near)return
  f.rod(j,ink,[0,y-.012,0],[0,y+.041,0],.013)
  f.rod(j,ink,[0,-.108,0],[0,.014,0],.018)
  f.oval(j,Dye.Skin,.004,.009,-.018,.022,.022,.014)
  for(let i=0;i<10;i++){
    const x=radius*cos(i*tau/10),z=radius*sin(i*tau/10)
    f.rod(j,metal,[x*.974,lip+.009,z*.974],[x*1.012,lip-.005,z*1.012],.006,.79,4)
    f.rod(j,c,[x,lip,z],[x*.574,mid+.003,z*.574],.004,.75)
    f.rod(j,c,[x*.574,mid+.003,z*.574],[0,y+.005,0],.004,.75)
    if(shared)f.rod(j,metal,[0,lip-.074,0],[x*.57,mid-.022,z*.57],.004,.64,3)
  }
}

type Patterns=[Pattern,Pattern,Pattern]
function pattern(style:Outfit,ride:boolean):Patterns {
  const cut=(lod:number)=>{
    const f=new Tailor(lod)
    head(f,style)
    torso(f,style)
    limbs(f,style,ride)
    if(ride)bicycle(f)
    return f.finish(ride)
  }
  return [cut(0),cut(1),cut(2)]
}
function shadePattern(lod:number,shared=false){
  const f=new Tailor(lod)
  umbrella(f,shared)
  return f.finish()
}

const shirts=[0x42688b,0xebe8df,0x364759,0xb55245,0x729488,0xe9dbbf,0x97afbe,
  0xb8866f,0xdcb454,0x576b70,0x373944,0xaa7794,0xcdcfcd,0x749fbe,0xb9cbb4]
const canvas=[0x243443,0x303439,0xa98c64,0x7e4237,0x484846,0x425d4c,0x315e8d]
const denim=[0x424a56,0x8195a7,0x30323b,0x3f5b7b,0x756c62,0x364962,0xc4b9a7]
const shares=[0xf1b42f,0x66aeb7,0x3c7191,0xe8bd56,0x7eaf91]
const parasols=[0xe5d8c5,0xe0adb3,0x404966,0x719bb3,0x74536a]

function palette(rng:()=>number,seq:number) {
  const pick=(a:number[])=>a[Math.floor(a.length*rng())]
  const colors=[
    pick([0xc48e6a,0xe0ad86,0xedc3a1,0xdeac88,0xd9a07d,0xe7b990]),
    pick([0x251f20,0x302422,0x48352b,0x1f1e24,0x292628]),
    pick(shirts),pick([0xf1e9d9,0x444754,0xbfc5c3,0x5a625f]),pick(denim),pick(canvas),
    pick(shirts),pick([0xdddcd6,0x373b43,0x454344,0x765443,0xe6e3d7]),
    0xf5eee2,0xb1b8b7,0x282d31,0x302621,0x9e534d,shares[seq%shares.length],pick(parasols)
  ]
  const v=new Float32Array(3*Dye.Count)
  colors.forEach((c,i)=>new T.Color(c).toArray(v,i*3))
  return v
}
type Student={
  course:Course;ride:boolean;offset:number;lead:number;scale:number
  phase:number;stride:number;tempo:number;glance:number;shade:number
  color:Float32Array;patterns:Patterns;optional:boolean
}

/** Ease into each bicycle turn and recover speed on the straights.
 * Integrate by distance, so pedalling, wheel rotation and travel never drift. */
function position(at:Location,a:Student,t:number) {
  const p=a.course
  let d=a.lead+t*p.speed+(a.ride?1.21:.41)*sin(.231*t+a.tempo)
  if(a.ride) {
    // Keep the whole slowdown continuous across the seam after each turn.
    // A modulo at the start of the straight used to skip the acceleration.
    const half=p.lap*.5,apex=p.length+PI*p.radius*.5
    const centre=mod(d-apex+half*.5,half)-half*.5
    const reach=min(p.bridge?18:34,half*.5)
    if(abs(centre)<reach) {
      const k=centre/reach
      d-=centre*(p.bridge?.498:.21)*(1-k*k)**3
    }
  }
  follow(at,p,d,a.offset)
}

function bank(a:Student,at:Location) {
  return -min(.115,at.turn*(a.course.bridge?.038:.089)*a.course.speed*a.course.speed)
}

/** Keep a whole number of strides per lap. Choose the nearest cadence that
 * puts both crossings of the raised east edge midway between two footfalls.
 * This avoids landing with just the heel or the toe on the upper surface. */
function bridgeCadence(a:Student) {
  const p=a.course,r=p.radius+a.offset
  const lap=2*p.length+tau*r
  const nominal=Math.round(lap/a.stride),eastSpan=2*(p.start+p.length)+PI*r
  let best=Infinity,shift=0
  for(let i=-19;i<=19;i++){
    const stride=lap/(nominal+i)
    const error=mod(eastSpan/stride+.25,.5)-.25
    const cost=abs(error)+.003*abs(i)
    if(cost>=best)continue
    best=cost
    shift=error*.5
    a.stride=stride
  }
  a.phase=mod(.0195+p.start/a.stride-shift+(a.phase<.5?0:.5),1)
}

// SCU 34851: one line of students near the entrance, another crossing
// the plaza. Stay parallel to the path by the bridge-end flower beds.
const crossing=(radius:number,speed:number)=>
  footway(bridgeX,bridgeAngle-PI/2,-47.25,4,-66.4,radius,speed)
const qimingRoutes=[
  // Complete the turn west of the raised lawn at the yellow end wall.
  footway(qimingFrame.q(0,0),qimingYaw,8.72,25.42,6.59,2.78,1.22),
  crossing(2.08,1.39),crossing(4.45,3.24),
  // The earlier square walk now turns between the library and the
  // arcade group. Keep each lap length and the order of the students.
  footway(bridgeX,bridgeAngle-PI/2,-44.35,7.15,-32.3,5.64,1.32)
]

// SCU 35570: a sparse group in the lane, and someone crossing above.
const avenue=footway(walkPoint(0,0),walkYaw,17,155,5.1,.872,1.23)
function schoolLink(data:Campus,k:'B'|'C'|'D'){
  const id={B:'w604436543',C:'w604436542',D:'w604436541'}[k]
  const b=data.buildings.find(b=>b.id===id)
  if(!b)return
  const link=linkPlan(b.plan[0],k)
  const a=link.q(0,0),c=link.q(0,link.span)
  const yaw=Math.atan2(a[1]-c[1],c[0]-a[0])
  const course=footway(a,yaw,2.31,link.span-2.43,0,.807,k==='B'?1.21:k==='C'?1.19:1.28)
  course.deck=deckY
  return course
}
function visitors(data:Campus) {
  const people:Student[]=[],walk:Patterns[]=[],cycles:Patterns[]=[]
  const rand=seeded(170235705)
  let cycleId=0
  // Hand-spaced group positions preserve quiet stretches between clusters.
  // A negative station denotes a pair travelling side by side.
  function add(p:Course,stations:number[],ride=false,thin?:number[]){
    for(let i=0;i<stations.length;i++) {
      const token=stations[i],pair=token<0,tee=rand()*tau,lead=p.length+abs(token)-p.lap*.5
      // Keep a walking pair in the foreground of both standard approaches.
      const optional=thin?thin.includes(i):ride?i%3===2:i%3===1&&token!==-388
      for(let peer=0;peer<=(pair?1:0);peer++) {
        const style=ride?[0,2,3,5][cycleId%4]:Math.floor(rand()*looks.length)
        const scale=.931+.132*rand()
        const cache=ride?cycles:walk
        const shade=pair||ride?0:rand()
        people.push({course:p,ride,offset:pair?(peer?.435:-.435):.64*(rand()-.5)*(ride?.12:1),
          lead:lead+(pair?(peer?.108:-.108):0),scale,
          phase:rand(),stride:(1.24+.129*rand())*scale,tempo:tee,glance:pair?(peer?-1:1):0,
          shade,color:palette(rand,ride&&!p.bridge?0:cycleId),
          patterns:cache[style]??=pattern(looks[style],ride),optional})
        if(ride)cycleId++
      }
    }
  }
  const walkers:Course[]=[]
  for(const north of [false,true]) {
    const v=north?-8.61:8.09
    const route=(radius:number,speed:number)=>footway(bridgeX,bridgeAngle,-392,2.13,v,radius,speed,true)
    const lane=route(north?1.88:1.77,north?1.28:1.36)
    walkers.push(lane)
    add(lane,north?
      [-14,51,103,-162,194,258,-298,348,376,-409,455,513,-565,625,717,-772]:
      [22,-87,129,196,-241,305,347,-388,426,489,-534,607,654,-706,748,-791])
    add(route(north?3.42:3.11,north?3.57:3.86),north?[53,339,578]:[167,423,694],true)
  }
  // The library steps and medallion use a different local axis to the bridge.
  const court=(r:number,velocity:number)=>footway(libraryX,libraryAngle,-20.1,15.2,18.49,r,velocity)
  add(court(6.65,1.21),[3,-16,28,40,-58,72,87,-103],false,[2,4,5,7])
  add(court(10.11,3.08),[25],true)
  add(qimingRoutes[3],[2,18,-36,59,84,-108,130])
  // From the steps out to the bridge, along both sides of the flagpole.
  // Keep the older paths first so their clothing and timing stay unchanged.
  add(footway(diningCenter,diningYaw-PI/2,33,95,0,4.65,1.31),[2,-17,36,54,-70,89,113,-133],false,[2,4,6])
  // Riders round the outside of the second row.
  add(qimingRoutes[0],[3,-8,14,19,-25,32,-38,44],false,[2,3,6])
  add(qimingRoutes[1],[-10,21,31,-48,59,69,-78,89,103,116],false,[1,2,5,6,9])
  add(qimingRoutes[2],[14,65,108],true)
  add(marketRoute,[8,-32,62,91,125,154,185,-210,238],false,[0,3,5,8])
  add(avenue,[39.23,137,148],false,[1])
  for(const k of ['C','B','D'] as const){
    const p=schoolLink(data,k)
    if(!p)continue
    add(p,[k==='C'?27.64:k==='B'?18.05:13.4],false,k==='C'?[]:[0])
    const a=people[people.length-1]
    a.shade=0
    a.offset*=.26
  }
  // The old courtyard view has one walker near the blue door, a
  // group in the middle distance and a quieter northern crossing.
  const start=people.length
  add(gardenPath,[22,-25.6,30,-39.7,42.7,67,74,90,-97.5,101.7,109.1,121.9],false,[2,3,4,6,8,10])
  // Here the route is mirrored. Keep the umbrella carrier on the left.
  for(const a of people.slice(start))if(a.glance)a.offset=-a.offset
  // Keep the pale foreground coat and two warm accents of the street
  // view. Other clothing and faces use the ordinary synthetic palette.
  const top=(a:Student,colour:number)=>{
    new T.Color(colour).toArray(a.color,3*Dye.Top)
    a.shade=.47
  }
  const near=people[people.length-1]
  top(people[start],0xb93437)
  top(people[people.length-2],0xd67b40)
  top(near,0xe9e9df)
  near.offset=.54
  new T.Color(0x968f85).toArray(near.color,3*Dye.Jeans)
  // Append after the West lane outfits to preserve the older seeded casts.
  add(eastCourt,[-11.4,27.3,44.8,65.3,-87.1,99.9],false,[1,4,5])
  // SCU 1700 and 35705 show small clusters on both bridge approaches.
  // Append last to preserve every earlier outfit, stride and cycle phase.
  // Station 422 keeps the passing cyclist in view on narrow screens.
  add(walkers[0],[66,-75,184,272,-315,356,-373,422,-445,458,662,732],false,[0,1,4,6,8,10,11])
  add(walkers[1],[28,77,-121,187,-246,338,-357,367,-429,465,488,683],false,[0,2,4,5,7,8,10,11])
  for(const a of people)if(a.course.bridge&&!a.ride)bridgeCadence(a)
  return people
}


/** One joint transform per rigid panel. The origin of each limb is its
 * proximal joint. Lengths and target coordinates below use a 1.73 m student. */
class Pose {
  readonly bones=Array.from({length:Joint.Count},()=>new T.Matrix4())
  readonly root=new T.Matrix4()
  private readonly local=new T.Matrix4()
  private readonly angles=new T.Euler()
  scale=1
  reset(at:Location,height:number,scale:number,pitch=0,lean=0) {
    this.scale=scale
    this.angles.set(lean,-Math.atan2(at.s,at.c),pitch,'YXZ')
    this.root.makeRotationFromEuler(this.angles).setPosition(at.x,height,at.z)
  }
  place(j:Joint,x:number,y:number,z:number,pitch=0,yaw=0,roll=0) {
    const s=this.scale
    this.local.makeRotationFromEuler(this.angles.set(roll,-yaw,pitch,'YXZ')).setPosition(x*s,y*s,z*s)
    this.bones[j].multiplyMatrices(this.root,this.local)
  }
  private readonly closedHand=new T.Vector3(1.11,.59,1.22)
  // A raised umbrella needs a low elbow. Solve on the circle where the
  // shoulder and wrist spheres intersect, choosing a downward pole with
  // a small outward component to clear the jacket.
  hold(x:number,y:number,z:number,h:number,side:number){
    const wx=.258,wy=h-.017,wz=side
    const dx=wx-x,dy=wy-y,dz=wz-z
    const d=hypot(dx,dy,dz),u=dx/d,v=dy/d,w=dz/d
    const a=(shoulder*shoulder-forearm*forearm+d*d)/(2*d)
    const dot=-v+.21*w
    const b=sqrt(max(0,shoulder*shoulder-a*a)/(1+.21*.21-dot*dot))
    const along=a-dot*b
    const ex=x+along*u,ey=y+along*v-b,ez=z+along*w+.21*b
    this.place(Joint.RightUpper,x,y,z,Math.asin(clamp((ex-x)/shoulder,-1,1)),0,Math.atan2(z-ez,y-ey))
    this.place(Joint.RightLower,ex,ey,ez,Math.asin(clamp((wx-ex)/forearm,-1,1)),0,Math.atan2(ez-wz,ey-wy))
    this.place(Joint.RightHand,wx,wy,wz,2.032)
    this.bones[Joint.RightHand].scale(this.closedHand)
  }
  // Solve a two-link chain in the vertical plane through the target. The
  // elbow bends towards the back and the knee towards the front.
  reach(j:Joint,x:number,y:number,z:number,tx:number,ty:number,tz:number,leg:boolean) {
    const a=leg?thigh:shoulder,b=leg?calf:forearm
    const dx=tx-x,dy=ty-y,dz=tz-z
    const d=clamp(hypot(dx,dy,dz),abs(a-b)+.0001,a+b-.0001)
    const q=leg?1:-1
    const roll=Math.atan2(-dz,-dy),base=Math.atan2(dx,hypot(dy,dz))
    const first=base+q*Math.acos(clamp((a*a+d*d-b*b)/(2*a*d),-1,1))
    const second=base-q*Math.acos(clamp((b*b+d*d-a*a)/(2*b*d),-1,1))
    this.place(j,x,y,z,first,0,roll)
    const forward=a*sin(first),down=a*cos(first)
    this.place(j+1,x+forward,y-down*cos(roll),z-down*sin(roll),second,0,roll)
    this.place(j+2,tx,ty,tz,leg?0:second)
  }
}

/** All visible clothes and bodies share one draw. Buffers are reused after
 * each frame. Updates stop at the last live index, including on software GL. */
class Figures {
  private readonly capacity=65532
  private readonly positions=new T.BufferAttribute(new Float32Array(3*this.capacity),3)
  private readonly normals=new T.BufferAttribute(new Float32Array(3*this.capacity),3)
  private readonly colors=new T.BufferAttribute(new Float32Array(3*this.capacity),3)
  private readonly indices=new T.BufferAttribute(new Uint16Array(6*this.capacity),1)
  private readonly geo=new T.BufferGeometry()
  readonly mesh:T.Mesh
  count=0
  elements=0
  constructor(m:T.Material){
    this.geo.setAttribute('position',this.positions.setUsage(T.DynamicDrawUsage))
    this.geo.setAttribute('normal',this.normals.setUsage(T.DynamicDrawUsage))
    this.geo.setAttribute('color',this.colors.setUsage(T.DynamicDrawUsage))
    this.geo.setIndex(this.indices.setUsage(T.DynamicDrawUsage))
    this.geo.setDrawRange(0,0)
    this.mesh=new T.Mesh(this.geo,m)
    this.mesh.name='行人与骑行者'
    this.mesh.receiveShadow=true
    this.mesh.frustumCulled=false
  }
  fits(form:Pattern,reserve:number){return this.count+form.joint.length+reserve<this.capacity}
  append(form:Pattern,palette:Float32Array,pose:Pose) {
    const p=this.positions.array,n=this.normals.array,c=this.colors.array,f=this.indices.array
    const V=form.pos,N=form.norm,K=form.shade,S=pose.scale
    const offset=this.count
    for(let i=0,j=0;i<form.joint.length;i++,j+=3) {
      const m=pose.bones[form.joint[i]].elements
      const x=V[j]*S,y=V[j+1]*S,z=V[j+2]*S
      const a=N[j],b=N[j+1],e=N[j+2]
      const k=j+offset*3,dye=form.dye[i]*3
      p[k]=m[0]*x+m[4]*y+m[8]*z+m[12]
      p[k+1]=m[1]*x+m[5]*y+m[9]*z+m[13]
      p[k+2]=m[2]*x+m[6]*y+m[10]*z+m[14]
      n[k]=m[0]*a+m[4]*b+m[8]*e
      n[k+1]=m[1]*a+m[5]*b+m[9]*e
      n[k+2]=m[2]*a+m[6]*b+m[10]*e
      c[k]=K[i]*palette[dye]
      c[k+1]=K[i]*palette[dye+1]
      c[k+2]=K[i]*palette[dye+2]
    }
    for(let i=0;i<form.index.length;i++)f[this.elements+i]=offset+form.index[i]
    this.count+=form.joint.length
    this.elements+=form.index.length
  }
  finish() {
    this.mesh.visible=this.count>0
    this.geo.setDrawRange(0,this.elements)
    if(!this.count)return
    update(this.positions,3*this.count)
    update(this.normals,3*this.count)
    update(this.colors,3*this.count)
    update(this.indices,this.elements)
  }
}

function update(b:T.BufferAttribute,n:number) {
  b.clearUpdateRanges()
  b.addUpdateRange(0,n)
  b.needsUpdate=true
}

function wheels(material:T.Material,count:number) {
  const f=new Tailor(1),j=Joint.Cycle
  f.ring(wheelR-.022,.022,ink)
  f.ring(wheelR-.046,.009,metal)
  f.rod(j,metal,[0,0,-.068],[0,0,.068],.023,1,7)
  for(let i=0;i<12;i++) {
    const t=i*PI/6
    f.rod(j,metal,[0,0,i%2?.031:-.031],[.286*cos(t),.286*sin(t),0],.0028,.91,3)
  }
  f.rod(j,Dye.Accent,[.189,0,0],[.242,0,0],.012)
  const form=f.finish(),g=new T.BufferGeometry()
  g.setAttribute('position',new T.BufferAttribute(form.pos,3))
  g.setAttribute('normal',new T.BufferAttribute(form.norm,3))
  g.setIndex(new T.BufferAttribute(form.index,1))
  const color=new Float32Array(form.dye.length*3)
  const rgb=new T.Color()
  for(let i=0;i<form.dye.length;i++)
    rgb.setHex(form.dye[i]===ink?0x282b2b:form.dye[i]===metal?0xb2babe:0xedaa42).toArray(color,3*i)
  g.setAttribute('color',new T.BufferAttribute(color,3))
  const mesh=new T.InstancedMesh(g,material,count)
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  mesh.name='自行车轮组'
  mesh.count=0
  mesh.receiveShadow=true
  mesh.frustumCulled=false
  return mesh
}

function shadowPatches(count:number) {
  // A fading ellipse in linear alpha. No image asset or canvas is required.
  const size=48,rgba=new Uint8Array(4*size*size)
  for(let j=0;j<size;j++)for(let i=0;i<size;i++){
    const u=(i+.5)*2/size-1,v=(j+.5)*2/size-1
    const a=clamp(1-u*u-v*v),p=(i+j*size)*4
    rgba[p]=rgba[p+1]=rgba[p+2]=255
    rgba[p+3]=Math.round(237*a*a)
  }
  const tex=new T.DataTexture(rgba,size,size,T.RGBAFormat)
  tex.minFilter=tex.magFilter=T.LinearFilter
  tex.needsUpdate=true
  const material=new T.MeshBasicMaterial({
    map:tex,color:0x201825,transparent:true,opacity:.33,depthWrite:false,
    polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2
  })
  const mesh=new T.InstancedMesh(new T.PlaneGeometry(1,1).rotateX(-PI/2),material,count*3)
  mesh.name='鞋底与轮胎接触阴影'
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  mesh.count=0
  mesh.frustumCulled=false
  return mesh
}


type Foot={x:number;y:number;z:number;tilt:number;yaw:number;lift:number;h:number;u:number;v:number;support:number}
const foot=():Foot=>({x:0,y:0,z:0,tilt:0,yaw:0,lift:0,h:0,u:0,v:0,support:0})
// Sample the actual sole at the matching geometric resolution. In particular,
// one side of a shoe can be on a slightly raised strip of the plaza paving.
const soles=[4,6,9].map((n,lod)=>Array.from({length:n},(_,i):Point=>[
  (lod?.049:.04)+(lod?.125:.139)*cos(tau*i/n),(lod?.049:.058)*sin(tau*i/n)
]))

/** Animated visitors for the pedestrian bridge, plazas and shopping street.
 * t is elapsed scene time in seconds. Playback can resume at any time without
 * accumulating an integration error, even after a camera or quality change. */
export class Visitors {
  readonly root=new T.Group()
  private readonly people:Student[]
  private readonly figures:Figures
  private readonly tyres:ReturnType<typeof wheels>
  private light?:VisitorShade
  get sunPatches(){return this.light?.count??0}
  releaseShade(){this.light?.release()}
  drawShade(renderer:T.WebGLRenderer,camera:T.Camera){this.light?.draw(renderer,camera)}
  private readonly contacts:ReturnType<typeof shadowPatches>
  private readonly covers=[shadePattern(0),shadePattern(1),shadePattern(2)]
  private readonly twinCovers=[shadePattern(0,true),shadePattern(1,true),shadePattern(2,true)]
  private nearest=Infinity
  private readonly mirrorFoot={scene:new T.Scene(),height:.079}
  private readonly movingMaterial=new T.MeshBasicMaterial({vertexColors:true,color:0xa4acb4})
  private readonly reflectedWheels:T.InstancedMesh
  private motionRange=52
  get nearby(){return this.nearest<this.motionRange*this.motionRange}
  get reflection(){return this.nearest<64*64?this.mirrorFoot:undefined}
  private readonly pose=new Pose()
  private at=location()
  private readonly visible:{at:Location;id:number;d2:number;base:number;shade:boolean;pair:boolean}[]
  private readonly step=location()
  private readonly paving:Paving
  private readonly feet=[foot(),foot()]
  private readonly matrix=new T.Matrix4()
  private readonly turn=new T.Matrix4()
  private readonly size=new T.Vector3()
  private readonly view=new T.Frustum()
  private readonly centre=new T.Sphere(new T.Vector3(),1.65)
  constructor(private m:Materials,data:Campus){
    this.people=visitors(data)
    this.contacts=shadowPatches(this.people.length)
    this.visible=this.people.map(()=>({at:location(),id:0,d2:0,base:0,shade:false,pair:false}))
    this.paving=new Paving(data)
    const textile=new T.MeshStandardMaterial({vertexColors:true,roughness:.89,metalness:.02})
    textile.name='织物与皮肤'
    textile.userData.physicalArea='pedestrian'
    textile.onBeforeCompile=shader=>{
      campusShader(shader,m.env)
      shader.uniforms.lightField={value:m.groundMap}
      shader.fragmentShader='uniform sampler2D lightField;\n'+visitorLight+
        shader.fragmentShader.replace('#include <opaque_fragment>',`
          if(night>.001){
            vec3 face=inverseTransformDirection(normal,viewMatrix);
            vec2 panel=vCampusPos.xz/vec2(3072.,-2048.)+.5;
            outgoingLight+=night*walkLight(lightField,panel,face,diffuseColor.rgb);
          }
          #include <opaque_fragment>`)
    }
    this.figures=new Figures(textile)
    this.tyres=wheels(textile,2*this.people.filter(a=>a.ride).length)
    this.root.name='长桥、启明楼、知识广场、青春广场、商业街与东西园的同学'
    this.root.add(this.figures.mesh,this.tyres,this.contacts)
    // The camera enables layer 1. Exclude the moving extras from the cached
    // lake reflection and the static campus shadow map.
    this.root.traverse(o=>o.layers.set(1))
    // Share the dynamic geometry and wheel transforms. No second pose,
    // upload or pedestrian simulation for the rain-only reflection.
    const bodies=new T.Mesh(this.figures.mesh.geometry,this.movingMaterial)
    this.reflectedWheels=new T.InstancedMesh(this.tyres.geometry,this.movingMaterial,this.tyres.instanceMatrix.count)
    bodies.frustumCulled=this.reflectedWheels.frustumCulled=false
    this.reflectedWheels.instanceMatrix=this.tyres.instanceMatrix
    this.mirrorFoot.scene.add(bodies,this.reflectedWheels)
  }

  private shadow(x:number,z:number,y:number,c:number,s:number,length:number,width:number) {
    this.matrix.set(c*length,0,-s*width,x,0,1,0,y+.006,s*length,0,c*width,z,0,0,0,1)
    this.contacts.setMatrixAt(this.contacts.count++,this.matrix)
  }

  /** During stance, adding (stride * -phase) cancels all motion of the root.
   * Sampling the same route again at the footfall also locks the shoe on bends. */
  private footfall(a:Student,i:number,phase:number,lod:number) {
    const {at,step,paving}=this
    const k=i===0?-1:1,s=a.scale,f=this.feet[i]
    const p=mod(phase+i*.5,1)
    const q=clamp((p-.539)/.461)
    const relative=.2695-p+smooth(q)
    follow(step,a.course,at.distance+a.stride*relative,a.offset,true)
    const lift=sin(q*PI)
    const angle=.17*(1-smooth(clamp(p/.098)))-.31*smooth(clamp((p-.421)/.118))
      +.48*smooth(clamp((q-.16)/.65))
    const z=k*.088*s
    const u=step.x-z*step.s,v=step.z+z*step.c
    const {bridge:pb,deck}=a.course
    const h=deck??paving.height(u,v,pb)
    const dx=u-at.x,dz=v-at.z
    f.x=(at.c*dx+at.s*dz)/s
    f.z=(at.c*dz-at.s*dx)/s
    f.h=h
    f.u=u;f.v=v
    f.tilt=angle
    f.yaw=Math.atan2(at.c*step.s-at.s*step.c,at.c*step.c+at.s*step.s)+.058*k
    f.support=h
    let rise=0
    if(q>0&&deck===undefined) {
      // Interpolate between successive planted soles. On a step down, the
      // swing begins on the upper surface even after the foot clears its lip.
      const start=at.distance+a.stride*(.2695-p)
      follow(step,a.course,start,a.offset,true)
      const h0=paving.height(step.x-z*step.s,step.z+z*step.c,pb)
      follow(step,a.course,start+a.stride,a.offset,true)
      const h1=paving.height(step.x-z*step.s,step.z+z*step.c,pb)
      f.support=h0+(h1-h0)*smooth(q)
      rise=abs(h1-h0)
    }
    f.lift=(.108+.72*rise)*lift*lift+.014*lift
    const ca=cos(angle),sa=sin(angle),ct=cos(f.yaw),st=sin(f.yaw)
    const c=at.c*ct-at.s*st,b=at.s*ct+at.c*st
    const corners=soles[lod]
    let contact=0
    for(let j=0;j<corners.length;j++) {
      const x=corners[j][0],side=corners[j][1]*s
      const ahead=(ca*x+.078*sa)*s
      const height=deck??paving.height(u+c*ahead-b*side,v+b*ahead+c*side,pb)
      contact=max(contact,height/s+.078*ca-x*sa)
    }
    f.y=q>0?max(contact,f.support/s+.078*ca+f.lift):contact
  }

  private walk(a:Student,t:number,shade:boolean,lod:number) {
    const {pose,at}=this
    const s=a.scale,phase=mod(at.distance/a.stride+a.phase,1),cycle=tau*phase
    this.footfall(a,0,phase,lod)
    this.footfall(a,1,phase,lod)
    const balance=.5+.5*cos(cycle-.2695*tau)
    let ground=this.feet[0].support*balance+this.feet[1].support*(1-balance)
    if(a.course.bridge){
      const u=(at.x-bridgeX[0])*bc-(at.z-bridgeX[1])*bs
      if(abs(u)<.85)ground=min(ground,.056+.137*smooth(clamp((.197-u)/.884)))
    }
    pose.reset(at,ground,s)
    const sway=-.017*sin(cycle),swing=cos(cycle)
    let pelvis=.886-.016*cos(2*cycle)
    for(let i=0;i<2;i++) {
      const f=this.feet[i],k=i===0?-1:1
      f.y-=ground/s
      // Limit extension even when stepping over the abutment's small drop.
      const dx=f.x+k*.014*swing,dz=f.z-sway-.089*k
      pelvis=min(pelvis,f.y+sqrt(max(.01,(thigh+calf-.002)**2-dx*dx-dz*dz)))
    }
    const tilt=-.048+.011*sin(2*cycle),yaw=.104*swing
    pose.place(Joint.Body,0,pelvis,sway,tilt,yaw)
    pose.place(Joint.Pelvis,0,pelvis,sway,0,-.065*swing)
    const look=a.glance*(.126+.136*cos(.97*t+a.tempo))+.064*sin(.84*t+a.phase*11)
    pose.place(Joint.Head,.041,pelvis+.556,sway,.015*cos(2*cycle),look)
    // In a pair, the left-hand student holds one wider umbrella on the
    // inside. Allow for the other student's height even if the holder is
    // shorter and stepping down from the bridge abutment.
    const shared=shade&&a.glance===1
    const gripZ=shared?.362:.19
    const gripY=shared?max(pelvis+.285,2.044/s-.897):pelvis+.227
    if(shade)pose.place(Joint.Sunshade,.29,gripY,gripZ,shared?.125:.158,0,shared?.074:-.105)
    for(let i=0;i<2;i++) {
      const k=i===0?-1:1,f=this.feet[i]
      const leg=Joint.LeftThigh+i*3
      pose.reach(leg,-k*.014*swing,pelvis,sway+k*.089,f.x,f.y,f.z,true)
      pose.place(leg+2,f.x,f.y,f.z,f.tilt,f.yaw)
      if(lod&&f.lift<.071)
        this.shadow(f.u+.036*at.c,f.v+.036*at.s,f.h,at.c,at.s,.405*s,.209*s)
      const arm=Joint.LeftUpper+i*3
      const x=-.451*sin(tilt)-.184*yaw*k,y=pelvis+.446+.005*k*swing,z=sway+k*.187
      if(shade&&i===1) {
        pose.hold(x,y,z,gripY,gripZ)
        continue
      }
      const upper=-.162+.314*k*cos(cycle-.11)
      const lower=upper+.256+.091*k*swing
      pose.place(arm,x,y,z,upper,0,-.103*k)
      const ex=x+shoulder*sin(upper),ey=y-shoulder*cos(upper),ez=z+.031*k
      pose.place(arm+1,ex,ey,ez,lower,0,-.056*k)
      pose.place(arm+2,ex+forearm*sin(lower),ey-forearm*cos(lower),ez+.015*k,lower*.61)
    }
  }

  /** Height of the tangent under a turning tyre. Keep the analytical
   * abutment contact and the small tread grid on the bridge. */
  private contact(x:number,z:number,bridge:boolean,r:number,lean:number,offset:number) {
    const {c,s}=this.at
    if(bridge) {
      const u=(x-bridgeX[0])*bc-(z-bridgeX[1])*bs
      let floor=this.paving.height(x,z,true)
      if(u>0&&u<r)floor=max(floor,.18+sqrt(r*r-u*u)-r)
      for(let i=1;i<=6;i++){
        const a=r*sin(i*.082),rise=r*(1-cos(i*.082))
        floor=max(floor,this.paving.height(x-a*c,z-a*s,true)-rise,
          this.paving.height(x+a*c,z+a*s,true)-rise)
      }
      return floor
    }
    // Banking moves the two contact patches sideways by different amounts
    // when one wheel sits on a raised border. Measure along that tilted arc.
    const tilt=sin(lean),up=cos(lean)
    const sample=(ahead:number,rise:number)=>{
      const shift=(offset+rise)*tilt
      return this.paving.height(x+ahead*c-shift*s,z+ahead*s+shift*c,false)
    }
    let floor=sample(0,0)
    for(let sign=-1;sign<=1;sign+=2)for(let i=1;i<=6;i++){
      const a=r*sin(i*.082),rise=r*(1-cos(i*.082))
      const top=sample(sign*a,rise)
      if(top<=floor)continue
      // Only subdivide a band edge. Even if this sample clears the
      // paving, the previous interval can still cut through the lip.
      const previous=(i-1)*.082
      if(top-r*(1-cos(previous))*up<=floor)continue
      let lo=r*sin(previous),hi=a
      for(let j=0;j<7;j++){
        const mid=.5*(lo+hi)
        if(sample(sign*mid,r-sqrt(r*r-mid*mid))>=top)hi=mid
        else lo=mid
      }
      floor=max(floor,top-(r-sqrt(r*r-hi*hi))*up)
    }
    return floor
  }

  private ride(a:Student,t:number,lod:number) {
    const {at,pose}=this
    const s=a.scale,ax=axle*s,r=wheelR*s,bridge=a.course.bridge
    const lean=bank(a,at)
    let pitch=0,rear=0,front=0
    for(let i=0;i<(bridge?2:3);i++) {
      const reach=ax*cos(pitch),offset=r*(cos(pitch)-1),rise=ax*sin(pitch)
      rear=this.contact(at.x-reach*at.c,at.z-reach*at.s,bridge,r,lean,offset-rise)
      front=this.contact(at.x+reach*at.c,at.z+reach*at.s,bridge,r,lean,offset+rise)
      const last=pitch
      pitch=Math.asin(clamp((front-rear)/(ax*2*cos(lean)),-.31,.31))
      if(bridge?abs(pitch)<.014:abs(pitch-last)<.0001)break
    }
    // Pitch around the line joining the hubs, not around an axle at road level.
    const base=(front+rear)*.5+r*(1-cos(pitch))*cos(lean)
    pose.reset(at,base,s,pitch,lean)
    pose.root.setPosition(at.x+r*sin(pitch)*at.c,base,at.z+r*sin(pitch)*at.s)
    pose.place(Joint.Cycle,0,0,0)
    const crank=tau*a.phase-at.distance/(.925*s)
    pose.place(Joint.Crank,crankX,crankY,0,crank)
    const sway=.012*sin(crank)
    const hip=.954+.007*cos(2*crank)
    const tilt=-.412+.025*cos(crank)
    pose.place(Joint.Body,-.148,hip,sway,tilt,.032*sin(crank))
    pose.place(Joint.Pelvis,-.148,hip,sway,-.145)
    pose.place(Joint.Head,-.09-.55*sin(tilt),hip+.549*cos(tilt),sway,-.081,.088*sin(.63*t+a.phase))
    for(let i=0;i<2;i++) {
      const k=i===0?-1:1,leg=Joint.LeftThigh+i*3
      const px=crankX+k*pedalR*cos(crank),py=crankY+k*pedalR*sin(crank)
      const shoePitch=-.053+.077*k*cos(crank)
      const x=px-.053,y=py+.089-.053*sin(shoePitch),z=.129*k
      pose.reach(leg,-.148,hip,sway+k*.091,x,y,z,true)
      pose.place(leg+2,x,y,z,shoePitch)
      const arm=Joint.LeftUpper+i*3
      pose.reach(arm,-.148-.446*sin(tilt),hip+.446*cos(tilt),sway+.194*k,gripX,gripY,gripZ*k,false)
      pose.place(arm+2,gripX,gripY+.009,gripZ*k,-.73)
      if(lod) {
        this.turn.makeRotationZ(-at.distance/r).scale(this.size.set(s,s,s))
        this.turn.setPosition(k*ax,r,0)
        this.matrix.multiplyMatrices(pose.root,this.turn)
        this.tyres.setMatrixAt(this.tyres.count++,this.matrix)
        const wx=at.x+at.c*k*ax,wz=at.z+at.s*k*ax
        this.shadow(wx,wz,this.paving.height(wx,wz,bridge),at.c,at.s,.369*s,.127*s)
      } else pose.place(Joint.RearWheel+i,k*axle,wheelR,0,-at.distance/r)
    }
  }

  tick(camera:T.PerspectiveCamera,t:number,quality:Quality,fast:boolean) {
    const {people,figures,visible,tyres,contacts,pose}=this
    figures.count=figures.elements=tyres.count=contacts.count=0
    const eye=camera.position,low=quality==='low'
    const far=fast?162:low?231:quality==='high'?490:375
    // A full-height walker at 53 m on the 12° avenue lens covers
    // more pixels than one at 16 m in a regular street view. Scale
    // the pose and cadence thresholds, leaving culling and lights in metres.
    const zoom=clamp(1+.4*(camera.projectionMatrix.elements[5]-3),1,3.65)
    this.motionRange=52*min(2.4,zoom)
    const detail=zoom*(fast?0:low?8.5:quality==='high'?25:16.3)
    const middle=zoom*(fast?17:low?34:quality==='high'?78:53)
    this.view.setFromProjectionMatrix(this.matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
    const weather=this.m.env
    const early=!!weather.dawn?.value,afternoon=!!weather.afternoon?.value,west=!!weather.golden?.value
    const layout=west?goldenLayout:afternoon?afternoonLayout:early?morningLayout:shadowLayout
    const direct=!low&&!fast&&!weather.night.value&&!weather.clouds.value&&!weather.rain.value
    // Parasols stay folded after sunset. Rain covers are independent
    // of sunlight, including the larger canopy carried by a walking pair.
    const rain=weather.rain.value>.5
    const coverLimit=rain ? .909 : weather.night.value ? 0 : .214
    // Looking down on the plaza, even the first bridge walkers are about
    // 64 m away. At eye level far shadows contract to a narrow strip.
    const elevation=smooth(clamp((eye.y-2)/20))
    const reach=west||early?(quality==='high'?74+121*elevation:65+104*elevation):quality==='high'?44:32
    this.light?.reset(layout)
    this.nearest=Infinity
    contacts.material.opacity=.41-.08*weather.clouds.value-.12*weather.night.value
    // Reserve only the far geometry of people actually in view. In
    // particular, a distant second plaza cannot reduce detail on the bridge.
    let n=0,reserve=0
    let course:Course|undefined,farAway=false
    for(let i=0;i<people.length;i++) {
      const a=people[i]
      if((low||fast)&&a.optional)continue
      const p=a.course
      if(course!==p){
        course=p
        const dx=eye.x-p.x,dz=eye.z-p.z
        const u=dx*p.c+dz*p.s-p.start,v=dz*p.c-dx*p.s-p.v
        // Distance to the segment through both turn centres. One metre
        // covers the partner offset, lateral drift and stance variation.
        const margin=p.radius+1+(p===marketRoute?marketBend:0)
        farAway=max(0,-u,u-p.length)**2+v*v+(eye.y-1-(p.deck??0))**2>(far+margin)**2
      }
      if(farAway)continue
      const slot=visible[n],at=slot.at
      position(at,a,t)
      const y=1+(p.deck??0)
      const dx=at.x-eye.x,dz=at.z-eye.z,dy=eye.y-y
      const d2=dx*dx+dy*dy+dz*dz
      if(d2>far*far||abs(dy)<1.5&&dx*dx+dz*dz<(a.ride?.93:.32))continue
      this.centre.center.set(at.x,y,at.z)
      if(!this.view.intersectsSphere(this.centre))continue
      slot.id=i
      slot.d2=d2
      slot.pair=a.glance===1&&rain
      slot.shade=slot.pair||(a.shade>0&&a.shade<coverLimit)
      slot.base=a.patterns[0].joint.length+(slot.shade?(slot.pair?this.twinCovers:this.covers)[0].joint.length:0)
      reserve+=slot.base
      n++
    }
    // Near-first placement keeps the largest silhouettes in full cells.
    // Do not reorder the source list or change anyone's pose or route.
    const order=direct&&(west||early)&&n>closeSlots?
      visible.slice(0,n).sort((a,b)=>a.d2-b.d2):visible
    const last=reach*reach
    // Fade toward the first walker without a shadow cell. Otherwise,
    // when two distant walkers trade places, a long shadow can vanish
    // at full strength. Covered walkways only use contact patches.
    let limit=Infinity
    if(order!==visible&&n>shadeCapacity){
      let free=shadeCapacity
      for(const slot of order){
        if(slot.d2>last)break
        if(people[slot.id].course.deck!==undefined)continue
        if(!free){limit=sqrt(slot.d2);break}
        free--
      }
    }
    for(let i=0;i<n;i++){
      const {at,id,d2,base,pair,shade}=order[i],a=people[id],p=a.course
      this.at=at
      reserve-=base
      let lod=d2<detail*detail?2:d2<middle*middle?1:0
      const canopy=pair?this.twinCovers:this.covers
      while(lod>0&&!figures.fits(a.patterns[lod],reserve+(shade?canopy[lod].joint.length:0)))lod--
      if(!figures.fits(a.patterns[lod],shade?canopy[lod].joint.length:0))continue
      const start=figures.count,from=figures.elements,wheel=tyres.count
      if(a.ride)this.ride(a,t,lod)
      else this.walk(a,t,shade,lod)
      figures.append(a.patterns[lod],a.color,pose)
      if(shade)figures.append(canopy[lod],a.color,pose)
      const h=p.deck??this.paving.height(at.x,at.z,p.bridge)
      if(d2<this.nearest){
        this.nearest=d2
        // Rain mirrors the pavement under a covered crossing, never
        // a plane at the height of the roofed corridor.
        this.mirrorFoot.height=p.deck===undefined?h:this.paving.height(at.x,at.z,false)
      }
      if(p.deck!==undefined){
        // The roof cuts direct sun. Keep a short contact patch on deck.
        this.shadow(at.x,at.z,h,at.c,at.s,.78,.466)
        continue
      }
      let cast=0
      if(direct&&d2<=last){
        if(!this.light){
          this.light=new VisitorShade(figures.mesh,tyres,layout)
          this.root.add(this.light.receiver)
        }
        const distance=sqrt(d2)
        const fade=smooth(clamp(min((reach-distance)/(reach*.32),(limit-distance)/12)))
        const surface=p.bridge?'bridge':p===gardenPath||p===eastCourt?'court':'plaza'
        if(this.light.add(at.x,h,at.z,surface,(early?.83:west?.96:1)*fade,start,figures.count,from,figures.elements,wheel,tyres.count))cast=fade
      }
      const shadowLength=1.85-.85*weather.clouds.value-.34*weather.night.value
      if(afternoon){
        const {axes,span}=afternoonLayout
        const tx=-axes.x*span,tz=-axes.y*span
        this.shadow(at.x+tx*.21*shadowLength,at.z+tz*.21*shadowLength,h,tx,tz,shadowLength*(1-.52*cast),.708*(1-.27*cast))
      }else if(west){
        this.shadow(at.x+.21*shadowLength,at.z+.003*shadowLength,h,.99989,.015,shadowLength*(1-.52*cast),.708*(1-.27*cast))
      }else this.shadow(at.x-.21*shadowLength,at.z-.044*shadowLength,h,.98,.199,shadowLength*(1-.52*cast),.708*(1-.27*cast))
    }
    // Keep the atlas across short turns near a walker. Once the camera
    // has settled above the entire casting range, use the smaller
    // distance buffer. Dawn and evening still need the long shadows.
    if(this.light){
      const limit=reach+10
      const retain=fast||eye.y<=limit?max(75,limit):limit
      if(!direct&&!fast||this.nearest>retain*retain)this.light.release()
    }
    figures.finish()
    this.reflectedWheels.count=tyres.count
    this.reflectedWheels.visible=tyres.visible=tyres.count>0
    contacts.visible=contacts.count>0
    if(tyres.count)update(tyres.instanceMatrix,16*tyres.count)
    if(contacts.count)update(contacts.instanceMatrix,16*contacts.count)
  }
}
