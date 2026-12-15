import * as T from 'three'
import type { Campus } from '../core/types'
import { reeds } from '../model/reeds'
import { lakeLevel } from '../core/elevation'
import type { Conditions } from './materials'

/** The last two cells of the existing leaf atlas. Each spot uses two
 * crossed blades, fixed at the base and gently moving near the tip. */
export function marsh(data:Campus,atlas:T.Texture,env:Conditions) {
  const positions:number[]=[],uv:number[]=[],indices:number[]=[],flex:number[]=[]
  for(const {x,z,h,k,spin} of reeds(data))for(const turn of [spin,spin+1.55]){
    const dx=h*.49*Math.cos(turn),dz=h*.49*Math.sin(turn)
    const i=positions.length/3,y=lakeLevel-.096
    for(const [side,j] of [[-1,0],[1,0],[1,1],[-1,1]]){
      positions.push(x+side*dx,y+j*h,z+side*dz)
      uv.push(((k%4)+(side===1?.978:.022))/4,(j*.97+.015)/2)
      flex.push(j)
    }
    indices.push(i,i+1,i+2,i,i+2,i+3)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setAttribute('bend',new T.Float32BufferAttribute(flex,1))
  g.setIndex(indices)
  const m=new T.ShaderMaterial({side:T.DoubleSide,uniforms:{...env,atlas:{value:atlas}},
    vertexShader:`
    attribute float bend;
    uniform float clock, rain;
    varying vec2 imageUv;
    varying vec3 tint;
    varying float fade;
    void main(){
      vec3 p=position;
      float sway=sin(p.x*1.11+p.z*.5+clock*1.63);
      p.x+=bend*(.085+.085*rain)*sway;
      p.z+=bend*.037*sway;
      imageUv=uv;
      float d=distance(p,cameraPosition);
      fade=1.-smoothstep(68.,158.,d);
      tint=mix(vec3(.054,.081,.027),vec3(.29,.37,.087),bend);
      tint*=.83+.22*sin(p.x*2.73+p.z*1.97);
      gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
    }`,
    fragmentShader:`
    uniform sampler2D atlas;
    uniform float night,clouds,twilight;
    varying vec2 imageUv;
    varying vec3 tint;
    varying float fade;
    void main(){
      vec4 texel=texture2D(atlas,imageUv);
      if(texel.a*fade<.35)discard;
      vec3 color=tint*(.28+texel.rgb*1.57)*(1.-.28*clouds);
      gl_FragColor=vec4(color*(twilight>.5?vec3(.211,.146,.196):mix(vec3(1.),vec3(.072,.112,.196),night)),1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`})
  const mesh=new T.Mesh(g,m)
  mesh.layers.set(1)
  mesh.name='明远湖水边草丛'
  return mesh
}
