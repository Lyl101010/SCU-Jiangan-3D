import type { Building, Point, Polygon, Ring, Vec } from '../core/types'
import { frame, type Model, type Surface } from './api'
import { parking,portal,postFaces,studio,studioAxis,studioBody,thresholdHeight } from './marketStudio'
import {scooter} from './scooter'
import {panel,northBand,casework,southFrieze,topWindows,cloth} from './marketFront'
import {parkedCycle} from './arenaCycles'
import {marketAxis as axis,marketYaw as yaw,marketSurface,marketCycles,creamBike,
  laneLights,laneLamp,marketHydrant,hydrant} from './marketLane'

const white=0xeee7d9, tile=0xe6ded0, smoke=0x6c7371, steel=0xa5afae, ink=0x28383e
const red=0xa75140, tea=0x7d5440, green=0x406965, marine=0x30516f, amber=0xd99a40
const sections:Record<string,1|2|3|4>={
  w599589116:1,w599589115:2,w599589114:3,w599589117:4
}
type Section=1|2|3|4
type Basis=ReturnType<typeof frame>&{yaw:number}
type Edge=Basis&{index:number;w:number;n:number;section:Section;outer:number;last:boolean;arcade:boolean}
const street:Basis={...axis,yaw}
const first=[0,17,7,17,14]
const grid:Record<number,string>={
  117:'书店',120:'茶饮',122:'生活用品',208:'烘焙',210:'咖啡',
  318:'图文打印',321:'文具',323:'创意工坊',415:'校园服务'
}

function frontage(b:Building):Edge[] {
  const r=b.plan[0],section=sections[b.id]
  if(!section)return []
  const end=section===4?23:r.length
  return r.map((a,i)=>{
    const d=r[(i+1)%r.length], dx=d[0]-a[0], dz=d[1]-a[1]
    const angle=Math.atan2(-dz,dx),w=Math.hypot(dx,dz)
    return {
      ...frame(a,angle),yaw:angle,w,index:i,section,
      n:Math.max(1,Math.round(w/7.05)),
      outer:section===3&&i===25?1.18:section===1&&i===20?1.76:section===2?1.91:2.13,
      last:i===end-1,arcade:i>=first[section]&&i<end
    }
  })
}

function tools(m:Model,f:Basis){
  const box=(x:number,y:number,z:number,w:number,h:number,d:number,c:number,s:Surface='metal')=>
    m.box(f.p(x,y,z),[w,h,d],c,f.yaw,s)
  const beam=(a:Vec,b:Vec,t:number,c=steel,h=t)=>m.beam(f.p(...a),f.p(...b),t,h,c)
  return {box,beam}
}

// Positions are shared by both detail levels and the walking collision index.
type ObjectKind='column'|'newel'|'stair'|'lamp'|'studio'|'scooter'|'cycle'|'lane'|'hydrant'
type Obstacle={f:Basis;x:number;v:number;w:number;d:number;kind:ObjectKind;colour?:number;top?:number}
const linkX=20.92,screenHeight=18.79
const run=7.52,stairW=1.70
const landings=[-6.45,4.16]
function obstacles(edges:Edge[]):Obstacle[] {
  const list:Obstacle[]=[]
  const add=(f:Basis,x:number,v:number,w:number,d:number,kind:ObjectKind)=>{
    list.push({f,x,v,w,d,kind})
  }
  for(const e of edges){
    if(!e.arcade)continue
    if(e.section===3&&e.index>=19&&e.index<=22){
      // Bay 22 continues around the western bend, beyond the photograph.
      if(e.index===22)for(let j=1;j<e.n;j++)add(e,j*e.w/e.n+.38,e.outer-.24,.49,.49,'column')
      if(e.index===20){
        // Four posts instead of six across the double-width entrance.
        const f=studioAxis(e)
        for(const s of [-1,1])add(f,portal.x+s*portal.half,portal.face-1.153,.462,2.306,'studio')
        for(const [x,z] of postFaces)add(f,x,z-.245,.49,.49,'column')
        for(const [x,z,angle,colour] of parking){
          const yaw=f.yaw+angle
          list.push({f:{...frame(f.q(x,z),yaw),yaw},x:0,v:0,w:.728,d:1.712,kind:'scooter',colour})
        }
      }
      continue
    }
    const bay=e.w/e.n
    for(let j=0;j<e.n;j++)add(e,j*bay+.38,e.outer-.24,.49,.49,'column')
    if(e.last)add(e,e.w-.38,e.outer-.24,.49,.49,'column')
  }
  if(edges.some(e=>e.section===2)){
    for(const [u,v] of [[-3.09,-8.76],[3.12,-8.85],[8.92,-8.94],[14.91,-9.04],[18.14,-6.95]]){
      add(street,u,v,.49,.49,'column')
    }
    for(const v of landings){
      add(street,linkX+1.68+run/2,v,run,stairW,'stair')
      for(const s of [-1,1])add(street,linkX+s*1.40,v,.49,.56,'newel')
    }
  }
  if(edges.length){
    for(const [u,v] of [[-93,-20.7],[-57,-8.5],[-26.442,4.538],
      [40,-4.84],[68,3.69],[98,-5.35]])add(street,u,v,.27,.27,'lamp')
    for(const {u,v,h} of laneLights)
      list.push({f:street,x:u,v,w:.283,d:.283,kind:'lane',top:h})
    for(const vehicle of [...marketCycles,creamBike]){
      const {origin,yaw,color}=vehicle,bike=vehicle!==creamBike
      list.push({f:{...frame(origin,yaw),yaw},x:0,v:0,w:bike?.674:.728,d:bike?1.749:1.712,
        kind:bike?'cycle':'scooter',colour:color})
    }
    add(street,hydrant[0],hydrant[1],.273,.39,'hydrant')
  }
  return list
}

