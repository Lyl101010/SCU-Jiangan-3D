import type { Campus, Point, Polygon, Vec } from '../core/types'
import { frame, type Model, type Surface } from './api'
import { apron,apronLevel,diningCenter,diningYaw,noticeRow,paving,signBed,yellowCycles,youthBeds,type YouthBed } from './youthPlan'
import {parkedCycle} from './arenaCycles'

type Zone='south'|'youth'|'canal'|'white'
type Pass={m?:Model;detail:boolean;obstacles?:Polygon[]}
const limestone=0xddd4c0, granite=0xc1b7a6, ash=0x8c8378, cream=0xf0eadc
const red=0xa55d47, sandstone=0xbb7d62, bronze=0x806d50, steel=0xa2a8a3, black=0x42484a
const hedge=0x637643
const script='"KaiTi","STKaiti","Noto Serif CJK SC","Songti SC",serif'

// Mark only the parts of the model that actually touch the walking surface.
// Generating the collision pass never builds meshes, textures or canvas signs.
function at(pass:Pass,origin:Point,yaw:number){
  const {p,q}=frame(origin,yaw)
  const barrier=(u:number,v:number,w:number,d:number)=>{
    if(!pass.obstacles)return
    pass.obstacles.push([[
      q(u-w/2,v-d/2),q(u+w/2,v-d/2),q(u+w/2,v+d/2),q(u-w/2,v+d/2)
    ]])
  }
  const box=(u:number,y:number,v:number,w:number,h:number,d:number,c:number,
             surface:Surface='stone',solid=false)=>{
    if(solid)barrier(u,v,w,d)
    pass.m?.box(p(u,y,v),[w,h,d],c,yaw,surface)
  }
  const beam=(a:Vec,b:Vec,t:number,c:number,h=t,surface:Surface='metal')=>
    pass.m?.beam(p(...a),p(...b),t,h,c,surface)
  return {p,q,yaw,box,barrier,beam}
}
type Site=ReturnType<typeof at>

