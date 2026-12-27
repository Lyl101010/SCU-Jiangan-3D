import {type Triangles,seeded,signedArea} from '../core/geometry'
import {pavingLevel} from '../core/elevation'
import type {Area,Point,Ring} from '../core/types'
import {thirdPlan} from '../core/eastThirdPlan'
import {courtPlan,eastApron,courtWall,sixWall} from '../model/eastCourtPlan'

const {course,band}=courtPlan
export const eastSpan=course*12

export const residenceGrid={span:2.56,columns:20,rows:10,rotation:76*Math.PI/180}

// East 6, March 2024 drill, image 4. A long joint crosses the lowest
// riser at u = 23.625 and shifts 0.17 m to the left per metre outwards.
// Undo the shared tile map rotation here, retaining its 1:2 stagger.
const turn=residenceGrid.rotation-Math.atan(.17)
const scale=residenceGrid.span/residenceGrid.columns/.305
const c=Math.cos(turn)*scale,s=Math.sin(turn)*scale
export function sixSlabs(out:Triangles,a:Area){
  const start=out.uvs.length
  out.face(a.plan,.056,0xe6ecff)
  for(let i=start;i<out.uvs.length;i+=2){
    const [u,v]=sixWall.local([out.uvs[i],out.uvs[i+1]])
    const x=u-23.625,y=v-2.23
    out.uvs[i]=c*x-s*y
    out.uvs[i+1]=s*x+c*y
  }
}

/** The first four rows of small grey stones follow the asphalt edge.
 * The rest of the court has longer blocks, with one light transverse
 * course. Keep the same metre basis across the two mapped drives. */
export function eastSlabs(out:Triangles,a:Area){
  const border=a.id==='east-border',bar=a.id==='east-band',rim=a.id==='east-rim'
  const start=out.uvs.length
  out.face(a.plan,rim?.115:.056,rim?0xb6b4ac:bar?0xe9dfd6:border?0xd3d1d0:0xdacaba)
  for(let i=start;i<out.uvs.length;i+=2){
    const [u,v]=(rim?courtWall:eastApron).local([out.uvs[i],out.uvs[i+1]])
    out.uvs[i]=rim?u*.42:border?u:u-band+.5*course
    out.uvs[i+1]=rim?v*.5:border?v+.117:v*.5
  }
  // The driveway sits 11 mm lower. Close the visible edge so oblique
  // rays cannot reach the grass between two adjoining horizontal faces.
  if(border){
    // The same stones cross two mapped layers. Do not extrude either
    // the cut between them or the back edge against the next stones.
    const ring=a.plan[0],reverse=signedArea(ring)>0
    for(let i=0;i<ring.length;i++){
      const j=(i+1)%ring.length
      const a=ring[reverse?j:i],b=ring[reverse?i:j]
      const l=eastApron.local(a)[0],r=eastApron.local(b)[0]
      if(Math.min(l,r)>courtPlan.borderDepth-.016||Math.abs(l-r)>courtPlan.borderDepth-.025)continue
      out.quad([a[0],.03,a[1]],[b[0],.03,b[1]],[b[0],.056,b[1]],[a[0],.056,a[1]],0x787168,.84)
    }
  }
  if(rim)out.sides(a.plan,-.02,.115,0xaaa69f,.71)
}

// A muted, nearly neutral mineral surface. Colour and proportion are
// supplied by the mesh. One repeating image covers all of the finishes.
export function eastGranite(c:CanvasRenderingContext2D,n:number){
  const rnd=seeded(12556),w=n/12
  c.fillStyle='#716d64'
  c.fillRect(0,0,n,n)
  for(let j=0;j<12;j++)for(let i=0;i<12;i++){
    const x=i*w,y=j*w
    const value=207+16*rnd(),warm=5*rnd()-2.5
    const stone=c.createLinearGradient(x,y,x+w,y+.6*w)
    const tint=(a:number)=>'rgb('+(value+a+warm)+','+(value+a)+','+(value+a-1-warm)+')'
    stone.addColorStop(0,tint(1))
    stone.addColorStop(.26+.39*rnd(),tint(8*rnd()-3))
    stone.addColorStop(1,tint(-4))
    c.fillStyle=stone
    c.fillRect(x+.41,y+.26,w-.82,w-.52)
    c.fillStyle='rgba(255,252,249,.58)'
    c.fillRect(x+.48,y+.38,.76,w-.92)
    c.fillRect(x+1.04,y+.4,w-1.83,.53)
    c.fillStyle='rgba(63,53,46,.24)'
    c.fillRect(x+w-1.16,y+.4,.75,w-.85)
    c.fillRect(x+.61,y+w-.82,w-1.67,.56)
    for(let k=0;k<21;k++){
      c.fillStyle=k%3?'rgba(93,79,64,.27)':'rgba(250,246,238,.56)'
      c.fillRect(x+rnd()*w,y+rnd()*w,.28+.9*rnd(),.22+.72*rnd())
    }
  }
  const im=c.getImageData(0,0,n,n)
  for(let i=0;i<im.data.length;i+=4){
    const v=(rnd()+rnd()-1)*31
    im.data[i]+=v
    im.data[i+1]+=v
    im.data[i+2]+=v
  }
  c.putImageData(im,0,0)
}