/** Includes only low obstacles. The passage under the second floor is open. */
export function marketBarriers(blocks:Building[]):Polygon[] {
  return obstacles(blocks.flatMap(frontage)).map(footprint)
}
function footprint({f,x,v,w,d}:Pick<Obstacle,'f'|'x'|'v'|'w'|'d'>):Polygon {
  return [[f.q(x-w/2,v-d/2),f.q(x+w/2,v-d/2),f.q(x+w/2,v+d/2),f.q(x-w/2,v+d/2)]]
}

// Each cross-section spans the passage including the two covered walks.
// The western leg bends toward West Two; the east end opens to Youth Plaza.
const lines=[
    [-157,-45.6,-26.8],[-145,-53.2,-16.8],[-117,-48.6,-18.9],
    [-109,-43.2,-21.9],[-100,-35.1,-18.1],[-74,-26.5,-.1],
    [-60,-20.1,-.62],[-43,-17.9,5.92],[-23,-12.1,10.1],
    [-7,-11.4,11.81],[11.76,-11.88,12.71],[15,-11.66,8.54],
    [21,-9.22,8.22],[26,-10.41,7.75],[38,-10.55,6.68],
    [64,-10.75,7.39],[91,-10.87,6.36],[100,-10.87,6.83],
    [111,-10.94,10.45],[127,-8.86,15.0]
]
// The two trees in the photographed passage pass through a small
// iron grate, slightly raised above the red-and-cream tiled surface.
export const treeWells:Point[]=[[-637,350],[-642.5,352.1]]
export function marketHeight(x:number,z:number){
  if(x< -902||x> -601||z<321||z>525)return 0
  for(const [a,b] of treeWells)
    if(Math.max(Math.abs(x-a),Math.abs(z-b))<=.63)return .152
  const threshold=thresholdHeight(x,z)
  if(threshold)return threshold
  const [u,v]=axis.local([x,z])
  if(u<lines[0][0])return 0
  for(let i=1;i<lines.length;i++){
    const [b,s,t]=lines[i]
    if(u>b)continue
    const [a,l,r]=lines[i-1],f=(u-a)/(b-a)
    return v>=l+f*(s-l)&&v<=r+f*(t-r)?marketSurface:0
  }
  return 0
}
function pavement(m:Model,detail:boolean) {
  for(const [x,z] of treeWells){
    m.box([x,.105,z],[1.26,.094,1.26],0x4f4e42,0,'metal')
    if(!detail)continue
    for(const s of [-1,1]){
      m.box([x+.60*s,.154,z],[.06,.025,1.26],0x898779,0,'metal')
      m.box([x,.154,z+.60*s],[1.12,.025,.06],0x898779,0,'metal')
    }
    for(let i=-6;i<=6;i++){
      m.box([x+.086*i,.156,z],[.035,.012,1.11],0x2b302c,0,'metal')
      if(i%3===0)m.box([x,.161,z+.084*i],[1.13,.009,.028],0x67695b,0,'metal')
    }
    m.cylinder([x,.155,z],.308,.022,0x453525,'plaster',.308,12)
  }
  const p=(x:number,z:number)=>axis.p(x,marketSurface,z)
  for(let i=1;i<lines.length;i++){
    const [a,l,r]=lines[i-1],[b,s,t]=lines[i]
    m.quad(p(a,r),p(b,t),p(b,s),p(a,l),0xffffff,'marketPaving')
  }
}