/** White stone returns and deep rectangular openings with a low central hedge. */
function south(pass:Pass,data:Campus){
  const {m,detail}=pass
  const {p,box,beam,yaw}=at(pass,[37.42,458.06],Math.atan(.25))
  // Reprojecting the front and rear corners in the south gate panorama
  // gives a central opening about 2.38 times the height of one stone portal.
  const depth=4.31,v=0
  // The two gatehouses have horizontal blades on the long elevations and
  // shorter returns over the green glazing at the outer ends.
  for(const s of [-1,1]){
    const x=9.02*s
    for(const k of [-1,1]){
      box(x+k*1.176,3.108,v,.744,6.216,depth,granite,'stone',true)
    }
    // The recessed stone spandrel stops short of the outer face, with a
    // narrow shadow joint at the underside of the full-depth lintel.
    box(x,4.564,v,1.622,1.72,depth-.332,0xb7ad9d)
    box(x,5.822,v,1.627,.816,depth,granite)
    box(x,6.24,v,3.139,.088,depth+.042,ash)
    for(const d of [-1,1]){
      const z=v+d*depth*.5
      if(!detail)continue
      for(const k of [-1,1]){
        for(let j=1;j<7;j++)box(x+k*1.176,j*.904,z+d*.006,.744,.022,.037,ash,'metal')
      }
      box(x,4.563,z-d*.154,1.615,.022,.032,ash,'metal')
      box(x,5.425,z-d*.089,1.614,.032,.18,0x756e63,'metal')
      box(x,3.733,z-d*.097,1.617,.073,.19,0xa79c89)
    }
    if(detail){
      for(const k of [-1,1]){
        for(let i=1;i<6;i++){
          box(x+k*1.551,i*1.053,v,.018,.018,depth,ash,'metal')
        }
        for(const i of [-1,1])box(x+k*1.551,3.126,v+i*.718,.018,6.21,.024,ash,'metal')
      }
      box(x,3.675,v,1.09,.065,.31,0xffe4a4,'lit')
    }

    const house=s*18.83
    box(house,2.096,v,8.11,4.14,5.72,0x28735f,'glass',true)
    box(house,.224,v,8.31,.385,5.86,ash)
    box(s*16.94,4.459,v,12.75,.65,6.59,limestone)
    box(s*16.94,4.811,v,12.83,.09,6.68,ash,'roof')
    for(const u of [10.968,14.53,22.78]){
      box(s*u,2.07,v,.722,4.17,6.43,limestone,'stone',true)
    }
    for(const d of [-1,1]){
      const z=v+d*2.969
      for(let i=0;i<(detail?11:6);i++){
        box(house,.565+i*(detail?.303:.601),z,8.08,.082,.266,detail?0x909993:steel,'metal')
      }
      if(!detail)continue
      for(let i=-3;i<=3;i++)box(house+i*1.18,2.09,z-d*.127,.091,3.73,.153,black,'metal')
      box(s*12.749,3.594,z,2.924,.197,.185,black,'metal')
      for(const h of [3.48,3.97])box(s*12.749,h,z,2.913,.073,.145,steel,'metal')
      for(const u of [10.968,14.53,22.78]){
        for(const h of [1.046,2.091,3.136])box(s*u,h,d*3.218,.711,.021,.028,ash,'metal')
      }
    }
    box(s*12.749,3.955,v,1.716,.061,.33,0xf9dfad,'lit')
    for(const l of [11.47,14.03]){
      box(s*l,.524,v-.59,.21,.974,1.04,steel,'metal',true)
      if(detail)box(s*l,1.022,v-.59,.226,.074,1.07,black,'metal')
    }
    if(detail){
      for(let j=0;j<9;j++)box(s*23.185,.608+j*.369,v,.178,.092,5.79,steel,'metal')
      beam([s*11.042,3.58,v+2.71],[s*14.247,3.58,v+2.71],.102,black)
    }
  }
  box(0,.164,v,14.89,.258,4.35,ash,'stone',true)
  box(0,.36,v,14.79,.268,4.24,0x809046,'plaster')
  box(0,.53,v-1.73,14.68,.52,.745,hedge,'plaster')
  box(0,1.012,v+1.48,14.76,1.48,1.12,0x476238,'plaster')
  if(detail)for(let i=-10;i<=10;i++){
    box(i*.694,.769,v-1.72,.70,.099,.704,i%3?0x718244:0x7e8e47,'plaster')
    box(i*.694,1.749,v+1.47,.70,.096+.054*Math.cos(i*2),1.08,i%3?0x435b32:0x475e2e,'plaster')
  }

  // The exterior inscription is separate from the two deep portal walls.
  box(0,.23,11,26.31,.368,2.03,0x7e604f,'stone',true)
  box(0,1.031,11,25.79,1.389,1.63,red)
  box(0,1.754,11,26.02,.153,1.85,sandstone)
  m?.sign('四川大学',p(0,1.062,11.856),6.58,1.325,yaw,0xf0cd89,script)
  if(detail){
    for(const d of [-1,1]){
      for(let j=-11;j<=11;j++)box(j*1.118,1.038,11+d*.818,.021,1.27,.027,0x82533f,'metal')
      box(0,.464,11+d*.862,25.96,.083,.135,sandstone)
    }
  }
  // Preserve the mapped pools and the water surface. Only their coping and
  // the inner trim are added. The centre pool is reserved for the fountain.
  for(const a of data.areas){
    if(!['w604463305','w604463309','w604463312'].includes(a.id))continue
    const main=a.id==='w604463312',ring=a.plan[0]
    for(let i=0;i<ring.length;i++){
      const [x,z]=ring[i],[e,n]=ring[(i+1)%ring.length]
      const w=Math.hypot(x-e,z-n)
      const rim=at(pass,[x,z],Math.atan2(z-n,e-x))
      rim.box(w/2,.137,0,w+.068,main?.446:.337,main?.88:.612,main?0xa2644f:granite,'stone',true)
      if(detail){
        rim.box(w/2,main?.385:.322,0,w-.01,.103,main?.955:.665,main?sandstone:limestone)
        if(main)for(let j=1.45;j<w-1.1;j+=1.51){
          rim.box(j,.428,0,.025,.028,.935,0x785b4e,'metal')
        }
      }
    }
  }
}

