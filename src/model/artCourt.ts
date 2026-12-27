import type {Point,Ring,Vec} from '../core/types'
import type {Model} from './api'
import {doorL,doorR,front} from './artGalleryPlan'
import {border,datum,garden,hedge,lamp,stations,walkLeft,walkRight} from './artCourtPlan'
import {artBeds} from './artBeds'
import {galleryGarden} from './artGalleryGarden'

const paving:Ring=[[-591.4,184.97],[-586.85,178.03],[-541.75,178.03],
  [-541.75,189.14],[-552.8,188.36],[-557,184.41],...walkRight.slice(0,-1).reverse() as Ring]
const grasses:Ring[]=[
  [[-588.85,178.16],[doorL-.22,front],[doorL-.22,180.96],
    ...walkLeft.slice(1,8).reverse() as Ring,[-590.96,184.61]],
  [[doorR+.23,front],[-555.76,front],[-555.92,179.75],[-556.34,180.7],
    ...walkLeft.slice(9).reverse() as Ring,[-566.2,182.01],[doorR+.24,181.08]],
  [...walkRight.slice(1) as Ring,[-557,185.68],[-557.5,186.7],[-557,188.5],
    [-552.2,189.7],[-549.88,194.82],[-562.69,203.21],[-574.31,201.7],[-583.88,188.43]]
]

function displayWall(m:Model,detail:boolean){
  m.prism(border,.069,.31,0xbdb7ad,'stone')
  m.prism(border,.379,.038,0x695238,'plaster')
  const n=stations.length-1
  const pt=(i:number,h:number,s=0):Vec=>{
    const {x,z,nx,nz}=stations[i]
    return [x+s*nx,h,z+s*nz]
  }
  for(let i=0;i<n;i++){
    const a=stations[i].h,b=stations[i+1].h
    const low=datum+.043
    m.quad(pt(i,low),pt(i+1,low),pt(i+1,b),pt(i,a),0xffffff,'artPrint',
      [i/n,0,(i+1)/n,1],[.91,.91,1.19,1.19])
    m.quad(pt(i+1,low,.076),pt(i,low,.076),pt(i,a,.076),pt(i+1,b,.076),0xb8b6b0,'plaster')
    m.quad(pt(i,a),pt(i+1,b),pt(i+1,b,.076),pt(i,a,.076),0xeeeeeb,'metal')
    m.quad(pt(i,datum),pt(i+1,datum),pt(i+1,low),pt(i,low),0x938e84,'metal')
    if(!detail)continue
    m.quad(pt(i,a-.031,-.006),pt(i+1,b-.031,-.006),pt(i+1,b+.003,-.006),
      pt(i,a+.003,-.006),0xfefdfa,'metal')
    if(i%4===0)m.beam(pt(i,.41,.096),pt(i,a-.012,.096),.048,.048,0x757674,'metal')
  }
  for(const i of [0,n]){
    const y=stations[i].h
    m.quad(pt(i,datum),pt(i,datum,.076),pt(i,y,.076),pt(i,y),0xd4d4d0,'metal')
  }
}

// The stone wall and gallery photographs show the same flared light
// with a narrow pole. Only the outer silhouette is known.
function lantern(m:Model,detail:boolean){
  const [x,z,h]=lamp
  const metal=0x393e39
  m.cylinder([x,h*.5,z],.065,h-.052,metal,'metal',.046,detail?12:6)
  m.cylinder([x,h-.394,z],.071,.154,metal,'metal',.116,10)
  m.cylinder([x,h-.182,z],.106,.298,0xe4e5ce,'lit',.362,detail?20:9)
  m.cylinder([x,h-.043,z],.365,.061,metal,'metal',.406,detail?20:9)
  if(detail){
    m.cylinder([x,h-.012,z],.368,.025,0x767970,'metal',.16,20)
    for(let i=0;i<5;i++){
      const a=i*2*Math.PI/5
      m.beam([x+.105*Math.cos(a),h-.34,z+.105*Math.sin(a)],
        [x+.374*Math.cos(a),h-.049,z+.374*Math.sin(a)],.026,.027,metal,'metal')
    }
  }
}

export function artCourt(m:Model,detail:boolean){
  m.prism([paving],.056,.062,0xdccbb7,'paving')
  m.prism([[[-558,186.7],[-548.93,187.71],[-547.76,220.5],[-564.64,202.13]]],
    .019,.086,0x88994f,'grass')
  for(const lawn of grasses)m.prism([lawn],.069,.056,0x749547,'grass')
  // Granite strip at the tangent between the long gallery walk
  // and the curve at the bottom of the sign.
  const a=walkLeft.at(-1)!,b=walkRight.at(-1)!
  m.quad([a[0],.123,a[1]],[b[0],.123,b[1]],[b[0]+.18,.123,b[1]],[a[0]+.18,.123,a[1]],0xaf9b8b,'stone')
  for(const edge of [walkLeft,walkRight]){
    for(let i=1;i<edge.length;i++){
      const [u,v]=edge[i-1],[s,t]=edge[i]
      m.beam([u,.122,v],[s,.122,t],.083,.051,0xccbca7,'stone')
    }
  }
  displayWall(m,detail)
  m.prism(garden,.029,.244,0x85795d,'stone')
  m.prism(garden,.273,.03,0x6e592b,'plaster')
  for(let i=1;i<hedge.length;i++){
    const [a,u]=hedge[i-1],[b,v]=hedge[i]
    m.beam([a,.25,u],[b,.25,v],.11,.064,0xa59a7a,'stone')
  }
  lantern(m,detail)
  artBeds(m,detail)
  galleryGarden(m,detail)
}
