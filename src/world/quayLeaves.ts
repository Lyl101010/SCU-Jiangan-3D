import * as T from 'three'
import { seeded } from '../core/geometry'
import type { Campus } from '../core/types'
import { hedgeSpill } from './terraceLight'
import { quayBeds,quayCrown } from '../model/quay'
import type { Materials } from './materials'

/** The same local coordinates drive the solid hedge and the loose sprays.
 * Store only eight bounds until the first walk along this bank. */
export function quayRanges(data:Campus){
  return quayBeds(data).map(bed=>{
    const {a,b,p,height,z}=bed
    const center=new T.Vector3(...p((a+b)*.5,height*.5,z))
    const extent=Math.hypot((b-a)*.5+.3,height*.5+.6,.91)
    return {...bed,bounds:new T.Sphere(center,extent),start:0,end:0}
  })
}

type Range=ReturnType<typeof quayRanges>[number]

/** Beyond 47.1 m, even fully opaque texels fail the .413 threshold.
 * Leave room for the 1.6 m camera interval and card size. Keep one
 * contiguous draw even when a distant stretch bends behind a closer one. */
export function quayWindow(beds:Range[],at:T.Vector3){
  let distance=Infinity,first:Range|undefined,last:Range|undefined
  for(const bed of beds){
    const d=bed.bounds.distanceToPoint(at)
    distance=Math.min(distance,d)
    if(d>=52)continue
    first??=bed
    last=bed
  }
  return {distance,first,last}
}

/** Keep the atlas shared with the nearby trees. Only the shader material
 * and indexed cards belong to this short stretch of waterfront. */
export class QuaySprays {
  private readonly beds:Range[]
  private leaves?:ReturnType<typeof quayLeaves>
  constructor(private root:T.Object3D,data:Campus,private atlas:T.Texture,private mat:Materials){
    this.beds=quayRanges(data)
  }
  update(at:T.Vector3,near:boolean){
    const {distance,first,last}=quayWindow(this.beds,at)
    if(!near||distance>76){
      const mesh=this.leaves
      if(mesh){
        mesh.removeFromParent()
        mesh.geometry.dispose()
        mesh.material.dispose()
        this.leaves=undefined
      }
      return
    }
    if(!first||!last){
      if(this.leaves)this.leaves.visible=false
      return
    }
    if(!this.leaves){
      this.leaves=quayLeaves(this.beds,this.atlas,this.mat)
      this.root.add(this.leaves)
    }
    this.leaves.geometry.setDrawRange(first.start,last.end-first.start)
    this.leaves.visible=true
  }
}

/** Small shoots on the two sides and top of the clipped planting. The
 * solid base stays present in reflections, distant views and while moving.
 * Reuse the first three broadleaf sprays in the near-tree texture. */