function light(m:Model,a:Obstacle,detail:boolean) {
  const {f,x,v}=a
  const cyl=(y:number,r:number,h:number,c:number,top=r,s:Surface='metal')=>
    m.cylinder(f.p(x,y,v),r,h,c,s,top,detail?10:6)
  cyl(2.29,.081,4.47,smoke,.066)
  cyl(4.45,.109,.27,ink,.408)
  cyl(4.63,.423,.118,0xffdf9f,.455,'lit')
  cyl(4.74,.505,.135,smoke,.162)
  if(detail){
    cyl(.35,.132,.53,smoke,.111)
    // Twin uprights, angled stays and a broad cap under the disc.
    for(const side of [-1,1]){
      m.beam(f.p(x+side*.064,.46,v),f.p(x+side*.055,4.345,v),.048,.059,steel)
      m.beam(f.p(x+side*.063,4.176,v),f.p(x+side*.418,4.641,v),.041,.043,smoke)
    }
    cyl(4.81,.125,.21,ink,.045)
  }
}

function rail(m:Model,f:Basis,detail:boolean,x:number,z:number,w:number,y:number){
  const {box}=tools(m,f)
  for(const dy of detail?[.24,.52,.76,1]:[.48,1])box(x,y+dy,z,w,.045,.065,steel)
  const count=Math.ceil(w/(detail?1.5:4.1))
  for(let j=0;j<count;j++)box(x-w/2+w*j/count,y+.51,z,.065,1.02,.072,smoke)
}

function steps(m:Model,detail:boolean,v:number) {
  const {box,beam}=tools(m,street)
  const top=linkX+1.68, foot=top+run, y0=marketSurface, rise=4.20-y0
  const count=detail?25:12
  for(let i=0;i<count;i++){
    const y=4.20-rise*i/count
    box(top+run*(i+.5)/count,y-.163,v,run/count+.006,.326,stairW,0xcabfaf,'stone')
  }
  for(const s of [-1,1]){
    const z=v+s*(stairW/2-.075)
    beam([top,3.96,z],[foot,.035,z],.186,white,.37)
    for(const dy of [.48,1.01])beam([top,4.2+dy,z],[foot,y0+dy,z],.064,steel)
    for(let i=0;i<=7;i++)box(top+run*i/7,4.67-rise*i/7,z,.058,1.17,.064,steel)
  }
}

/** Connector between the two upper galleries, over the pedestrian street. */
function link(m:Model,detail:boolean){
  const {box,beam}=tools(m,street)
  box(linkX,4.02,-.86,3.36,.36,18.38,tile,'plaster')
  // Shallow transverse beams leave a clear first storey. Railings on the
  // east side stop at the stair landings rather than crossing their openings.
  for(const s of [-1,1]){
    const u=linkX+s*1.41
    box(u,3.79,-.86,.44,.45,17.61,white,'plaster')
    for(const v of landings){
      const into=v<0?1:-1
      beam([u,2.82,v],[u,3.70,v+into*1.09],.28,white,.25)
    }
  }
  if(!detail)box(linkX-1.64,4.58,-.86,.092,.95,13.73,red,'metal')
  const across={...frame(axis.q(linkX,0),yaw-Math.PI/2),yaw:yaw-Math.PI/2}
  rail(m,across,detail,(landings[0]+landings[1])/2,-1.591,landings[1]-landings[0]-stairW-.14,4.2)
  rail(m,across,detail,-.85,1.568,13.92,4.2)
  if(detail){
    cloth(m,across,-7.725,6.005,5.137,1.698,.916)
    for(let j=-2;j<=2;j++)box(linkX,3.801,-.76+2.43*j,1.16,.088,.25,0xeee7c9,'lit')
  }
  northLanding(m,detail)
}

/** The northern balcony continues along the dining wing until its first shop
 * terrace. These are the wing's vertices 10–13, measured in street coordinates. */
