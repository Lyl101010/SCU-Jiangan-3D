import type {Campus,Vec} from '../core/types'
import {bridgeLamps} from '../model/axial'
import {libraryLights} from '../model/library'
import {qizhiLamps} from '../model/qizhiGarden'
import {quayLamps} from '../model/quay'
import {lamps,roadBulb} from '../model/streetFurniture'
import {westCourtNumber,westCourtLamps} from '../model/westCourts'

export function outdoorBulbs(data:Campus):Vec[]{
  const courts=new Set(data.buildings.map(b=>westCourtNumber(b.id)))
  // The single slope light already has an independent canopy treatment.
  return [...lamps.map(roadBulb),...bridgeLamps(),...quayLamps(data),
    ...libraryLights(),...qizhiLamps,...[...courts].flatMap(n=>westCourtLamps(n))]
}

const radius=15
const cell=(x:number,z:number)=>Math.floor(x/radius)+Math.floor(z/radius)*4096
// Two 24-bit integers are exact in a vec2. Relative XZ in eighths of a
// metre, absolute height in sixteenths. Reserve zero for an empty slot.
const encode=(x:number,z:number,lamp:Vec|undefined)=>lamp?
  Math.round(lamp[1]*16)*65536+(Math.round((lamp[2]-z)*8)+128)*256+Math.round((lamp[0]-x)*8)+128:0

/** Vehicles and cameras can cross tiles without re-evaluating tree lighting.
 * Index each luminaire into the cells touched by its search radius. */
export class TreeLights{
  private bins=new Map<number,Vec[]>()
  constructor(bulbs:Vec[]){
    for(const point of bulbs){
      const [x,y,z]=point
      if(!(y>0&&y<15.96))throw Error('Unsupported tree lamp height '+y)
      const id=cell(x,z)
      for(const i of [-4096,0,4096])for(const k of [-1,0,1]){
        const j=id+i+k
        if(!this.bins.has(j))this.bins.set(j,[])
        this.bins.get(j)!.push(point)
      }
    }
  }
  at(x:number,z:number):[number,number]{
    const near=this.bins.get(cell(x,z))
    if(!near)return [0,0]
    let a=radius*radius,b=a,first:Vec|undefined,second:Vec|undefined
    for(const p of near){
      const d=(p[0]-x)**2+(p[2]-z)**2
      if(d>=b)continue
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
float canopyLux(float key,vec3 p,vec3 n){
  if(key<.5)return 0.;
  vec3 lamp=vec3((mod(key,256.)-128.)*.125,floor(key/65536.)*.0625,
                 (mod(floor(key/256.),256.)-128.)*.125);
  vec3 d=lamp-p;
  float r=dot(d,d);
  float falloff=(1.-smoothstep(39.,111.,r))*(1.-.94*smoothstep(-.06,2.37,-d.y));
  float facing=clamp(dot(n,d*inversesqrt(.0001+r))*.81+.55,.24,1.);
  return falloff*facing*5.1/(1.+.29*r);
}
vec3 treeSpill(vec3 p,vec3 n){
  if(nightBulbs.x<.5)return vec3(0.);
  float amount=canopyLux(nightBulbs.x,p,n)+canopyLux(nightBulbs.y,p,n);
  return vec3(1.,.683,.331)*min(1.94,amount);
}`