function clippedBed(pass:Pass,f:Site,bed:YouthBed){
  const {x,v,w,d,top,tint}=bed,{box}=f
  const face=bed===signBed
  const y=face?.624:.429
  box(x,.04+y*.5,v,w,y-.08,d,face?0x929591:0x9f8c78,'stone',true)
  box(x,.47,v,w-.178,.301,d-.173,0x47512d,'foliage')
  box(x,(top+.50)/2,v,w-.214,top-.5,d-.242,tint,'foliage')
  if(!pass.detail)return
  for(const s of [-1,1]){
    box(x,y,v+s*(d/2-.064),w,.132,.143,face?0xb3b5ae:limestone)
    box(x+s*(w/2-.064),y,v,.137,.132,d-.14,face?0xb3b5ae:limestone)
    const n=Math.ceil(w/1.18)
    for(let i=1;i<n;i++)box(x-w*.5+w*i/n,y/2+.055,v+s*d*.5,.012,y+.105,.047,0x7b756a)
  }
}

/** The centre of the semicircular dining hall provides the common datum for
 * the flagstaff, paired beds, narrow inlays and the return along the plaza. */
function youth(pass:Pass){
  const {m,detail}=pass, f=at(pass,diningCenter,diningYaw)
  const {p,box}=f
  m?.prism([apron.map(([u,v])=>f.q(u,v))],.003,apronLevel-.003,0xe7dfcd,'youthPaving')
  for(const [u,v,turn,color] of yellowCycles){
    const origin=f.q(u,v)
    at(pass,origin,diningYaw+turn).barrier(0,0,.566,1.76)
    if(m)parkedCycle(m,detail,origin,apronLevel,diningYaw+turn,color)
  }
  for(const bed of youthBeds)clippedBed(pass,f,bed)
  for(let i=0;i<5;i++)cycad(pass,f,signBed.x+(i-2)*2.11,signBed.v-.18+.222*(i%2),false)
  const x=.68,z=69.15
  box(x,.191,z,4.11,.203,3.26,0x736862,'stone',true)
  box(x,.402,z,3.74,.241,2.926,0x9f8c7c)
  box(x,.612,z,3.08,.211,2.48,0xa5846d)
  m?.cylinder(p(x,7.724,z),.123,14.27,steel,'metal',.071,detail?12:7)
  m?.cylinder(p(x,14.90,z),.142,.185,bronze,'metal',.044,detail?10:5)
  if(detail){
    m?.cylinder(p(x,.87,z),.314,.424,0x6a7377,'metal',.182,12)
    m?.cylinder(p(x+.171,7.68,z),.014,13.77,0xddddd1,'metal',.011,5)
    for(const s of [-1,1])box(x,.535,z+s*1.216,2.98,.057,.13,limestone)
  }
  // Lines in the plaza paving follow the axis of the dining hall. A flush
  // inlay leaves the underlying mapped square and its paths in place.
  box(0,.102,paving.center,paving.width,.021,paving.depth,0xe2aa96,'youthPaving')
  for(const u of [-11.08,0,11.08])box(u,.117,paving.center,u===0?.302:.212,.013,paving.depth,0xe6e2d8,'youthPaving')
  for(let i=0;i<paving.bands;i++)box(0,.123,paving.first+i*paving.pitch,22.38,.016,.274,0xe9e5dc,'youthPaving')
  for(const s of [-1,1]){
    // The trunks are generated by the shared tree layer at these same centres.
    // Keep the tree lawns continuous, with narrow, flush stone edging.
    const row=s*16.1
    box(row,.114,49.12,4.05,.065,35.18,0x789047,'plaster')
    for(const end of [-1,1]){
      box(row+end*2.036,.142,49.12,.118,.113,35.27,limestone)
      box(row,.142,49.12+end*17.59,4.01,.113,.116,limestone)
    }
    for(let i=0;i<4;i++){
      const u=s*(10.84+i*.34)
      if(detail){
        box(u,.117,30.55+i*9.88,6.16,.017,.155,limestone)
        box(u,.117,39.93+i*9.88,6.16,.017,.155,limestone)
        box(u-s*2.23,.559,35.3+i*9.88,.42,.341,1.65,cream)
        m?.cylinder(p(row,.141,34.3+i*9.88),.781,.064,0x665242,'plaster',.756,10)
      }
    }
    for(const v of [39.24,59]){
      const pole=row+s*1.35
      f.barrier(pole,v,.31,.31)
      m?.cylinder(p(pole,2.313,v),.084,4.39,0x55595a,'metal',.052,detail?9:5)
      m?.cylinder(p(pole,4.519,v),.184,.221,0xf2e4c1,'lit',.279,detail?10:5)
      m?.cylinder(p(pole,4.68,v),.359,.179,black,'metal',.069,detail?10:5)
    }
  }
  // Two panes per display facing the square. The original notices are
  // illegible, so the inserts only use broad, unlettered colour blocks.
  const {u,first,pitch,total}=noticeRow
  for(let i=0;i<total;i++){
    const v=first+i*pitch
    const {box,barrier}=at(pass,f.q(u,v),diningYaw+Math.PI/2)
    const mahogany=0x753f34,cap=0x582f27
    barrier(0,0,4.88,.277)
    for(const x of [-2.35,0,2.35]){
      box(x,1.267,0,.147,2.411,.164,mahogany,'metal')
      if(detail)box(x,.189,0,.233,.284,.243,granite)
    }
    box(0,2.451,0,4.99,.134,.456,cap,'metal')
    box(0,2.537,0,4.91,.047,.392,mahogany,'metal')
    box(0,1.569,0,4.78,1.541,.126,mahogany,'metal')
    for(let j=0;j<2;j++){
      const x=(j-.5)*2.35
      const accent=i===1&&j||i===5||i===3&&!j
      const tint=i===0?(j?0xc9d696:0x349785):accent?0xb84235:0xe4e3d8
      box(x,1.57,.069,2.151,1.31,.064,tint,'plaster')
      if(!detail)continue
      box(x,1.974,.11,1.85,.119,.024,accent?0xf0ce8e:0x92b4ae,'metal')
      for(const s of [-1,1]){
        box(x+s*.498,1.431,.111,.892,.761,.025,accent?0xc95948:0xefece4,'plaster')
        box(x+s*.498,1.586,.132,.731,.284,.021,accent?0xe7b073:0xbed0c3,'metal')
      }
      box(x,2.363,.085,1.56,.04,.157,0xffecc7,'lit')
    }
  }
}

