import * as T from 'three'
import { seeded } from '../core/geometry'
import type { Campus } from '../core/types'
import { quayBeds } from '../model/quay'
import type { Conditions } from './materials'

/** Small shoots on the two sides and top of the clipped planting. The
 * solid base stays present in reflections, distant views and while moving.
 * Reuse the first three broadleaf sprays in the near-tree texture. */
export function quayLeaves(data:Campus,atlas:T.Texture,env:Conditions){
  const position:number[]=[],uv:number[]=[],color:number[]=[],indices:number[]=[]
  const random=seeded(77103)
  const tints=[0x779847,0x739438,0x568332,0x71984c,0x648832].map(c=>new T.Color(c))
  for(const {a,b,z,p,i} of quayBeds(data)){
    const n=Math.ceil((b-a)*5.3)
    for(let j=0;j<n;j++){
      const x=a+.18+(b-a-.36)*j/(n-1)+.114*(random()-.5)
      for(const side of [-1,0,1]){
        const ty=side?.653:.811
        const arm=.389*side+.127*(random()-.5)
        const seed=ty+Math.sin(x*.42)*.046+.066*(random()-.5)
        const cell=Math.floor(3*random())
        const w=.43+random()*.236,h=.336+random()*.187
        const roll=(random()-.5)*1.72,dx=Math.cos(roll),dz=Math.sin(roll)
        const angle=side?side*(.17+.54*random()):(random()-.5)*3.54
        const cs=Math.cos(angle),sn=Math.sin(angle)
        const c=tints[Math.floor(tints.length*random())]
        const brightness=(i===3?.67:.935)*(.83+.57*random())*(side?.77:1.04)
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
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(position,3))
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geometry.setAttribute('color',new T.Float32BufferAttribute(color,3))
  geometry.setIndex(indices)
  const mat=new T.ShaderMaterial({
    uniforms:{...env,atlas:{value:atlas}},side:T.DoubleSide,vertexColors:true,
    vertexShader:`
      uniform float clock,rain,clouds,night,twilight;
      varying vec2 tex;
      varying vec3 tint;
      varying float amount;
      void main(){
        vec3 p=position;
        tex=uv;
        float d=distance(p,cameraPosition);
        amount=1.-smoothstep(23.,66.,d);
        p.x+=sin(clock*1.46+p.x*.77-p.z*.3)*(.011+.035*rain)*(tex.y-.5);
        tint=color*(.644-.154*clouds-.164*rain);
        tint*=twilight>.5?vec3(.29,.213,.159):mix(vec3(1.),vec3(.149,.135,.168),night);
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
  mesh.name='报告厅下的临水绿篱'
  return mesh
}
