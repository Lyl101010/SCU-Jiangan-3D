import * as T from 'three'
import lawn from '../../data/lawn-steps.json'
import {turfBase} from '../core/groundCover'
import {gradeTerrace} from './libraryTerrace'
import { lakeLevel } from '../core/elevation'
import { inside, Triangles } from '../core/geometry'
import type { Area, BankProfile, Vec } from '../core/types'

export type BankStrip={profile:BankProfile,sections:Vec[][],planting?:Vec[][]}
const colors=[0x514838,0x6d603e,0x899037,0x789238,0x7a9f39,0x8eaa49,
  0x8ba44b,0x8ba553,0x92ae58,0x90b355,0x86aa5b,0x86ad64,0x84ab6c]

// Exposed soil between the two decks is shaded most of the day.
const earth=[0x433823,0x534128,0x6a5230,0x816435,0x978046,0x928752,0x87844a,
  0x879244,0x7b933d,0x819b42,0x83a450,0x8eac5b,0x84ab6c]

// Every strip runs from a narrow submerged toe to the old path level.
// The upper ground stops behind the first vertex above zero, hiding
// centimetre rounding at the joint without covering the shore slope.
function bankStrip(profile:BankProfile):BankStrip{
  const seed=profile.seed
  const sections=profile.rows.map(([x,z,u,v,rise,t,width])=>{
    const span=Math.hypot(u-x,v-z)
    const dx=(u-x)/span,dz=(v-z)/span
    const wave=.6*Math.sin(t*.193+seed)+.4*Math.sin(t*.398+.7*seed)
    const h=rise*(1+wave*.127),crest=.525+.055*wave
    const vertex=(s:number,y:number):Vec=>[x+dx*s,y,z+dz*s]
    const inland=(f:number,y:number)=>vertex(width+(span-width)*f,y)
    return [
      vertex(-.174,lakeLevel-.224),
      vertex(-.071,lakeLevel+.041+.018*wave),
      vertex(.138*width-.053,lakeLevel+.265+.048*wave),
      vertex(.345*width-.042,lakeLevel+.688+.087*wave),
      vertex(.626*width-.031,-.572+.094*wave),
      vertex(.846*width-.018,-.103+.053*wave),
      vertex(width,.021),
      inland(.086,.022+h*.073),
      inland(.245,.022+h*.497),
      inland(crest,.023+h),
      inland(.742,.022+h*.729),
      inland(.877,.019+h*.232),
      inland(1,.004)
    ]
  })
  sections.forEach((row,i)=>gradeTerrace(profile,i,row))
  if(seed!==1)return {profile,sections}
  // The stepped walk replaces a strip of the old upper bank. Keep the
  // water, the cut in the flat ground and the first dry vertex unchanged.
  // Hold the original stations for deterministic distribution of plants.
  const dry=sections.map((row,i)=>{
    const scale=lawn.scale[i-lawn.start]
    if(scale===undefined)return row
    const [x,y,z]=row[6]
    return row.map(([u,h,v],j):Vec=>j<=6?row[j]:
      [x+(u-x)*scale,j===12?h:y+(h-y)*scale,z+(v-z)*scale])
  })
  return {profile,sections:dry,planting:sections}
}

/** Successive reaches may meet at the same mapped corner. Use the
 * original end profile for both, down to the irregular submerged toe. */
export function bankStrips(profiles:BankProfile[]):BankStrip[]{
  const ends=new Map<string,Vec[]>()
  return profiles.map(profile=>{
    const strip=bankStrip(profile)
    for(const i of [0,profile.rows.length-1]){
      const [x,z,u,v,rise,,width]=profile.rows[i]
      if(rise)continue
      const key=[x,z,u,v,width].join(',')
      const shared=ends.get(key)
      if(shared)strip.sections[i]=shared
      else ends.set(key,strip.sections[i])
    }
    return strip
  })
}

/** Weld neighbours when drawing, so normals, texture coordinates and
 * colour are continuous. Keep the individual runs for contact tests,
 * seeded planting and distance-dependent leaf buffers. */