function northLanding(m:Model,detail:boolean){
  const {p,q}=axis
  const {box}=tools(m,street)
  const lip:Ring=[[-4.91,-8.44],[14.9,-8.78],[18.43,-6.41],[22.78,-6.41],[25.48,-7.54]]
  const back:Ring=[[25.48,-9.81],[20.94,-8.24],[15.77,-11.37],[-4.91,-10.74]]
  m.prism([[...lip,...back].map(a=>q(...a))],3.839,.352,tile,'plaster')
  m.prism([[...lip.slice(0,3),[18.5,-9.77] as Point,...back.slice(2)].map(a=>q(...a))],7.95,.308,white,'plaster')
  for(const i of [0,1,3]){
    const a=lip[i],d=lip[i+1]
    const edge=(v:Point,y:number)=>p(v[0],y,v[1])
    m.beam(edge(a,4.53),edge(d,4.53),.18,.76,tile,'plaster')
    for(const y of [4.87,5.18])m.beam(edge(a,y),edge(d,y),.082,.067,steel)
    if(!detail)continue
    const n=Math.ceil(Math.hypot(d[0]-a[0],d[1]-a[1])/1.62)
    for(let j=0;j<=n;j++)box(a[0]+(d[0]-a[0])*j/n,5.01,a[1]+(d[1]-a[1])*j/n,.063,.35,.063,steel)
  }
  for(const x of [-.14,6.01,11.93]){
    const v=-10.72-.0304*x
    box(x,1.79,v+.12,5.65,3.26,.157,0x304648,'darkGlass')
    if(!detail)continue
    for(const t of [-1,0,1])box(x+1.12*t,1.56,v+.23,.069,2.86,.092,steel)
    box(x,3.04,v+.201,5.70,.085,.092,steel)
    box(x,3.785,v+1.03,1.09,.092,.207,0xffeac1,'lit')
  }
  box(11.14,7.36,-10.85,6.54,.66,.31,tea)
  if(detail)m.sign('餐厅',p(11.14,7.36,-10.681),1.49,.652,yaw,0xf9cf8c)
}

function shops(m:Model,e:Edge,detail:boolean){
  const {p,n,w,outer:z,section,index}=e,{box}=tools(m,e)
  const mid=w/2,unit=w/n, north=section===4, code=section*100+index
  const band=north&&index>=19&&index<=22
  const frieze=code===317||code===318||code===319
  const tone=code===420?0x663e32:code===421?0x9b542e:north?(index<17?ink:green):section===3?marine:section===2?tea:0x7e4534
  // Shop glazing is set back from the edge of the second-storey gallery.
  for(let j=0;j<n;j++){
    const x=(j+.5)*unit
    // Align the glazing, upper windows and doors about the same bay.
    box(x,1.65,.046,unit-.16,3.08,.13,north?0x344b4e:0x3d5962,'darkGlass')
    box(x,5.92,.037,unit-.16,2.95,.11,0x4d6a78,'darkGlass')
  }
  box(mid,3.48,.151,w-.17,.71,.291,tone)
  box(mid,7.27,.127,w-.24,.58,.244,north?ink:marine)
  const studio=section===3||section===2&&index>=11
  if(studio){
    for(let j=0;j<n;j++)box((j+.5)*unit,4.565,z-.064,unit-.048,.796,.087,
      (j+index)%2?0xe4ac49:0x58aeaf)
  }else if(code!==210&&!band){
    box(mid,4.50,z-.062,w+.007,.753,.128,north?0xe7d8c8:tile,'plaster')
  }
  if(band)northBand(m,e,detail)
  // Keep the full depth of each shop door for the interior ray and the
  // front surface of its trim in both views. Omit the tiny side faces.
  const trim=panel(m,e,detail)
  if(code===420||code===421)casework(m,e,detail)
  if(detail&&frieze)southFrieze(m,e)
  const name=grid[code]
  if(detail&&name)m.sign(name,p(unit*.53,3.50,.317),Math.min(unit-.69,name.length*.643),.68,
    e.yaw,0xffefcd,'"Noto Sans CJK SC","Microsoft YaHei",sans-serif',0,.59)
  // The second-floor walk has a low tiled parapet and a slim metal handrail.
  // The connection interrupts the railing in bay 210.
  if(code===210){
    for(const [start,end] of [[0,8.36],[12.23,w]])rail(m,e,detail,(start+end)/2,z-.052,end-start,4.20)
  }else if(!band){
    trim(mid,5.20,z-.036,w,.069,.076,steel)
    trim(mid,4.94,z-.036,w,.037,.054,steel)
    const count=Math.ceil(w/1.74)
    for(let j=0;j<count;j++)trim((j+.5)*w/count,4.99,z-.061,.048,.47,.069,steel)
  }
  for(let i=0;i<n;i++){
    const a=unit*i,mid=a+unit/2,x=code===420?w*.626:mid
    const door=Math.min(2.16,unit*.69)
    box(a+.12,3.77,.096,.25,7.47,.29,white,'plaster')
    box(x,1.44,.162,door,2.62,.128,0x223237,'darkGlass')
    trim(x,2.76,.17,unit-.22,.072,.13,steel)
    for(const s of [-1,0,1])trim(x+door/2*s,1.43,.241,.065,2.64,.10,steel)
    for(const s of [-1,1]){
      if(detail)box(x+.165*s,1.46,.341,.038,.62,.098,white)
      if(unit>4.75&&code!==420)trim(mid+unit*.342*s,1.51,.136,.071,2.89,.096,ink)
    }
    if(code===420)trim(1.866,1.51,.136,.071,2.89,.096,ink)
    for(const u of [.23,.49,.74])trim(a+unit*u,5.815,.146,.087,2.74,.112,north?steel:smoke)
    trim(mid,6.46,.133,unit-.18,.087,.143,ink)
    if(!detail)continue
    box(mid,3.82,1.20,1.49,.074,.203,0xf6da9a,'lit')
    box(mid,7.815,1.13,.61,.067,.193,0xe3ddc4,'lit')
    if(studio&&!frieze){
      box(x,4.57,z-.007,unit*.58,.097,.033,0xfceab9)
      box(x,4.42,z-.007,unit*.41,.041,.033,0xfceab9)
    }
  }
  box(mid,.20,.24,w,.226,.45,0xa5a095,'stone')
}