function bridgeLamp(pass:Pass,f:Site,x:number,v:number){
  const {p,box,barrier,beam}=f,{m,detail}=pass
  barrier(x,v,.328,.328)
  m?.cylinder(p(x,4.72,v),.108,9.072,steel,'metal',.071,detail?10:6)
  // The light head is an inverted triangular frame, inclined over the road.
  const s=v>0?-1:1
  const peak:Vec=[x,8.48,v]
  const corner=(i:number):Vec=>[x+i*.883,10.12,v+s*.73]
  beam(peak,corner(-1),.088,steel)
  beam(peak,corner(1),.088,steel)
  beam(corner(-1),corner(1),.083,steel)
  box(x,9.747,v+.583*s,1.02,.227,.49,black,'metal')
  box(x,9.612,v+.596*s,.91,.078,.417,0xffefc0,'lit')
  if(!detail)return
  m?.cylinder(p(x,.475,v),.181,.52,0x777e7d,'metal',.136,10)
  beam(peak,[x,10.39,v+.86*s],.062,steel)
  for(const i of [-1,1]){
    beam([x,9.48,v],[x+.603*i,9.87,v+.62*s],.043,0x737f83)
    box(x+.277*i,9.287,v+.407*s,.317,.133,.278,black,'metal')
    box(x+.277*i,9.198,v+.407*s,.292,.059,.249,0xffe8b2,'lit')
  }
}

