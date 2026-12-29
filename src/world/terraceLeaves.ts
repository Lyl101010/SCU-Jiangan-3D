import type * as T from 'three'
import {seeded} from '../core/geometry'
import {upperBeds,upperSection} from '../model/libraryUpper'
import {shoreHeight} from '../model/shore'
import {lowCrowns,lakeBeds,crownExtent,rootY} from '../model/libraryHedges'
import {hedge,terraceFrame,terraceYaw} from '../model/libraryTerrace'
import type {Materials} from './materials'
import {hedgeMesh} from './quayLeaves'
import {hedgeProjection} from './terraceLight'

// Only the library hedge has a sight line from the opposite bank.
// A telephoto view resolves leaves at the same angular size as a walk.
export {hedgeProjection}
export function hedgeDistance(x:number,z:number,lens:number){
  return Math.hypot(x+211,Math.max(11-z,0,z-55))*Math.min(1,hedgeProjection/lens)
}

/** Short branches, some angled downward after trimming. Use both faces,
 * ends and the upper surface so the hedge holds up from the steps and
 * also when walking behind it. The broadleaf image is already loaded. */
export function terraceLeaves(atlas:T.Texture,m:Materials){
  const position:number[]=[],uv:number[]=[],color:number[]=[],indices:number[]=[]
  const random=seeded(405988)
  const {p}=terraceFrame
  function spray(u:number,y:number,v:number,yaw:number,tilt:number,light:number,scale=1){
    const w=(.24+.197*random())*scale,h=(.22+random()*.19)*scale
    const cs=Math.cos(yaw),sn=Math.sin(yaw),co=Math.cos(tilt),si=Math.sin(tilt)
    const cell=Math.floor(random()*3)
    const lum=light*(.62+random()*.77)
    const tint=.67+.64*random()
    const base=position.length/3
    for(const [a,b] of [[0,0],[1,0],[1,1],[0,1]]){
      const across=(a-.5)*w,out=(b-.5)*h*si
      position.push(...p(u+across*cs-out*sn,y+(b-.5)*h*co,v+across*sn+out*cs))
      uv.push((cell+.015+.97*a)*.25,(1.015+.97*b)*.5)
      const t=lum*(.6+.56*b)
      color.push(t*.169*tint,t*.301,t*.044*tint)
    }
    indices.push(base,base+1,base+2,base,base+2,base+3)
  }
  const [a,b,v,w]=hedge
  const count=Math.ceil((b-a)/.092)
  for(let i=0;i<count;i++){
    const u=a+(b-a)*(i+.5)/count+.065*(random()-.5)
    const top=.805+.023*Math.cos(u*3.178)+.021*Math.sin(u*5.47)
    for(const sign of [-1,1]){
      for(let j=0;j<5;j++){
        const y=.116+(top-.19)*j/4+.067*(random()-.5)
        const off=(w*.47+.041*random())*sign
        spray(u,y,v+off,(random()-.5)*1.2,sign*(.12+.44*random()),.47+y*.98)
      }
      for(const shift of [.073,.237])
        spray(u,top+.063*(random()-.5),v+sign*shift,random()*1.43-.75,sign*(.95+.89*random()),1.49)
    }
  }
  for(const u of [a,b])for(let j=0;j<62;j++)
    spray(u,.09+.652*random(),v+w*(random()-.5),1+random(),.65*(random()-.5),.84)
  const {second,landing,lawn}=upperSection
  for(const [l,r] of upperBeds){
    for(let i=0;i<45;i++){
      const u=l+.126+(r-l-.252)*i/44
      const depth=landing-second
      for(const side of [-1,1]){
        const edge=(landing+second)*.5+side*(depth*.5-.173)
        spray(u,lawn+.236,edge,random()-.5,side*.47,.954)
        spray(u,lawn+.364,edge-side*random()*.425,random()*1.96-.98,side*1.33,1.21)
        spray(u,lawn+.37+random()*.03,edge-side*random()*.5,random()-.5,side*.94,1.306)
      }
    }
  }
  // Transform the two short rows and rounded shrubs back to the terrace
  // frame, keeping the same material, atlas, draw call and disposal.
  const branch=(x:number,y:number,z:number,yaw:number,tilt:number,light:number,scale=1)=>{
    const [u,v]=terraceFrame.local([x,z])
    spray(u,y,v,yaw+terraceYaw,tilt,light,scale)
  }
  for(const [x,z,r,h] of lowCrowns){
    const y=rootY(shoreHeight,x,z)
    // Stagger the shoots along a spiral. As the shrub rounds over,
    // the sprigs follow its tangent, with only the tips turning out.
    const count=Math.ceil(188*r*h)
    for(let j=0;j<count;j++){
      const t=.047+.949*(j+random())/count,a=j*2.39996+.105*random()
      const arc=Math.asin(Math.max(0,t-.215)/.785)
      const reach=.059+.042*(random()-.5)
      const d=r*crownExtent(t)+reach*Math.cos(arc)
      const px=x+d*Math.cos(a),pz=z+d*Math.sin(a)
      const edge=rootY(shoreHeight,px,pz)
      const py=Math.max(edge+.08,y+t*h+(1-t)*Math.min(edge-y,0))
      branch(px,py+reach*Math.sin(arc),pz,a-Math.PI/2+random()-.5,.07+.462*random()-arc,.24+.528*t,1.2)
    }
  }
  for(const {x,from,to,width,top,lip} of lakeBeds){
    const n=Math.ceil((to-from-.21)/.129)
    for(let i=0;i<n;i++){
      const z=from+.109+(i+.5)*(to-from-.218)/n
      for(const sign of [-1,1]){
        for(const h of [.21,.52,.837]){
          const x0=x+sign*(width*.5-.09+.062*(random()-.5))
          branch(x0,lip+h*(top-lip),z,1.59+random()-.5,-sign*.31,.39+.32*h)
        }
        for(const d of [.14,.351])
          branch(x+sign*width*d,top+.048*(random()-.5),z,random()*3,1+random(),.81)
      }
    }
    for(const z of [from+.092,to-.092])for(let j=0;j<45;j++){
      branch(x+(random()-.5)*(width-.15),lip+.065+(top-lip-.119)*random(),z,random()-.5,.13,.47)
    }
  }
  return hedgeMesh({position,uv,color,indices},atlas,m,'图书馆 · 亲水台阶矮篱',hedgeProjection)
}