/** Offset the outer edge at each bend, keeping adjacent slab joints continuous. */
function arcadePlan(edges:Edge[]){
  const body=edges.filter(e=>e.arcade)
  const corner=(i:number,d:number):Point=>{
    const a=body[Math.max(i-1,0)], b=body[Math.min(i,body.length-1)]
    const [x,z]=i>0?a.q(a.w,0):b.q(0,0)
    const dx=Math.sin(a.yaw)+Math.sin(b.yaw),dz=Math.cos(a.yaw)+Math.cos(b.yaw)
    const t=(Math.min(a.outer,b.outer)+d)/Math.max(.74,1+Math.cos(a.yaw-b.yaw))
    return [x+t*dx,z+t*dz]
  }
  const contour=(d:number):Ring=>Array.from({length:body.length+1},(_,i)=>corner(i,d))
  const back=body.map(e=>e.q(0,0))
  back.push(body[body.length-1].q(body[body.length-1].w,0))
  back.reverse()
  const deck=contour(.088),roof=contour(.67),trim=contour(.96)
  const split=body.findIndex(e=>e.section===3&&e.index===20)
  const lip=portal.half+.19
  const outline=roof.slice()
  if(split>=0){
    const e=body[split],x=e.w/2+portal.x
    outline.splice(split+1,0,e.q(x-lip,2.80),e.q(x-lip,.24),e.q(x+lip,.24),e.q(x+lip,2.80))
  }
  return {body,deck,back,outline,roof,trim,split,lip}
}
function arcadeSlab(m:Model,edges:Edge[],detail:boolean){
  const {body,deck,back,outline,roof,trim,split,lip}=arcadePlan(edges)
  m.prism([[...deck,...back]],3.867,.333,white,'plaster')
  m.prism([[...outline,...back]],7.84,.283,white,'plaster')
  for(let i=0;i<body.length;i++){
    const e=body[i], {box}=tools(m,e),center=e.w/2+portal.x
    // Mitre both strips at the bends, leaving a gap around the landing.
    const strip=(path:Ring,y:number,d:number,w:number,h:number,c:number)=>{
      const edge=(a:Point,b:Point)=>m.beam([a[0],y,a[1]],[b[0],y,b[1]],w,h,c)
      if(i===split){
        edge(path[i],e.q(center-lip,e.outer+d))
        edge(e.q(center+lip,e.outer+d),path[i+1])
      }else edge(path[i],path[i+1])
    }
    strip(roof,8.124,.67,.154,.117,smoke)
    if(!detail)continue
    const grid=e.section===3||e.section===2&&e.index>9
    if(grid)strip(trim,8.411,.96,.089,.062,steel)
    const count=e.section===4&&e.index>=17?0:Math.max(2,Math.round(e.w/(e.section===3?.52:.824)))
    for(let j=0;j<count;j++){
      const x=(j+.5)*e.w/count
      if(i===split&&Math.abs(x-center)<lip)continue
      box(x,7.811,e.outer+.23,.092,.121,1.04,smoke)
      if(grid)box(x,8.411,e.outer+.512,.072,.085,.96,steel)
    }
    for(let j=0;j<e.n;j++)box(.38+e.w*j/e.n,7.55,1.04,.29,.49,2.18,white,'plaster')
  }
}