export function quayLeaves(beds:Range[],atlas:T.Texture,m:Materials){
  const position:number[]=[],uv:number[]=[],color:number[]=[],indices:number[]=[]
  const random=seeded(77103)
  const tints=[0x779847,0x739438,0x568332,0x71984c,0x648832].map(c=>new T.Color(c))
  for(const bed of beds){
    const {a,b,height,p,i}=bed
    bed.start=indices.length
    const n=Math.ceil((b-a)*10.1)
    for(let j=0;j<n;j++){
      // Use a local frame following the flat top, both shoulders and
      // outer faces. Randomise azimuth around each outward normal.
      for(let k=-4;k<=4;k++){
        const row=Math.abs(k),side=Math.sign(k)
        const x=a+.274+(b-a-.548)*j/(n-1)+.144*(random()-.5)
        const {top,radius:r,z}=quayCrown(a,b,height,x)
        const rise=height>1.5?.344:.205
        const step=row===4?1:row===3?.956:row===2?.74:row*.376
        const arm=side*r*step+.097*(random()-.5)
        const y=row===4?.566+random()*Math.max(.032,top-rise-.566):top-
          (row===3?rise*.93:row===2?.066:0)+.063*(random()-.5)
        const tilt=side*(row===4?1.57:row===3?1.14:row===2?.65:row*.096)
        const across=Math.sin(tilt),up=Math.cos(tilt)
        const f=Math.PI*2*random()
        const dx=Math.cos(f),dz=Math.sin(f)
        const slant=.28+.7*random(),cs=Math.cos(slant),sn=Math.sin(slant)
        const h=.278+.124*random(),w=.241+.137*random()
        const cell=Math.floor(random()*3)
        const c=tints[Math.floor(tints.length*random())]
        const brightness=(i===3?.67:.935)*(.728+.61*random())*(row===4?.776:row===3?.93:1.131)
        const start=position.length/3
        const bend=.014+.018*random()
        const lift=.04+.034*(random()-.5)
        for(const [u,v] of [[0,0],[1,0],[1,1],[0,1]]){
          const U=(u-.5)*w,V=(v-.5)*h
          const along=dx*U-dz*V*cs,tangent=dz*U+dx*V*cs
          const off=V*sn+lift+(u===v?bend:-bend)
          position.push(...p(x+along,y-tangent*across+off*up,z+arm+tangent*up+off*across))
          uv.push((cell+.012+.976*u)*.25,(1.012+.976*v)*.5)
          const value=brightness*(.48+v*.72+off*.841)
          color.push(value*c.r,value*c.g,value*c.b)
        }
        indices.push(start,start+1,start+2,start,start+2,start+3)
      }
    }

    bed.end=indices.length  }
  return hedgeMesh({
    position,indices,
    uv:new T.BufferAttribute(Uint16Array.from(uv,x=>Math.round(x*65535)),2,true),
    color:new T.BufferAttribute(Uint8Array.from(color,x=>Math.round(Math.min(x,1)*255)),3,true)
  },atlas,m,'报告厅下的临水绿篱')
}

export function hedgeMesh(
  {position,uv,color,indices}:{position:number[],uv:number[]|T.BufferAttribute,color:number[]|T.BufferAttribute,indices:number[]},
  atlas:T.Texture,m:Materials,name:string,projection?:number
) {
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(position,3))
  geometry.setAttribute('uv',Array.isArray(uv)?new T.Float32BufferAttribute(uv,2):uv)
  geometry.setAttribute('color',Array.isArray(color)?new T.Float32BufferAttribute(color,3):color)
  geometry.setIndex(indices)
  const mat=new T.ShaderMaterial({
    uniforms:{...m.env,atlas:{value:atlas},shadeMap:{value:m.groundMap}},side:T.DoubleSide,vertexColors:true,
    vertexShader:m.quayLight+hedgeSpill+`
      uniform sampler2D shadeMap;
      uniform float clock,rain,clouds,night,twilight,afternoon;
      varying vec2 tex;
      varying vec3 tint;
      varying float amount;
      void main(){
        vec3 p=position;
        tex=uv;
        float d=distance(p,cameraPosition)${projection?'*min(1.,'+projection+'/projectionMatrix[1][1])':''};
        amount=1.-smoothstep(23.,66.,d);
        p.x+=sin(clock*1.46+p.x*.77-p.z*.3)*(.011+.035*rain)*(tex.y-.5);
        float shade=texture2D(shadeMap,p.xz/vec2(3072.,-2048.)+.5).g;
        tint=color*(.257+.30*mix(shade,.84,afternoon)-.12*rain);
        tint*=twilight>.5?vec3(.31,.237,.174):mix(vec3(1.),vec3(.149,.135,.168),night);
        if(night>.01)tint+=night*(quayLights(p)+edgeLight(p))*color*.791;
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      uniform sampler2D atlas;
      varying vec2 tex;
      varying vec3 tint;
      varying float amount;
      void main(){
        vec4 leaf=texture2D(atlas,tex);
        if(leaf.a*amount<.413)discard;
        gl_FragColor=vec4(tint*(.21+leaf.rgb*1.36),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`})
  const mesh=new T.Mesh(geometry,mat)
  mesh.layers.set(1)
  mesh.name=name
  return mesh
}
