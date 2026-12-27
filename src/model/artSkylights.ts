import type {Point,Ring,Vec} from '../core/types'
import type {Model} from './api'
import {green,spur} from './artLawnPlan'
import {front,right} from './artGalleryPlan'
import {clearance} from './artPassagePlan'
import {piers,rimWidth,shaft,sill,soffit} from './artSkylightPlan'

// Intersect the two neighbouring offsets so the cap closes even at
// the end of a chord. The rings run in increasing angle in XZ.
function offset(ring:Ring,width:number):Ring{
  const normals=ring.map(([x,z],i)=>{
    const [u,v]=ring[(i+1)%ring.length]
    const l=Math.hypot(u-x,v-z)
    return [(v-z)/l,(x-u)/l]
  })
  return ring.map(([x,z],i)=>{
    const [a,b]=normals[(i+ring.length-1)%ring.length], [c,d]=normals[i]
    const f=width/(1+a*c+b*d)
    return [x+f*(a+c),z+f*(b+d)]
  })
}

function lip(m:Model,r:Ring,outer:Ring,detail:boolean){
  const foot=soffit+.068
  let s=0
  const pt=([x,z]:Point,y:number):Vec=>[x,y,z]
  const dark=detail?offset(r,rimWidth+.052):outer
  for(let i=0;i<r.length;i++){
    const j=(i+1)%r.length,a=r[i],b=r[j],c=outer[i],d=outer[j]
    const t=s+Math.hypot(a[0]-b[0],a[1]-b[1])
    // Continuous tile pitch round the curve, dark reveal under the rim.
    m.quad(pt(a,foot),pt(b,foot),pt(b,sill),pt(a,sill),0xfff9ec,'artTile',
      [s*2.7,0,t*2.7,2.7*(sill-foot)],[.64,.64,1.22,1.22])
    m.quad(pt(a,soffit),pt(b,soffit),pt(b,foot),pt(a,foot),0x3e3936,'plaster')
    m.quad(pt(c,green-.03),pt(d,green-.03),pt(d,sill),pt(c,sill),0xeee8dc,'plaster')
    m.quad(pt(a,sill),pt(b,sill),pt(d,sill),pt(c,sill),0xfffbf4,'metal')
    m.quad(pt(a,soffit-.008),pt(dark[i],soffit-.008),pt(dark[j],soffit-.008),
      pt(b,soffit-.008),0x423e34,'plaster')
    s=t
  }
}

export function artSkylights(m:Model,outline:Ring,holes:Ring[],detail:boolean){
  const sides=holes.map(r=>offset(r,rimWidth))
  const deck=green-.115
  m.prism([outline,...sides],soffit,deck-soffit,0x6b6c60,'plaster')
  m.prism([outline,...sides],deck,.115,0x91aa54,'grass')
  for(let i=0;i<holes.length;i++)lip(m,holes[i],sides[i],detail)
  // Keep the pale fascia around the roof, including the north galleries.
  for(let i=0;i<outline.length;i++){
    if(i===4||i===5)continue
    const [a,u]=outline[i],[b,v]=outline[(i+1)%outline.length]
    const w=Math.hypot(b-a,v-u),dx=(v-u)*.012/w,dz=(a-b)*.012/w
    m.quad([b+dx,soffit,v+dz],[a+dx,soffit,u+dz],[a+dx,green,u+dz],
      [b+dx,green,v+dz],0xf0eee6,'artTile',[0,0,w*2.7,(green-soffit)*2.7])
  }

  m.box([(right+spur)*.5,(soffit+clearance)*.5,front-.105],[(spur-right),soffit-clearance,.21],
    0x837965,0,'plaster')
  m.quad([right,clearance,front+.024],[spur,clearance,front+.024],
    [spur,green,front+.024],[right,green,front+.024],0xf8f3e9,'artTile',
    [0,0,(spur-right)*2.7,(green-clearance)*2.7],[1.04,1.04,1.61,1.61])

  for(const [i,z] of piers.entries()){
    const final=i===piers.length-1
    const x=shaft,cap=final?clearance:soffit-.21
    const base=final?0xbfb8aa:0x8c8471
    m.box([x,(cap+.09)*.5,z],[.792,cap-.09,.812],base,0,'plaster')
    for(const dir of [-1,1]){
      const at=x+dir*.4,a=z+dir*.41,b=z-dir*.41
      const side=(e:number,u:number,f:number,v:number,k:number)=>{
        const light=final?(e===f?1.78:1.04):i<piers.length-2?.57:.094
        m.quad([e,.093,u],[f,.093,v],[f,cap,v],[e,cap,u],0xf7f4e7,'artTile',
          [0,0,2.187,(cap-.093)*2.7],[k,k,light*.69,light*.69])
      }
      side(at,a,at,b,final?1.38:i<piers.length-2?.87:.36)
      side(x-dir*.4,a,at,a,final&&dir>0?.96:i<piers.length-2?.9:.43)
    }
    if(final)continue
    m.box([x,soffit-.112,z],[1.54,.254,1.61],0x7b715d,0,'plaster')
    m.cylinder([x,.207,z],1.37,.21,0xb6a898,'stone',1.32,detail?24:12)
    m.cylinder([x,.359,z],1.08,.115,0xe2d3c0,'stone',1.05,detail?24:12)
    for(const dir of [-1,1]){
      const u=x+dir*1.136
      if(detail)m.box([u,soffit-.047,z],[.348,.098,.35],0x625a52,0,'plaster')
      m.box([u,soffit-.103,z],[.174,.026,.178],0x55524f,0,'lit')
    }
    if(!detail)continue
    if(i===piers.length-2){
      const mid=(z+piers[i+1])*.5
      m.box([x,soffit-.146,mid],[.427,.301,piers[i+1]-z],0x776f61,0,'plaster')
    }
  }
  m.box([shaft,(clearance+soffit)*.5,piers.at(-1)!],[.8,soffit-clearance,.82],
    0xb3aa98,0,'plaster')
}