/** The 24 m-wide bridge deck is not centred on the mapped 12.4 m road.
 * Its longer east return accommodates the red pedestrian path. */
function white(pass:Pass,data:Campus){
  const way=data.ways.find(w=>w.id==='w487495696')
  if(!way)return
  const [b,a]=way.path,dx=b[0]-a[0],dz=b[1]-a[1]
  const L=Math.hypot(dx,dz),mid=L/2
  const f=at(pass,a,Math.atan2(-dz,dx)),{box}=f
  box(mid,-.189,1.78,L-.042,.594,24.00,0xb1a796,'stone')
  const n=28
  for(const s of [-1,1]){
    const z=s<0?-10.05:13.622
    const inner=s*6.24
    box(mid,.151,(z+inner)/2,L,.043,Math.abs(z-inner),0xd1c5b3,'paving')
    box(mid,.189,inner,.999*L,.108,.272,0x706e69)
    box(mid,.248,z,L,.226,.587,limestone,'stone',true)
    box(mid,.664,z,L,.672,.159,cream,'plaster')
    box(mid,1.172,z,L,.194,.219,cream,'plaster')
    if(pass.detail){
      box(mid,.92,z-s*.094,L,.042,.047,limestone)
      box(mid,.469,z-s*.094,L,.043,.047,limestone)
    }
    for(let i=0;i<=n;i++){
      const x=.185+(L-.37)*i/n
      box(x,.933,z,.24,1.26,.255,cream,'stone')
      if(!pass.detail)continue
      box(x,1.537,z,.273,.093,.288,limestone)
      box(x,.439,z,.305,.214,.303,limestone)
      if(i===n)continue
      const c=x+(L-.37)/(2*n)
      box(c,.701,z-s*.091,(L-.37)/n-.508,.383,.047,0xe5dfd6,'stone')
      for(const k of [-1,1])box(c+k*.835,1.012,z,.245,.158,.162,cream,'plaster')
      if(i%3===1){
        box(c,.213,inner+s*.155,.73,.119,.116,black,'metal')
        box(c,.264,inner+s*.194,.598,.055,.095,0xffeace,'lit')
      }
    }
    for(const x of [3.76,L-3.76])bridgeLamp(pass,f,x,s*7.83)
  }
  const lane=11.39
  box(mid,.183,lane,L,.018,3.43,0xb54c49,'plaster')
  for(const s of [-1,1]){
    box(mid,.197,lane+s*1.454,L,.013,.097,0xf3eee4,'plaster')
    box(mid,.179,lane+s*1.793,L,.019,.145,0xa65d48,'paving')
  }
}

/** Sloping stone display with a recessed panel. The decorative lines are
 * original abstractions; no photographs, emblems or copied text are used. */
