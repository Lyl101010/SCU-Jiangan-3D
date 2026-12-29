import * as T from 'three'
import { seeded } from '../core/geometry'
import type { Campus } from '../core/types'
import { hedgeSpill } from './terraceLight'
import { quayBeds,quayCrown } from '../model/quay'
import type { Materials } from './materials'

/** Small shoots on the two sides and top of the clipped planting. The
 * solid base stays present in reflections, distant views and while moving.
 * Reuse the first three broadleaf sprays in the near-tree texture. */
export function quayLeaves(data:Campus,atlas:T.Texture,m:Materials){
  const position:number[]=[],uv:number[]=[],color:number[]=[],indices:number[]=[]
  const random=seeded(77103)
  const tints=[0x779847,0x739438,0x568332,0x71984c,0x648832].map(c=>new T.Color(c))
  for(const {a,b,height,p,i} of quayBeds(data)){
    const n=Math.ceil((b-a)*11.7)
    for(let j=0;j<n;j++){
      const x=a+.18+(b-a-.36)*j/(n-1)+.114*(random()-.5)
      const {top,radius,z}=quayCrown(a,b,height,x)
      for(const s of [-1,-.5,0,.5,1]){
        const side=Math.abs(s)===1
        const arm=s*radius+.067*(random()-.5)
        const seed=side?.51+(top-.66)*(.035+.91*random()):top-.045-.063*Math.abs(s)+.091*(random()-.5)
        const cell=Math.floor(3*random())
        const w=.383+random()*.193,h=.373+random()*.183
        const roll=(random()-.5)*(side?1.12:1.72),dx=Math.cos(roll),dz=Math.sin(roll)
        const angle=side?s*(.12+.31*random()):(s>0?1:-1)*(.417+random()*1.026)
        const cs=Math.cos(angle),sn=Math.sin(angle)
        const c=tints[Math.floor(tints.length*random())]
        const brightness=(i===3?.67:.935)*(.68+.59*random())*(side?.755:1.02)
        const start=position.length/3
        for(const [u,v] of [[0,0],[1,0],[1,1],[0,1]]){
          const U=(u-.5)*w,V=(v-.5)*h
          position.push(...p(x+U*dx-V*dz*sn,seed+V*cs,z+arm+U*dz+V*dx*sn))
          uv.push((cell+.012+.976*u)*.25,(1.012+.976*v)*.5)
          const k=brightness*(.458+v*.761)
          color.push(k*c.r,k*c.g,k*c.b)
        }
        indices.push(start,start+1,start+2,start,start+2,start+3)
      }
    }
  }
  return hedgeMesh({position,uv,color,indices},atlas,m,'报告厅下的临水绿篱')
}

export function hedgeMesh(
  {position,uv,color,indices}:{position:number[],uv:number[],color:number[],indices:number[]},
  atlas:T.Texture,m:Materials,name:string,projection?:number
) {
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(position,3))
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geometry.setAttribute('color',new T.Float32BufferAttribute(color,3))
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
