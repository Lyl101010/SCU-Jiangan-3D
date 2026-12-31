/** Run the real vertex-colour selection once per tree. This catches even
 * the lightly tinted first row outside a wood, hidden in an aerial photo. */
import * as T from 'three'
import {inside} from '../src/core/polygon'
import {canalLime} from '../src/model/canalGardenPlan'
import {walkRow} from '../src/model/qimingWalkPlan'
import {foliageColour} from '../src/world/foliage'
import type {Campus} from '../src/core/types'
import type {Plant} from '../src/world/planting'

export function checkShade(renderer:T.WebGLRenderer,layout:Campus,trees:Plant[]){
  const plot=layout.areas.find(a=>a.id==='w953475816')!.plan
  const w=128,h=Math.ceil(trees.length/w)
  const target=new T.WebGLRenderTarget(w,h,{depthBuffer:false})
  const camera=new T.Camera()
  const geom=new T.BufferGeometry()
  geom.setAttribute('position',new T.Float32BufferAttribute(trees.flatMap(([x,z,height])=>[x,z,height]),3))
  geom.setAttribute('kind',new T.Float32BufferAttribute(trees.map(t=>t[3]),1))
  const material=new T.ShaderMaterial({
    vertexShader:walkRow+canalLime+foliageColour+`
    attribute float kind;
    varying vec3 result;
    void main(){
      vec2 grid=vec2(${w}.,${h}.);
      float i=float(gl_VertexID);
      vec2 p=vec2(mod(i,grid.x),floor(i/grid.x));
      gl_Position=vec4((p+.5)/grid*2.-1.,0.,1.);
      gl_PointSize=1.;
      float sun=treePalette(position.xy,kind,position.z,true).a;
      float grey=treePalette(position.xy,kind,position.z,false).a;
      result=vec3(sun<0.?1.:0.,grey<0.?1.:0.,1.);
    }`,
    fragmentShader:'varying vec3 result;void main(){gl_FragColor=vec4(result,1.);}',
    uniforms:{autumn:{value:0}}
  })
  const points=new T.Points(geom,material)
  points.frustumCulled=false
  const data=new Uint8Array(w*h*4)
  const previous=renderer.getRenderTarget()
  const counts=[]
  try{
    for(const autumn of [0,1]){
      material.uniforms.autumn.value=autumn
      renderer.setRenderTarget(target)
      renderer.render(points,camera)
      renderer.readRenderTargetPixels(target,0,0,w,h,data)
      let shaded=0,total=0
      trees.forEach(([x,z],i)=>{
        if(!data[i*4+2])throw Error('Missed tree '+i)
        const local=inside([x,z],plot)
        if(local)total++
        if(data[i*4+1]||data[i*4]&&(autumn||!local))throw Error('Shade escaped wood at '+[x,z,autumn])
        if(data[i*4])shaded++
      })
      if(!autumn&&(!total||shaded<total*.95))throw Error('Missing shade on '+(total-shaded)+' trees')
      counts.push([shaded,total])
    }
    return counts
  }finally{
    renderer.setRenderTarget(previous)
    target.dispose()
    geom.dispose()
    material.dispose()
  }
}