function tablet(pass:Pass,f:Site){
  const {p,box,barrier,beam}=f,{m,detail}=pass
  const half=2.98
  barrier(0,0,6.02,1.46)
  if(!m)return
  const a=p(-half,.128,.72),b=p(half,.128,.72),c=p(half,1.383,-.139),d=p(-half,1.383,-.139)
  const e=p(-half,.128,-.72),g=p(half,.128,-.72),h=p(half,1.383,-.72),k=p(-half,1.383,-.72)
  m.quad(a,b,c,d,red)
  m.quad(g,e,k,h,red)
  m.quad(b,g,h,c,red)
  m.quad(e,a,d,k,red)
  m.quad(d,c,h,k,sandstone)
  const panel=(x:number,t:number,bias=.034):Vec=>p(x,.128+1.255*t+bias*.68,.72-.859*t+bias)
  m.quad(panel(-2.779,.106),panel(2.779,.106),panel(2.779,.907),panel(-2.779,.907),0xd6cbb4,'plaster')
  if(!detail)return
  box(0,.139,0,6.12,.173,1.57,0x814f42)
  beam([-3.03,1.412,-.319],[3.03,1.412,-.319],.689,sandstone,.094,'stone')
  const rule=(x:number,t:number,x2:number,t2:number,w:number,col:number)=>
    m.beam(panel(x,t,.058),panel(x2,t2,.058),.033,w,col,'metal')
  for(const t of [.145,.871])rule(-2.737,t,2.737,t,.031,bronze)
  for(const x of [-2.713,2.713])rule(x,.131,x,.873,.032,bronze)
  for(const x of [-1.94,1.94]){
    for(let j=0;j<7;j++)rule(x-.524,.739-j*.072,x+.36+.137*Math.cos(j),.739-j*.072,.029,0x948575)
  }
  for(let j=0;j<12;j++){
    const x=j*.2-1.2
    const t=(x:number)=>.437+.068*Math.cos(x*5.3)+.074*Math.sin(x*2.37)
    rule(x,t(x),x+.20,t(x+.20),.058,0x908b7b)
  }
  rule(-.58,.722,.58,.722,.075,bronze)
}

/** Cycads in the raised end planters. A frond is a tapered, curved strip. */
function cycad(pass:Pass,f:Site,x:number,z:number,pot=true){
  const {m,detail}=pass
  const {p,box}=f
  if(pot){
    box(x,.342,z,2.35,.599,1.89,red,'stone',true)
    box(x,.678,z,2.19,.162,1.76,0x678541,'plaster')
  }
  if(!m)return
  if(detail&&pot){
    for(const s of [-1,1]){
      box(x,.626,z+s*.904,2.43,.162,.161,sandstone)
      box(x+s*1.169,.626,z,.162,.162,1.75,sandstone)
    }
  }
  m.cylinder(p(x,detail?1.18:.96,z),.198,detail?.917:.49,0x665143,'wood',.149,detail?9:5)
  const count=detail?22:8,steps=detail?5:2
  for(let i=0;i<count;i++){
    const a=i*2.399963+(pot?0:x),dx=Math.cos(a),dz=Math.sin(a)
    const len=(i%2?1.08:1.46)*(pot?1:.91+.127*Math.sin(i+x)),base=detail?1.50:1.18
    const point=(t:number,side:number):Vec=>{
      const w=side*(.018+.133*Math.sin(t*Math.PI))
      const rise=(i%2?1.36:.94)*t-.98*t*t+.155*Math.sin(t*3.14)
      return p(x+dx*t*len-dz*w,base+rise,z+dz*t*len+dx*w)
    }
    for(let j=0;j<steps;j++){
      const t=j/steps,u=(j+1)/steps
      const tint=(pot?[0x48622b,0x668344,0x395e32]:[0x365322,0x314e26,0x214020])[i%3]
      m.quad(point(t,-1),point(t,1),point(u,1),point(u,-1),tint,'plaster')
      if(!pot&&detail&&j>0&&j<steps-1){
        for(const s of [-1,1])m.quad(point(t,s*.41),point(t+.106,s*1.58),
          point(t+.137,s*1.44),point(u,s*.58),tint,'foliage')
      }
    }
  }
}