export function continuousBanks(strips:BankStrip[]):BankStrip[]{
  const runs=strips.slice()
  for(const left of strips){
    const right=strips.find(s=>s!==left&&s.sections[0]===left.sections.at(-1))
    if(!right)continue
    const i=runs.findIndex(r=>r.sections.at(-1)===left.sections.at(-1))
    const j=runs.findIndex(r=>r.sections[0]===right.sections[0])
    if(i===j)continue
    const a=runs[i],b=runs[j],offset=a.profile.rows.at(-1)![5]
    const rows=a.profile.rows.concat(b.profile.rows.slice(1).map(([x,z,u,v,h,t,w])=>
      [x,z,u,v,h,t+offset,w] as BankProfile['rows'][number]))
    runs[i]={profile:{...a.profile,rows},sections:a.sections.concat(b.sections.slice(1))}
    runs.splice(j,1)
  }
  return runs
}

/** Both triangles in each cell share the same diagonal as the height index.
 * Reuse vertices along and across the bank to interpolate colour and normals.
 * The vertical texture coordinate follows arc length down the whole slope. */
export function bankGeometry({profile,sections}:BankStrip,areas:Area[]){
  // The clipped flat ground resumes under the landward shoulder. A whole
  // continuous strip meets the same surface, checked at every row in tests.
  const [sx,,sz]=sections[sections.length>>1][11]
  const cover=areas.find(a=>(a.layer==='wood'||a.layer==='grass')&&inside([sx,sz],a.plan))?.layer
  const edge=new T.Color(cover==='wood'?turfBase.wood:cover==='grass'?turfBase.grass:turfBase.plain)
  const tint=new T.Color()
  const palette=profile.slot?earth:colors
  const g=new Triangles(),n=palette.length
  const tri=(a:number,b:number,c:number)=>{
    const p=g.positions
    const i=a*3,j=b*3,k=c*3
    const area=(p[j]-p[i])*(p[k+2]-p[i+2])-(p[j+2]-p[i+2])*(p[k]-p[i])
    if(area<0)g.indices.push(a,b,c)
    else g.indices.push(a,c,b)
  }
  for(let i=0;i<sections.length;i++){
    const t=profile.rows[i][5]
    const [x0,z0,u,v]=profile.rows[i]
    const length=Math.hypot(u-x0,v-z0)
    let arc=0
    for(let j=0;j<n;j++){
      const [x,y,z]=sections[i][j]
      if(j){
        const [x0,y0,z0]=sections[i][j-1]
        arc+=Math.hypot(x-x0,y-y0,z-z0)
      }
      const grass=.96+.14*Math.sin(t*.251+arc*.328)+.097*Math.cos(arc*2.22+t*.404)
      const shade=j<3?.75+.22*Math.cos(t*.463+j):grass
      if(profile.slot)g.vertex(x,y,z,t,arc,palette[j],shade)
      else{
        // Match the same metre-scale UV on the lawn. Add a little extra
        // travel down the steep wet face, where a flat projection stretches.
        const step=Math.min(0,y)*.39/length
        g.vertex(x,y,z,x+(u-x0)*step,z+(v-z0)*step,palette[j],shade)
        if(j>7){
          const index=g.colors.length-3
          tint.fromArray(g.colors,index).lerp(edge,T.MathUtils.smoothstep(j,7,11)).toArray(g.colors,index)
        }
      }
      if(i&&j){
        const c=i*n+j,a=c-n-1
        tri(a,c-1,c)
        tri(a,c,a+1)
      }
    }
  }
  const geometry=g.bake()
  // Both ends of the final triangle strip share the flat lawn normal.
  // The topsoil and the actual walking / collision heights do not move.
  if(!profile.slot){
    const normals=geometry.attributes.normal,normal=new T.Vector3()
    for(let i=0;i<normals.count;i++){
      const j=i%n
      if(j<=9)continue
      normal.fromBufferAttribute(normals,i)
      const k=T.MathUtils.smoothstep(j,9,11)
      normal.multiplyScalar(1-k)
      normal.y+=k
      normal.normalize()
      normals.setXYZ(i,normal.x,normal.y,normal.z)
    }
  }
  return geometry
}
