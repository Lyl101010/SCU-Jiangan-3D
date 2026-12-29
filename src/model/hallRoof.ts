import type {Site} from './teaching'
import type {Vec} from '../core/types'
import {classroomEnd,panel} from './auditoriumPlan'

const {a,b,top,lip,root}=panel
const slab=top+.134
const silver=0xb9bcba, charcoal=0x3c474a, coping=0xcfcaba
const sill=17.06
const deck=top+.37

/** Two separate strips. A4 shows eleven transverse joints on both.
 * UV units are whole panes, as on the curved B-D skylights. */
function strips(s:Site,detail:boolean){
  const {box,p,m}=s
  const rear=.57, front=17.78, y=top+.69
  for(const [l,r] of [[a+.068,a+3.232],[b-3.01,b-.094]]){
    box(l,r,slab-.106,y-.047,rear,front,0x536063,'metal')
    m.quad(p(l,y,rear),p(l,y,front),p(r,y,front),p(r,y,rear),0x99c0c1,
      'skylight',[0,0,0,12,1,12,1,0])
    for(const x of [l,r])box(x-.043,x+.043,y-.108,y+.046,rear-.04,front+.04,silver,'metal')
    for(const z of [rear,front])box(l,r,y-.094,y+.052,z-.039,z+.039,0x98a4a3,'metal')
    if(detail)for(let j=1;j<12;j++){
      const z=rear+(front-rear)*j/12
      box(l,r,y-.018,y+.038,z-.036,z+.036,0x637678,'metal')
    }
  }
}

/** The broad middle field is lighter than the membrane behind the hall.
 * Its raised curb stops inside the drip and the two opaque side cheeks. */
function foldedRoof(s:Site,detail:boolean){
  const {box}=s
  const l=a+3.42,r=b-3.27,front=lip-1.27
  box(l,r,slab-.048,deck,root+.33,front,0xd7ccbb,'roof')
  for(const x of [l,r])box(x-.126,x+.126,slab-.09,deck+.051,root+.21,front+.128,0x817869,'roof')
  box(l+.126,r-.126,slab-.023,deck+.051,front-.124,front+.128,0x817869,'roof')
  for(const x of [a+.137,b-.137])
    box(x-.124,x+.124,top+.015,slab+.075,root,lip-.13,coping)
  box(a+.258,b-.258,top+.017,slab+.075,lip-.245,lip-.04,coping)
  if(!detail)return
  for(let j=1;j<4;j++){
    const x=l+j*(r-l)/4
    box(x-.023,x+.023,deck-.021,deck+.012,root+.36,front-.124,0x998f83,'roof')
  }
  for(let j=1;j<6;j++){
    const z=front-j*(front-root-.33)/6
    box(l+.127,r-.127,deck-.018,deck+.009,z-.023,z+.023,0xa89c8c,'roof')
  }
}

/** Small pairs of hoods on open supports. The number and placement are
 * visible from above. Only approximate envelopes are known underneath. */
function pair(s:Site,x:number,z:number,y:number,detail:boolean){
  const {box,beam}=s
  box(x-1.16,x+1.16,y-.01,y+.16,z-1.13,z+1.28,0x625b53,'metal')
  box(x-1.11,x+1.12,y+.16,y+1.08,z-1.11,z-.48,0xc8c7c3,'metal')
  for(const u of [x-.544,x+.544]){
    box(u-.435,u+.435,y+.16,y+.79,z-.481,z+.954,0x393835,'metal')
    box(u-.38,u+.38,y+.78,y+1.014,z-.16,z+.71,0xebe5d6,'metal')
    if(!detail)continue
    for(const d of [-1,1]){
      const side=u+d*.377
      beam([side,y+.778,z-.16],[side,y+.965,z+.211],.139,.104,0xede9d4)
      box(side-.049,side+.049,y+.162,y+.43,z+.954,z+1.14,0x9f5136,'metal')
    }
    box(u-.331,u+.331,y+.246,y+.715,z+.95,z+.993,0x191f20,'metal')
    box(u-.071,u+.071,y+.291,y+.641,z+.992,z+1.047,0x805744,'metal')
  }
}

