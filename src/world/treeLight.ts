import {footprint} from '../core/buildingPlan'
import {laneBulbs} from '../model/westLamps'
import type {Campus,Vec,Point} from '../core/types'
import {canalLamps} from '../model/canalGardenPlan'
import {walkLights} from '../model/qimingWalkPlan'
import {hillBulb} from '../model/hillGarden'
import {riverBulbs} from '../model/riverGarden'
import {whiteBulbs} from '../model/whitePlan'
import {bridgeLamps} from '../model/axial'
import {libraryLights} from '../model/library'
import {qizhiLamps} from '../model/qizhiGarden'
import {quayLamps} from '../model/quay'
import {sportsMasts} from '../model/sportsLamp'
import {lamps,roadBulb} from '../model/streetFurniture'
import {westCourtNumber,westCourtLamps} from '../model/westCourts'

export function outdoorBulbs(data:Campus):Vec[]{
  const courts=new Set(data.buildings.map(b=>westCourtNumber(b.id)))
  // The single slope light already has an independent canopy treatment.
  return [...lamps.map(roadBulb),...walkLights.map(l=>l.bulb),...canalLamps.map(l=>l.top),...bridgeLamps(),...whiteBulbs(),hillBulb,...riverBulbs(data),...quayLamps(data),
    ...laneBulbs,...libraryLights(),...qizhiLamps,...sportsMasts.arena.bulbs,...sportsMasts.aquatic.bulbs,...[...courts].flatMap(n=>westCourtLamps(n))]
}

const radius=15
const cell=(x:number,z:number)=>Math.floor(x/radius)+Math.floor(z/radius)*4096
const garden=new Set(laneBulbs)
// The sign carries the output class of the five lower garden lights.
// Magnitudes remain exact. Zero still denotes no source.
// Two 24-bit integers are exact in a vec2. Relative XZ in eighths of a
// metre, absolute height in sixteenths. Reserve zero for an empty slot.
const encode=(x:number,z:number,lamp:Vec|undefined)=>lamp?
  (garden.has(lamp)?-1:1)*(Math.round(lamp[1]*16)*65536+
    (Math.round((lamp[2]-z)*8)+128)*256+Math.round((lamp[0]-x)*8)+128):0

type Edge=[Point,Point]
type Source={point:Vec;walls:Edge[]}

/** A short ray between the foot of a tree and a fixture in plan. Test
 * only the edges near each source, including inner courtyard walls. */
function blocked(x:number,z:number,[a,,b]:Vec,walls:Edge[]){
  const dx=x-a,dz=z-b
  for(const [[u,v],[w,h]] of walls){
    const ex=w-u,ez=h-v
    const det=dx*ez-dz*ex
    if(Math.abs(det)<1e-8)continue
    const k=((u-a)*ez-(v-b)*ex)/det
    if(k<=0||k>=1)continue
    const t=((u-a)*dz-(v-b)*dx)/det
    if(t>=0&&t<=1)return true
  }
  return false
}

/** Index each luminaire into the cells touched by its search radius.
 * Only the closest two visible points are sent to the GPU. */
export class TreeLights{
  private bins=new Map<number,Source[]>()
  constructor(bulbs:Vec[],data:Campus){
    const footprints=data.buildings.map(b=>{
      const plan=footprint(b)
      const x=plan[0].map(p=>p[0]),z=plan[0].map(p=>p[1])
      return {minX:Math.min(...x)-radius,maxX:Math.max(...x)+radius,
        minZ:Math.min(...z)-radius,maxZ:Math.max(...z)+radius,plan}
    })
    for(const point of bulbs){
      const [x,y,z]=point
      if(!(y>0&&y<15.96))throw Error('Unsupported tree lamp height '+y)
      const walls:Edge[]=[]
      for(const b of footprints){
        if(x<b.minX||x>b.maxX||z<b.minZ||z>b.maxZ)continue
        for(const ring of b.plan)for(let i=0,j=ring.length-1;i<ring.length;j=i++){
          const a=ring[j],b=ring[i]
          if(x+radius<Math.min(a[0],b[0])||x-radius>Math.max(a[0],b[0]))continue
          if(z+radius<Math.min(a[1],b[1])||z-radius>Math.max(a[1],b[1]))continue
          walls.push([a,b])
        }
      }
      const source={point,walls}
      const id=cell(x,z)
      for(const i of [-4096,0,4096])for(const k of [-1,0,1]){
        const j=id+i+k
        if(!this.bins.has(j))this.bins.set(j,[])
        this.bins.get(j)!.push(source)
      }
    }
  }
  at(x:number,z:number):[number,number]{
    const near=this.bins.get(cell(x,z))
    if(!near)return [0,0]
    let a=radius*radius,b=a,first:Vec|undefined,second:Vec|undefined
    for(const {point:p,walls} of near){
      const d=(p[0]-x)**2+(p[2]-z)**2
      if(d>=b||blocked(x,z,p,walls))continue
      if(d<a){second=first;b=a;first=p;a=d}
      else{second=p;b=d}
    }
    return [encode(x,z,first),encode(x,z,second)]
  }
}

// Evaluate in the vertex shader. A lamp with an opaque cap sends little
// light above its own height. The larger, low-frequency term reaches the
// bark, and light wraps around the edges of a nearby group of leaves.
export const canopyLamps=/* glsl */`
attribute vec2 nightBulbs;
float canopyLux(float source,vec3 p,vec3 n,bool avenue){
  float key=abs(source);
  if(key<.5)return 0.;
  vec3 lamp=vec3((mod(key,256.)-128.)*.125,floor(key/65536.)*.0625,
                 (mod(floor(key/256.),256.)-128.)*.125);
  vec3 d=lamp-p;
  float r=dot(d,d);
  float falloff=(1.-smoothstep(39.,111.,r))*(1.-.94*smoothstep(-.06,2.37,-d.y));
  float facing=clamp(dot(n,d*inversesqrt(.0001+r))*.81+.55,.24,1.);
  // The low Qiming lights sit below the whitewash. Their small
  // apertures cast a short pool and leave the upper forks in shade.
  if(source<0.)return falloff*facing*.56/(1.42+.22*r);
  if(avenue&&lamp.y<1.1)return falloff*facing*1.034/(.995+.936*r);
  return falloff*facing*3.39/(1.+.29*r);
}
vec3 treeSpill(vec3 p,vec3 n,bool avenue){
  if(abs(nightBulbs.x)<.5)return vec3(0.);
  float amount=canopyLux(nightBulbs.x,p,n,avenue)+canopyLux(nightBulbs.y,p,n,avenue);
  return vec3(1.,.606,.268)*min(1.17,amount);
}`