function backWall(m:Model,e:Edge,detail:boolean){
  const {box}=tools(m,e)
  if(e.w<3.4||e.section===1&&e.index===16)return
  const width=e.w-.97
  for(const y of [1.89,5.98]){
    box(e.w/2,y,.04,width,1.83,.114,0x436373,'glass')
    if(!detail)continue
    box(e.w/2,y+.917,.09,width+.14,.128,.265,white,'plaster')
    const count=Math.floor(width/2.49)
    for(let j=1;j<count;j++)box(e.w*j/count,y,.11,j%2?.091:.52,1.89,.117,j%2?steel:tile)
  }
}

// The third storey above the grocery frontage ends at the west cantilever.
// The short section beyond it is kept at the height of the inner dining wing.
function upperPlan(ring:Ring){
  return [ring[0],ring[1],ring[2],ring[3],ring[4],axis.q(-42.42,-36.38),...ring.slice(17,24)]
}
function upperFour(m:Model,b:Building,edges:Edge[],detail:boolean){
  const level=upperPlan(b.plan[0])
  m.prism([level],7.98,3.77,tile,'plaster')
  m.prism([level],11.74,.135,0xa5aaa8,'roof')
  for(const e of edges){
    if(e.index<17||e.index>=23)continue
    const {box}=tools(m,e)
    box(e.w/2,9.86,e.outer*.46,e.w+.06,3.67,e.outer+.20,tile,'plaster')
    box(e.w/2,10.09,e.outer+.077,e.w-.29,2.23,.143,0x395767,'glass')
    box(e.w/2,8.55,e.outer+.14,e.w-.065,.68,.308,e.index<21?0x958275:tile)
    box(e.w/2,11.79,e.outer*.46,e.w+.15,.207,e.outer+.55,0xb8b6af)
    topWindows(m,e,detail)
    if(!detail)continue
    box(.24,9.93,e.outer+.163,.386,4.06,.462,tile,'plaster')
    if(e.index===20)m.sign('运动空间',e.p(e.w/2,8.53,e.outer+.31),3.76,.704,e.yaw,0xffffed)
  }
}

/** Screen wall occupies the short face towards Youth Plaza. The orange
 * gallery turns down the street on the next footprint edge. */
function plazaEnd(m:Model,e:Edge,streetSide:Edge,detail:boolean){
  const {box}=tools(m,e)
  const w=e.w,x=w/2,h=screenHeight
  const enamel=0xe8e9e4,grout=0xb5b6af,iron=0x444645,oxide=0x85462f
  const panelWidth=w*.59
  // The upper wall is a parapet above the last visible terrace.
  box(x,h/2,-.049,w+.13,h,.423,enamel,'stone')
  box(x,h-.041,-.04,w+.19,.103,.503,0xd4d6d2)
  box(x,.271,.141,w+.17,.492,.17,0x9f9a90,'stone')
  const back=streetSide.q
  m.prism([[e.q(.18,-.23),back(.20,-.19),back(streetSide.w-.12,-.19),
    e.q(.18,-18.13)]],8.08,5.97,0xd0ccbd,'plaster')
  m.prism([[e.q(.016,-.18),back(.16,-.006),back(streetSide.w+.13,-.006),
    e.q(.016,-18.37)]],14.05,.23,0xb1b5af,'roof')
  for(const [y,len] of [[15.93,9.1],[14.92,8.43],[6.62,2.43]])
    box(x,y,.24,len,.31,.16,oxide)
  // An unlit panel and steel truss. The photograph shows a black surface.
  box(x,10.75,.421,panelWidth+.39,4.91,.412,0x656563)
  box(x,10.75,.659,panelWidth,4.55,.109,0x222326)
  if(detail){
    for(let i=1;i<10;i++)box(x,i*h/10,.164,w,.021,.014,grout)
    for(let i=1;i<8;i++)box(w*i/8,h/2,.165,.017,h-.12,.012,grout)
    for(const s of [-1,1]){
      const u=x+s*(panelWidth/2+.087)
      box(x,10.75+s*2.34,.687,panelWidth+.38,.125,.096,steel)
      box(u,10.75,.692,.105,4.68,.11,steel)
      // Side brackets and ladder-like supports seen in the oblique view.
      for(const du of [-.18,.18])box(u+du,9.08,.279,.048,11.46,.069,iron)
      for(let j=0;j<25;j++){
        const y=3.41+.45*j
        box(u,y,.283,.369,.043,.041,iron)
        if(y>8.16&&y<13.36)
          box(u+.172*s,y,.401,.122,.07,.47,iron)
      }
      for(let i=0;i<8;i++)box(x-3.68+1.047*i,10.75+s*2.434,.699,.082,.057,.064,iron)
    }
    for(let i=1;i<8;i++)box(x-panelWidth*.5+panelWidth*i/8,10.75,.715,.017,4.51,.009,0x363739)
    for(let j=1;j<4;j++)box(x,8.477+1.136*j,.715,panelWidth,.018,.009,0x363739)
    box(w-1.11,3.14,.207,.98,1.85,.093,0x326888)
    for(let i=0;i<4;i++)box(w-1.11,3.55-i*.276,.259,.66,.042,.02,0xd3d8dd)
    // Horizontal roof fins on the back, beyond the visible slab.
    for(let j=0;j<3;j++)box(x,16.64-j*1.06,-.401,w-.36,.17,.329,0xb1b3b0)
  }
  orangeReturn(m,streetSide,detail)
}