/** The walk, the slim border and the front all use the same surface
 * height. Emit vertical returns only where this paving ends. The existing
 * path is 18 mm higher and the wall-side kerb 23 mm higher. */
export function eightLips(out:Triangles,areas:Area[]){
  type Edge={a:Point;b:Point;level:number}
  const edges=new Map<string,Edge>()
  const key=(a:Point,b:Point)=>a[0]<b[0]||a[0]===b[0]&&a[1]<b[1]?a+'/'+b:b+'/'+a
  const visit=(row:Area,old:boolean)=>{
    for(const ring of row.plan){
      for(let j=0;j<ring.length;j++){
        const a=ring[j],b=ring[(j+1)%ring.length]
        if(old&&(a[0]<-5||a[0]>32||a[1]<-562||a[1]>-517))continue
        const k=key(a,b),edge=edges.get(k)
        if(old){
          if(edge)edge.level=row.layer==='curb'?pavingLevel.curb:.074
        }else if(edge)edges.delete(k)
        else edges.set(k,{a,b,level:0})
      }
    }
  }
  for(const a of areas)if(a.id.startsWith('eight-'))visit(a,false)
  for(const a of areas)if(a.layer==='curb'||a.layer==='path')visit(a,true)
  for(const {a:[x,z],b:[u,v],level} of edges.values()){
    const top=pavingLevel.plaza
    out.quad([x,level,z],[u,level,v],[u,top,v],[x,top,z],0x91877d,.81)
  }
}

/** Keep the dark residential walk off the car network. Its top shares
 * the path grade with the paler paving on either side of the grass.
 * Each outer edge receives one return. Emit none at the common joint. */
export function thirdSlabs(road:Triangles,light:Triangles,areas:Area[],wall:Ring){
  const row=thirdPlan(wall),[x,z]=wall[0]
  const c=(wall[7][0]-x)/row.width,s=(wall[7][1]-z)/row.width
  const edges=new Map<string,{a:Point,b:Point,level:number}>()
  const key=(a:Point,b:Point)=>a[0]<b[0]||a[0]===b[0]&&a[1]<b[1]?a+'/'+b:b+'/'+a
  const y=.074
  for(const part of areas){
    if(part.id!=='third-apron'&&part.id!=='third-aisle'&&part.id!=='third-lane')continue
    if(part.id==='third-lane')road.face(part.plan,y,0x787a7b)
    else{
      const start=light.uvs.length
      light.face(part.plan,y,part.id==='third-aisle'?0xe1dcd2:0xe4d9c8)
      for(let i=start;i<light.uvs.length;i+=2){
        const a=light.uvs[i]-x,b=light.uvs[i+1]-z
        light.uvs[i]=(a*c+b*s)*course/.58
        light.uvs[i+1]=(a*s-b*c)*course/.43
      }
    }
    const ring=part.plan[0],reverse=signedArea(ring)>0
    for(let i=0;i<ring.length;i++){
      const j=(i+1)%ring.length
      const a=ring[reverse?j:i],b=ring[reverse?i:j],k=key(a,b)
      if(edges.has(k))edges.delete(k)
      else edges.set(k,{a,b,level:0})
    }
  }
  for(const a of areas)if(a.layer==='curb')for(const r of a.plan){
    for(let i=0;i<r.length;i++){
      const [u,v]=r[i]
      if(u<130||u>214||v< -446||v> -352)continue
      const e=edges.get(key(r[i],r[(i+1)%r.length]))
      if(e)e.level=pavingLevel.curb
    }
  }
  for(const {a:[x,z],b:[u,v],level} of edges.values())
    light.quad([x,level,z],[u,level,v],[u,y,v],[x,y,z],0x948e83,.82)
}