// The long glazed strip is square to the rear wall, not the lake edge.
function gallery(s:Site,detail:boolean){
  const {m,p,prism,beam,box}=s
  const x=classroomEnd+.18
  const rear=(u:number)=>-26.94+(178.36-u)*.0364
  const v=6.56
  const A=rear(x), B=rear(175.53), C=rear(177.77)
  prism([[x,A],[x,A+v],[175.53,B+v],[177.77,C]],sill-.052,sill+.49,0x526061,'metal')
  const pt=(u:number,z:number):Vec=>[u,sill+.542,z]
  const world=(v:Vec)=>p(...v)
  const corners=[pt(x,A),pt(x,A+v),pt(175.53,B+v),pt(177.77,C)]
  const [a,b,c,d]=corners.map(world)
  m.quad(a,b,c,d,0x83a8ac,'skylight',[0,0,0,6,32,6,32,0])
  for(let i=0;i<4;i++)beam(corners[i],corners[(i+1)%4],.16,.17,coping)
  if(detail){
    beam([x,sill+.224,A+v+.016],[175.53,sill+.224,B+v+.016],.086,.21,0xb5b2ab)
    // A broad paler rectangle is visible beside the small room in A4 and B8.
    prism([[154.59,-13.64],[163.83,-13.77],[164,-7.82],[153.81,-7.09]],
      sill-.025,sill+.012,0x72695f,'roof')
    box(151.24,153.81,sill-.01,sill+.013,-13.09,-7.81,0x544e47,'roof')
  }
}

function room(s:Site,detail:boolean){
  const {box,beam}=s
  const x=144.16,r=148.24,far=-13.27,z=-6.38,cap=19.61
  box(x,r,sill-.023,cap-.07,far,z,0xaaa69b)
  box(x-.07,r+.07,cap-.074,cap,far-.07,z+.07,coping,'roof')
  box(x+.114,r-.114,cap-.014,cap+.014,far+.1,z-.1,0x867b67,'roof')
  if(!detail)return
  box(x-.62,x+.013,sill-.03,sill+.28,-11.34,-9.83,0xb5aca0)
  box(x-.36,x+.01,sill+.27,sill+1.934,-11.1,-9.94,charcoal,'metal')
  box(x-.823,x+.03,sill+1.91,sill+2.015,-11.28,-9.74,silver,'metal')
  box(r-.297,r-.214,sill-.023,cap+.004,z+.027,z+.121,silver,'metal')
  beam([r-.256,cap-.11,z-.038],[r-.256,cap-.11,z+.107],.09,.09,silver)
}

function equipment(s:Site,detail:boolean){
  const {box,m,p,beam}=s
  const h=19.49
  const units=(u:number,v:number,n:number,across:boolean)=>{
    const dx=across?1.26:0, dz=across?0:1.26
    for(let i=0;i<n;i++){
      const a=u+i*dx,z=v+i*dz
      box(a-.607,a+.607,sill+.09,h,z-.611,z+.611,0x7d8585,'metal')
      box(a-.621,a+.622,h,h+.085,z-.62,z+.62,0xc7c9cb,'metal')
      box(a-.632,a+.627,sill-.015,sill+.168,z-.65,z+.65,charcoal,'metal')
      if(across)box(a-.501,a+.501,sill+.223,h-.102,z+.59,z+.633,charcoal,'metal')
      else box(a-.632,a-.58,sill+.224,h-.112,z-.562,z+.562,0x2c3437,'metal')
      if(!detail)continue
      m.cylinder(p(a,h+.116,z),.483,.088,0x242f31,'metal',.483,12)
      m.cylinder(p(a,h+.17,z),.12,.054,0x97a4a4,'metal',.12,8)
      box(a-.436,a+.436,h+.148,h+.18,z-.02,z+.02,0x879597,'metal')
      box(a-.02,a+.02,h+.148,h+.18,z-.436,z+.436,0x879597,'metal')
    }
  }
  units(167.19,-11.95,4,false)
  units(168.68,-15.93,4,true)
  if(!detail)return
  const line:Vec[]=[[167.19,17.95,-7.62],[167.19,17.31,-4.86],[164.72,17.31,-4.86],
    [164.72,17.31,-13.51],[168.44,17.31,-13.51],[168.44,18.81,-15.47]]
  for(let i=1;i<line.length;i++)beam(line[i-1],line[i],.28,.211,0xeae6d8)
  for(const z of [-5.9,-9.31,-12.31])box(164.46,164.99,sill-.023,17.25,z-.073,z+.073,0x898a88)
}

export function hallRoof(s:Site,detail:boolean){
  foldedRoof(s,detail)
  strips(s,detail)
  pair(s,148.45,1.68,deck,detail)
  pair(s,161.94,1.71,deck,detail)
  gallery(s,detail)
  room(s,detail)
  pair(s,164.09,-16.25,sill,detail)
  equipment(s,detail)
}