/** Above the covered walk, the two open tiers continue around the screen.
 * Ground-level posts and the gallery floor already come from arcadeSlab. */
function orangeReturn(m:Model,e:Edge,detail:boolean) {
  const {box,beam}=tools(m,e)
  const z=e.outer+.16, orange=0xd97932, burnt=0xb8511e
  // Behind the open landings a glazed entrance is recessed at each level.
  box(1.55,11.14,.045,3.09,5.76,.24,0x494649,'darkGlass')
  for(const y of [11.6,14.16])box(1.66,y,1.14,3.59,.262,2.58,white,'plaster')
  box(.385,11.05,1.89,.467,6.47,.46,white,'plaster')
  for(const y of [8.25,11.73]){
    box(1.596,y+.96,z-.315,2.14,.086,.106,steel)
    if(!detail)continue
    box(1.59,y+1.034,.225,1.93,2.12,.112,0x354d58,'glass')
    box(1.59,y+1.031,.329,.078,2.18,.082,ink)
    for(let j=0;j<12;j++)box(.627+j*.181,y+.476,z-.31,.038,.967,.048,steel)
  }
  box(3.20,8.74,z-.394,1.45,9.81,1.12,burnt,'plaster')
  box(7.67,8.73,z,8.04,9.21,.326,orange,'plaster')
  box(12.16,12.69,z,9,1.29,.32,orange,'plaster')
  box(13.92,8.37,z-.23,4.74,7.91,.202,0x3b5a65,'glass')
  box(13.98,8.799,z-.089,4.77,.252,.21,white,'plaster')
  box(16.5,8.93,z-.211,.211,9.07,.397,white,'plaster')
  box(14.21,13.53,.92,8.52,.213,3.648,0xddddcd,'plaster')
  // The tilted blue canopy sits below the orange lintel.
  const pane=(u:number,t:number)=>e.p(u,12.11-t*.82,z+.045+t*1.321)
  m.quad(pane(11.22,1),pane(16.63,1),pane(16.63,0),pane(11.22,0),0x3783a4,'skylight')
  m.beam(pane(11.22,1),pane(16.63,1),.129,.113,0x4a8699)
  if(!detail)return
  for(const u of [11.22,13.925,16.63]){
    m.beam(pane(u,0),pane(u,1),.112,.103,white)
    beam([u,11.295,z+1.36],[u,10.65,z-.055],.096,white)
    box(u,8.18,z-.104,.114,7.581,.184,white)
  }
  for(const y of [6.21,8.09,10.27])box(13.923,y,z-.087,4.83,.093,.168,steel)
  for(let i=0;i<6;i++){
    for(let j=0;j<7;j++){
      const y=5.14+.791*j+(j>3?.814:0),u=4.74+i*.985
      box(u,y,z+.166,.19,.212,.079,0x803d22)
      box(u,y+.082,z+.215,.214,.061,.132,0xb45824)
    }
  }
  for(let i=0;i<8;i++)box(11.37+i*.881,13.365,1.02,.105,.163,3.26,steel)
}

