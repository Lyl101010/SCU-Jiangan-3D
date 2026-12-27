import * as T from 'three'
import type { Point, Polygon, Ring } from '../core/types'
import { Triangles, seeded } from '../core/geometry'
import { campusShader,type Materials } from './materials'
import {districtLight,districtSun} from './district'
import { cityAir,cityMaterial,fitWindows } from './cityWindows'

export type Adjacent={
  buildings:[number,Ring][]
  levels?:Record<number,number>
  roofs?:Record<number,[number,Ring[]]>
  roads:[number,Ring][]
  water:Polygon[]
  woods:Ring[]
}

/** Reuse the city buffers. Keep the taller buildings in view on the
 * software movement pass, without uploading a second set of vertices. */
export class Skyline {
  private towers:{first:number;end:number;bounds:T.Sphere}[]=[]
  private indices!:Uint16Array|Uint32Array
  private stream!:T.BufferAttribute
  readonly mesh=new T.Mesh(new T.BufferGeometry(),new T.MeshBasicMaterial({vertexColors:true}))
  record(ring:Ring,y:number,first:number,end:number){
    if(y<14||end<=first)return
    const bounds=new T.Box3()
    const p=new T.Vector3()
    for(const [x,z] of ring)bounds.expandByPoint(p.set(x,0,z))
    bounds.max.y=y
    this.towers.push({first,end,bounds:bounds.getBoundingSphere(new T.Sphere())})
  }
  attach(geo:T.BufferGeometry){
    this.indices=geo.index!.array as Uint32Array|Uint16Array
    const g=this.mesh.geometry
    g.setAttribute('position',geo.attributes.position)
    g.setAttribute('color',geo.attributes.color)
    g.setAttribute('uv',geo.attributes.uv)
    g.setAttribute('cityStyle',geo.attributes.cityStyle)
    const n=this.towers.reduce((n,t)=>n+t.end-t.first,0)
    g.setIndex(this.stream=new T.BufferAttribute(this.indices.slice(0,n),1).setUsage(T.DynamicDrawUsage))
    g.setDrawRange(0,0)
    this.mesh.name='校外天际线'
    this.mesh.frustumCulled=false
    this.mesh.layers.set(1)
    this.mesh.visible=false
  }
  tick(frustum:T.Frustum,fast:boolean,m:Materials){
    if(!fast){this.mesh.visible=false;return}
    const out=this.stream.array as Uint32Array|Uint16Array
    let n=0
    for(const t of this.towers){
      if(!frustum.intersectsSphere(t.bounds))continue
      out.set(this.indices.subarray(t.first,t.end),n)
      n+=t.end-t.first
    }
    this.mesh.visible=n>0
    if(!n)return
    const e=m.env,c=this.mesh.material.color
    if(e.twilight.value>.5)c.setRGB(.27,.185,.175)
    else if(e.night.value>.5)c.setRGB(.074,.09,.155)
    else c.setRGB(.74,.79,.81).multiplyScalar(1-.24*e.clouds.value)
    this.stream.clearUpdateRanges()
    this.stream.addUpdateRange(0,n)
    this.stream.needsUpdate=true
    this.mesh.geometry.setDrawRange(0,n)
  }
}

/** The four dark rooflines in the gate photos. Raise the inside of a
 * triangulated strip around each crest. Neighbourhood heights already
 * include the roof, so the eaves must end below the stated top. */
function roofline(blocks:Triangles,base:Ring,top:number,[rise,peaks]:[number,Ring[]]){
  const offset=blocks.positions.length
  blocks.face([base,...peaks],top-rise,0x46505b)
  for(let i=offset+base.length*3;i<blocks.positions.length;i+=3)blocks.positions[i+1]=top
  for(const ring of peaks)blocks.face([ring],top,0x616467)
}

/** Actual simplified context, deliberately softer than the mapped campus.
 * One packed batch for the outlying buildings, one for the ground features.
 * These surfaces are excluded from picking, mirror and shadow passes. */
export function neighborhood(data:Adjacent,m:Materials,skyline?:Skyline){
  const group=new T.Group()
  const area=new Triangles(),blocks=new Triangles()
  const facade:number[]=[]
  const rand=seeded(1896)
  for(const ring of data.woods)area.face([ring],.012,0x739368)
  for(const [w,points] of data.roads) {
    const offset:Point[]=[]
    for(let i=0;i<points.length;i++){
      const a=points[Math.max(0,i-1)],b=points[Math.min(points.length-1,i+1)]
      const dx=b[0]-a[0],dz=b[1]-a[1],k=w*.5/(Math.hypot(dx,dz)||1)
      offset.push([dz*k,-dx*k])
    }
    const side=(i:number,f:number):[number,number,number]=>[points[i][0]+offset[i][0]*f,.034,points[i][1]+offset[i][1]*f]
    for(let i=1;i<points.length;i++){
      const c=w>=10?0x898e90:0x969992
      area.quad(side(i-1,-1),side(i,-1),side(i,1),side(i-1,1),c)
    }
  }
  const roofs=[0xa7a7a3,0xbabab3,0x9ea5a9,0x969898,0xa4968c]
  const walls=[0xb7b7af,0xdbd4c5,0xbeccc9,0xe3ded5,0x9fa9ad,0xcdc1b0]
  for(const [index,[h,ring]] of data.buildings.entries()){
    const wall=walls[Math.floor(rand()*walls.length)]
    const flat=roofs[Math.floor(rand()*roofs.length)]
    const first=blocks.indices.length
    const roof=data.roofs?.[index]
    if(roof){
      roofline(blocks,ring,h,roof)
      blocks.sides([ring],-.24,h-roof[0],index%2?0xc5ae8e:0xd3c0a3)
    }else blocks.solid([ring],-.24,h,wall,flat)
    fitWindows(blocks.uvs,facade,data,index)
    skyline?.record(ring,h,first,blocks.indices.length)
  }
  if(skyline)skyline.mesh.material.onBeforeCompile=s=>cityAir(s,m,true)
  const city=cityMaterial(m)
  const terrain=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
  terrain.onBeforeCompile=s=>{
    campusShader(s,m.env)
    s.uniforms.districtMap=m.district.field
    s.uniforms.districtLamps=m.district.streets.map
    s.fragmentShader=districtLight+s.fragmentShader.replace('#include <opaque_fragment>',`
      outgoingLight*=districtScale(vCampusPos.xz,${districtSun},0.);
      outgoingLight+=cityGlow(vCampusPos.xz,night);
      #include <opaque_fragment>`)
  }
  for(const [geo,mat] of [[blocks,city],[area,terrain]] as const){
    const mesh=new T.Mesh(geo.bake(),mat)
    if(geo===blocks){
      mesh.geometry.setAttribute('cityStyle',new T.Uint8BufferAttribute(facade,2))
      skyline?.attach(mesh.geometry)
    }
    mesh.name='校外环境 · 简化'
    mesh.layers.set(1)
    group.add(mesh)
  }
  return group
}