function goldLamp(pass:Pass,f:Site,x:number,z:number){
  const {m,detail}=pass,{p,barrier}=f
  barrier(x,z,.417,.417)
  if(!m)return
  m.cylinder(p(x,2.31,z),.111,4.494,0xaca794,'metal',.064,detail?9:5)
  if(!detail){
    m.cylinder(p(x,4.69,z),.249,.436,0xdbaa5c,'lit',.122,5)
    return
  }
  m.cylinder(p(x,.381,z),.202,.59,bronze,'metal',.154,9)
  m.cylinder(p(x,4.23,z),.284,.188,bronze,'metal',.246,9)
  for(let i=0;i<5;i++){
    const a=i*Math.PI/2
    const u=i===4?x:x+.437*Math.sin(a), v=i===4?z:z+.437*Math.cos(a),y=i===4?5.09:4.76
    m.beam(p(x,4.168,z),p(u,y-.225,v),.065,.065,bronze)
    m.cylinder(p(u,y-.147,v),.081,.253,0xc18f3f,'metal',.182,7)
    m.cylinder(p(u,y+.022,v),.184,.256,0xf5c06b,'lit',.133,7)
    m.cylinder(p(u,y+.225,v),.143,.211,0xcd9b42,'metal',.014,7)
  }
}

function canal(pass:Pass,data:Campus){
  const yaw=Math.atan(.7675)
  const axis=at(pass,[54.72,41.74],yaw)
  for(const area of data.areas){
    const long=area.id==='w604526845'
    if(!long&&area.id!=='w953475819')continue
    const ring=area.plan[0]
    for(let i=0;i<ring.length;i++){
      const a=ring[i],b=ring[(i+1)%ring.length]
      const length=Math.hypot(b[0]-a[0],b[1]-a[1])
      const f=at(pass,a,Math.atan2(a[1]-b[1],b[0]-a[0]))
      if(length<30){
        // The planted ends flank the middle road crossing. Leave the arch
        // and its stone tablets at the far east end entirely unchanged.
        if(!((long&&a[0]<300&&b[0]<300)||(!long&&a[0]>190&&b[0]>190)))continue
        const w=length-6.91
        f.box(length/2,.221,1.13,w,.322,1.13,0xad7059,'stone',true)
        f.box(length/2,.607,1.13,w,.531,.847,hedge,'plaster')
        for(const x of [2.34,length-2.34])cycad(pass,f,x,1.13)
        continue
      }
      // Short groups of low stone seats sit on the outside of the retained
      // continuous coping. The gaps keep the views and cross paths open.
      const groups=long?5:3
      for(let j=0;j<groups;j++){
        const first=3.38+j*(length-14.97)/(groups-1)
        for(let k=0;k<4;k++){
          const x=first+k*2.74
          f.box(x,.391,.475,.856,.514,.661,0xc2b098,'stone',true)
          if(pass.detail)f.box(x,.654,.475,.843,.055,.648,0xd4c4ae)
        }
      }
    }
  }
  // Locations between the existing rows of trees. Each tablet looks towards
  // the water; its sloping face extends away from the walker at the top.
  for(const u of [34,87.6,151.4,303.96,393.88,465.48,537.68]){
    for(const s of [-1,1]){
      const f=at(pass,axis.q(u,s<0?-10.27:10.82),yaw+(s<0?0:Math.PI))
      tablet(pass,f)
    }
  }
  for(const u of [69.66,178.74,285.62,411.5,519.63]){
    for(const s of [-1,1])goldLamp(pass,axis,u,s<0?-10.28:10.91)
  }
}

const places:Record<Zone,(pass:Pass,data:Campus)=>void>={south,youth,canal,white}

/** Build a complete replacement for one zone only. */
export function publicPlaces(m:Model,data:Campus,detail:boolean,zone:Zone){
  places[zone]({m,detail},data)
}

/** These solid footprints are independent of the currently loaded LOD. */
export function publicBarriers(data:Campus):Polygon[]{
  const obstacles:Polygon[]=[]
  for(const draw of Object.values(places))draw({detail:false,obstacles},data)
  return obstacles
}