function rooftop(m:Model,detail:boolean,section:Section){
  const spots:Record<Section,Vec[]>={
    1:[[83,8.15,12],[106,8.15,22]],
    2:[[17,8.15,16],[49,8.15,12]],
    3:[[-32,8.15,14]],
    4:[[-11,11.86,-24],[-36,11.86,-22],[-61,8.15,-34]]
  }
  const {box}=tools(m,street)
  for(const [x,y,v] of spots[section]){
    box(x,y+.61,v,5.6,1.24,3.08,0xb5b3a7,'plaster')
    box(x,y+1.28,v,5.82,.18,3.33,0x8b9293,'roof')
    if(!detail)continue
    for(const s of [-1,1]){
      box(x,y+.59,v+s*1.56,4.47,.672,.085,smoke)
      for(let j=-1;j<=1;j++)box(x,y+.59+j*.23,v+s*1.65,4.58,.062,.104,steel)
    }
  }
}

/** Four individual footprints share the upper connector and paving. */
export function market(m:Model,blocks:Building[],detail:boolean){
  const edges:Edge[]=[]
  for(const b of blocks){
    const section=sections[b.id]
    if(!section)continue
    const faces=frontage(b)
    edges.push(...faces)
    m.prism(section===3?studioBody(b.plan,faces[20]):b.plan,0,b.height,section===1?0xe0d3bd:tile,'plaster')
    m.prism(b.plan,b.height-.014,.13,0xb0aea8,'roof')
    arcadeSlab(m,faces,detail)
    for(const e of faces){
      if(section===3&&e.index===20)continue
      if(e.arcade)shops(m,e,detail)
      else backWall(m,e,detail)
    }
    if(section===1)plazaEnd(m,faces[16],faces[17],detail)
    if(section===3)studio(m,faces[20],detail)
    if(section===4)upperFour(m,b,faces,detail)
    rooftop(m,detail,section)
  }
  if(!edges.length)return
  pavement(m,detail)
  if(edges.some(e=>e.section===2))link(m,detail)
  for(const a of obstacles(edges)){
    if(a.kind==='scooter')scooter(m,a.f,marketSurface,a.colour!,detail)
    else if(a.kind==='cycle')parkedCycle(m,detail,a.f.q(0,0),marketSurface,a.f.yaw,a.colour!)
    else if(a.kind==='lane')laneLamp(m,detail,a.x,a.v,a.top!)
    else if(a.kind==='hydrant')marketHydrant(m,detail)
    else if(a.kind==='lamp')light(m,a,detail)
    else if(a.kind==='stair')steps(m,detail,a.v)
    else{
      const {box}=tools(m,a.f)
      const h=a.kind==='newel'?3.99:a.kind==='studio'?8.018:8.14
      box(a.x,h/2,a.v,a.w,h,a.d,white,'plaster')
      if(detail&&a.kind!=='studio')box(a.x,.264,a.v,a.w+.044,.317,a.d+.046,smoke,'stone')
    }
  }
}

/** Upper galleries, piers and screens in addition to the four solid cores.
 * Reuse the bent slab outlines. The alley and the bridge underpass stay open. */
export function marketVolumes(blocks:Building[],add:(p:Polygon,bottom:number,top:number)=>void){
  const edges:Edge[]=[]
  for(const b of blocks){
    const section=sections[b.id]
    if(!section)continue
    const faces=frontage(b)
    edges.push(...faces)
    const {deck,back,outline}=arcadePlan(faces)
    add([[...deck,...back]],3.86,4.99)
    add([[...outline,...back]],7.84,8.31)
    if(section===1){
      const f=faces[16],side=faces[17]
      add(footprint({f,x:f.w/2,v:0,w:f.w+.18,d:.51}),0,screenHeight)
      add([[f.q(.016,-.18),side.q(.16,-.006),side.q(side.w+.13,-.006),f.q(.016,-18.37)]],8,14.28)
    }else if(section===2){
      add(footprint({f:street,x:linkX,v:-.86,w:3.42,d:18.38}),3.565,5.04)
    }else if(section===3){
      const {half,x,roof,lip}=portal
      add(footprint({f:studioAxis(faces[20]),x,v:lip/2,w:2*half+.4,d:lip}),7.81,roof)
    }else{
      add([upperPlan(b.plan[0])],7.98,11.88)
      for(const f of faces.slice(17,23))
        add(footprint({f,x:f.w/2,v:f.outer*.46,w:f.w+.15,d:f.outer+.55}),7.98,11.9)
    }
  }
  for(const a of obstacles(edges)){
    if(a.kind==='lane'){
      add(footprint(a),0,a.top!-.25)
      add(footprint({...a,w:.665,d:.665}),a.top!-.33,a.top!+.06)
    }
    if(a.kind==='column'||a.kind==='studio'||a.kind==='newel')
      add(footprint(a),0,a.kind==='newel'?3.99:8.14)
  }
}
