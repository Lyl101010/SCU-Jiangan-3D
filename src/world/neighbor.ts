import * as T from 'three'
import type { Point, Polygon, Ring } from '../core/types'
import { Triangles, seeded } from '../core/geometry'
import { campusShader,type Materials } from './materials'

export type Adjacent={
  buildings:[number,Ring][]
  roads:[number,Ring][]
  water:Polygon[]
  woods:Ring[]
}

/** Actual simplified context, deliberately softer than the mapped campus.
 * One packed batch for the outlying buildings, one for the ground features.
 * These surfaces are excluded from picking, mirror and shadow passes. */
export function neighborhood(data:Adjacent,m:Materials){
  const group=new T.Group()
  const area=new Triangles(),blocks=new Triangles()
  const rand=seeded(1896)
  for(const ring of data.woods)area.face([ring],.012,0x739368)
  for(const g of data.water)area.face(g,.018,0x518896)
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
  for(const [h,ring] of data.buildings){
    const color=walls[Math.floor(rand()*walls.length)]
    blocks.solid([ring],-.24,h,color,roofs[Math.floor(rand()*roofs.length)])
  }
  const city=new T.MeshLambertMaterial({vertexColors:true,side:T.FrontSide})
  city.onBeforeCompile=s=>{
    campusShader(s,m.env)
    s.vertexShader='varying vec2 grid;varying float wall;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      grid=vec2(uv.x*.313,position.y*.319);
      wall=1.-abs(normal.y);`)
    s.fragmentShader='varying vec2 grid;varying float wall;\n'+s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 p=abs(fract(grid)-.5);
      float detail=1.-smoothstep(.4,1.51,length(fwidth(grid)));
      float pane=step(max(p.x*.92,p.y),.286);
      pane=mix(.34,pane,detail)*wall;
      diffuseColor.rgb*=mix(vec3(1.),vec3(.26,.33,.39),pane);`)
    s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
      float light=fract(sin(dot(floor(grid),vec2(3.32,18.93)))*3349.);
      outgoingLight+=pane*step(.695,light)*night*vec3(.43,.31,.17);
      outgoingLight=mix(outgoingLight,vec3(.46,.53,.58)*(1.-night*.89),.14);
      #include <opaque_fragment>`)
  }
  const terrain=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
  for(const [geo,mat] of [[blocks,city],[area,terrain]] as const){
    const mesh=new T.Mesh(geo.bake(),mat)
    mesh.name='校外环境 · 简化'
    mesh.layers.set(1)
    group.add(mesh)
  }
  return group
}
