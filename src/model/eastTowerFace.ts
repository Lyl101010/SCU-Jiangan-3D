import type {Building} from '../core/types'
import type {Model} from './api'
import type {Face} from './residenceFace'
import {sixBase,sixScreen,sixGlass,sixLamp} from './eastSix'
import {eastSixGate,eightCap,eightId,sixBays} from './eastTowerPlan'

const cream=0xf4efe4, zinc=0xb6b9b6, iron=0x36454a
const white=0xf2f0eb
const panes=[0x395462,0x4f6974,0x3c5767,0x2f444e,0x456174,0x647980,0x455b69]

/** Opening-by-opening reconstruction of the seven-bay project elevation
 * and the four-bay return on No. 6. Horizontal scaling happens once in
 * elevation(), so louvres, glazing and their reveals stay registered. */
export function towerFace(m:Model,b:Building,f:Face,i:number,detail:boolean,front:boolean){
  const {w,face,box,shelf,returnWall}=f
  const H=b.height,plinth=eastSixGate.plinth
  const tallCap=b.id===eightId&&front
  const step=(H-.64-plinth)/(b.floors-2)
  const coral=0xeca38f,tile=detail?'residenceTile':'mosaic'
  for(const {j,opening,span,pitch,left,x,inGate,low,width,half,center} of sixBays(w,front)){
    const mid=(H+low)/2
    // First floor and the lower pair of windows stop at the portal.
    if(front&&!inGate)sixBase(m,f,j,x,width,detail)
    else if(!inGate){
      face(x,low*.51,.091,width*.81,low*.60,0x394b4f,'darkGlass')
      if(detail){
        for(let l=-2;l<=2;l++)face(x+l*width*.149,low*.51,.119,.061,low*.60,iron,'metal')
        face(x,low*.51,.135,width*.81,.045,zinc,'metal')
      }
    }
    if(opening){
      // The central slot is much darker than the outer wall but
      // does not form a solid ribbon of glazing across the façade.
      face(center,mid,.077,width,H-low,0x86433a,'plaster')
      const windowX=left+pitch*.839
      for(let k=2;k<b.floors;k++){
        const y=plinth+(k-2)*step
        const seed=i*503+j*37+2*k
        const light=sixLamp(seed)
        if(detail){
          sixGlass(m,f,center-width*.23,y+step*.51,width*.455,step*.57,.14,0x392f36,seed,2,light,front)
          sixGlass(m,f,windowX,y+step*.51,pitch*.163,step*.518,.14,0x455b69,seed+1,2,sixLamp(seed+1),front)
        }else{
          face(center-width*.23,y+step*.51,.14,width*.455,step*.57,0x392f36,light?'lit':'darkGlass')
          face(windowX,y+step*.51,.14,pitch*.163,step*.518,0x455b69,sixLamp(seed+1)?'lit':'glass')
        }
        const band=Math.max(y,low)
        if(y+step*.19>band)face(center,(y+step*.19+band)/2,.81,width,y+step*.19-band,coral,tile)
        if(!detail)continue
        shelf(center,y+step*.19,width,.04,.81,coral)
        if(y>=low)shelf(center,y,width,.04,.81,0x704037)
        face(windowX,y+step*.51,.19,.055,step*.52,iron,'metal')
        if(k%4===1)face(windowX+pitch*.038,y+step*.59,.201,pitch*.073,step*.36,0x8c9a9c,'glass')
        for(const l of [-1,0,1])face(center-width*.23+l*.52,y+step*.51,.226,.061,step*.57,iron,'metal')
      }
      for(const dir of [-1,1]){
        const px=center+dir*half
        const side=px+dir*.175
        // Close both the inside and the street side of the projecting
        // rib. Without the outer return the underside of each landing
        // is visible through the edge at grazing angles.
        returnWall(px,low,H,dir<0?.82:.077,dir<0?.077:.82,coral)
        face(side,mid,.82,.35,H-low,coral,tile)
        returnWall(px+dir*.35,low,H,dir<0?0:.82,dir<0?.82:0,coral)
        shelf(side,low,.35,.82,0,0xb87563)
        shelf(side,H,.35,0,.82,coral)
      }
      if(tallCap)box(center,H-.69,.203,width,.45,.42,coral)
      else box(center,H-.22,.43,width,.52,.87,coral)
      continue
    }
    face(x,mid,.063,width,H-low,0xb6aca1,tile)
    const divider=span*.192
    face(x,mid,1.043,divider,H-low,0xe5e5df,tile)
    for(const d of [-1,1]){
      const edge=x+d*half
      face(edge-d*.096,mid,1.024,.196,H-low,white,tile)
      if(!detail)continue
      returnWall(edge,low,H,.055,1.024,white)
      returnWall(x+d*divider*.5,low,H,.055,1.043,cream)
    }
    if(detail){
      const bottom=front?Math.max(plinth,low):low
      sixScreen(m,f,x,divider,bottom,H-.50,b.floors-(front?2:1))
      if(front&&!inGate)sixScreen(m,f,x,divider,low,low+3.16,1)
    }
    for(let k=inGate?2:1;k<b.floors;k++){
      const y=k===1?low:plinth+(k-2)*step
      const h=k===1?(front?3.16:plinth-low):step
      const sill=Math.max(y,low)
      const rail=k===1?(front?.93:.46):.947
      const c=k===1?0xbebeb4:white
      face(x,(sill+y+rail)/2,1.018,width,y+rail-sill,c,tile)
      for(const d of [-1,1]){
        const cx=x+d*span*.223
        const g=panes[(2*j+3*k+d+1)%panes.length]
        const seed=i*503+j*37+2*k+(d+1)/2
        const light=sixLamp(seed)
        if(!detail)face(cx,y+h*.506,.15,span*.255,h*.834,g,light?'lit':'darkGlass')
        else{
          sixGlass(m,f,cx,y+h*.506,span*.255,h*.834,.15,g,seed,1,light,front)
          face(cx,y+h*.55,.174,.069,h*.75,iron,'metal')
          face(cx,y+h*.72,.19,span*.254,.079,iron,'metal')
          if((j+k+d)%6===1)face(cx+d*.445,y+h*.523,.204,.72,h*.386,0x849293,'glass')
        }
      }
      if(!detail)continue
      if(k===1&&front){
        shelf(x,y,width,.018,1.043,0xb2b4ad)
        shelf(x,y+h,width,1.043,.018,0x948f89)
        face(x,y+h+(plinth-y-h)*.5,1.019,width,plinth-y-h,0x758084,'stone')
      }
      if(sill===y)shelf(x,y+.106,width,.055,1.025,white)
      shelf(x,y+rail,width,.055,1.053,cream)
      if(sill===y)face(x,y+.059,1.05,width,.054,0x888e90,'metal')
      for(let q=0;q<2;q++)face(x,y+rail+.13+q*.166,1.06,width,.052,zinc,'metal')
      for(let q=0;q<8;q++)face(x+(q-3.5)*width*.116,y+rail+.15,1.069,.04,.291,zinc,'metal')
    }
    if(tallCap){
      const h=eightCap+.5
      box(x,H+eightCap-h/2-.085,.526,width,h-.03,1.08,white,tile)
      box(x,H+eightCap-.05,.535,width+.04,.10,1.12,0x7e8585,'metal')
    }else{
      face(x,H-.19,1.02,width,.62,white,tile)
      if(detail)box(x,H-.031,.50,width,.18,1.14,white)
    }
  }
}
