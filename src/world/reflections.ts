import * as T from 'three'
import type { Quality } from '../core/types'

/** Mirror across a horizontal surface, including a small overscan for
 * waves and roughness. Layer 2 supplies distant landmark silhouettes. */
export function mirrorCamera(cam:T.PerspectiveCamera,eye:T.PerspectiveCamera,plane:number) {
  cam.position.set(eye.position.x,2*plane-eye.position.y,eye.position.z)
  const f=eye.getWorldDirection(new T.Vector3())
  f.y=-f.y
  cam.up.set(0,-1,0)
  cam.lookAt(f.add(cam.position))
  const matrix=cam.projectionMatrix.copy(eye.projectionMatrix)
  matrix.elements[0]*=.906
  matrix.elements[5]*=.906
  cam.projectionMatrixInverse.copy(matrix).invert()
  cam.updateMatrixWorld()
}

// Replace the near plane with the ground plane in eye space (oblique
// near-plane clipping). Otherwise a reflected observer would see the
// underside of the bridge instead of the railings and sky above it.
function clipBelow(cam:T.PerspectiveCamera,y:number) {
  const plane=new T.Plane(new T.Vector3(0,1,0),-y).applyMatrix4(cam.matrixWorldInverse)
  const n=plane.normal
  const c=new T.Vector4(n.x,n.y,n.z,plane.constant)
  const p=cam.projectionMatrix.elements
  const corner=new T.Vector4((Math.sign(c.x)+p[8])/p[0],(Math.sign(c.y)+p[9])/p[5],-1,(1+p[10])/p[14])
  const denom=c.dot(corner)
  if(denom<.001)return false
  c.multiplyScalar(2/denom)
  p[2]=c.x;p[6]=c.y;p[10]=c.z+1;p[14]=c.w
  cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert()
  return true
}

// World-space water films are deliberately uneven. The broad pool shapes
// stay fixed as the camera moves. Only their small ripples travel. The
// noise texture contains four independent, repeatable channels.
const wetShader=/* glsl */`
uniform sampler2D wetScene,wetNoise;
uniform mat4 wetProjection;
uniform float wetStrength;
vec3 rainFilm(vec3 base,vec3 point,vec3 normalWorld,float clockTime){
  if(wetStrength<.001||cameraPosition.y<.3||point.y<.025||point.y>.33||normalWorld.y<.78)
    return base;
  vec3 delta=cameraPosition-point;
  float d=length(delta);
  if(d>102.)return base;
  vec4 samplePos=wetProjection*vec4(point.x,.158-point.y,point.z,1.);
  if(samplePos.w<.1)return base;
  vec2 uv=.5+.5*samplePos.xy/samplePos.w;
  float edge=min(min(uv.x,uv.y),min(1.-uv.x,1.-uv.y));
  vec2 ground=point.xz;
  vec4 broad=texture2D(wetNoise,ground*.00126);
  vec4 grain=texture2D(wetNoise,ground*.018);
  float patchiness=broad.r*.51+texture2D(wetNoise,ground*.00412).b*.32+
                   grain.r*.17;
  float pool=smoothstep(.40,.68,patchiness);
  vec2 jitter=texture2D(wetNoise,ground*.083+vec2(.011,-.019)*clockTime).ga-.5;
  vec2 shift=(broad.gb-.5)*.009+(grain.ba-.5)*.018+jitter*.009;
  vec2 coord=clamp(uv+shift*(1.32-.81*pool),.001,.999);
  float angle=clamp(delta.y/max(.1,d),0.,1.);
  float fresnel=.068+.58*pow(1.-angle,3.);
  float rough=2.44-1.97*pool+min(.94,d*.009);
  vec3 reflected=textureLod(wetScene,coord,rough).rgb;
  float strength=wetStrength*smoothstep(.003,.057,edge)*
    (1.-smoothstep(48.,102.,d))*smoothstep(.78,.97,normalWorld.y);
  float weight=strength*fresnel*mix(.29,1.,pool);
  return mix(base*(1.-.155*pool*strength),reflected,min(weight,.58));
}
`

/** One bounded, lazy texture for wet ground only. Keep the lake's lower
 * optical plane and existing quality budget independent of this pass. */
export class WetPaving {
  private readonly cam=new T.PerspectiveCamera()
  private readonly matrix=new T.Matrix4()
  private readonly strength={value:0}
  private readonly sceneTexture={value:null as T.Texture|null}
  private target?:T.WebGLRenderTarget
  private last=-1
  private dirty=true
  passes=0
  constructor(private readonly noise:T.Texture){this.cam.layers.enable(2)}
  attach(shader:T.WebGLProgramParametersWithUniforms) {
    Object.assign(shader.uniforms,{
      wetScene:this.sceneTexture,wetNoise:{value:this.noise},
      wetProjection:{value:this.matrix},wetStrength:this.strength
    })
    shader.fragmentShader=wetShader+shader.fragmentShader.replace('#include <opaque_fragment>',`
      if(rain>.001&&wetStrength>0.){
        outgoingLight=rainFilm(outgoingLight,vCampusPos,inverseTransformDirection(normal,viewMatrix),clock);
      }
      #include <opaque_fragment>`)
  }
  changed(){this.dirty=true}
  get allocated(){return !!this.target}
  get size(){return this.strength.value&&this.target?[this.target.width,this.target.height]:null}
  update(renderer:T.WebGLRenderer,scene:T.Scene,camera:T.PerspectiveCamera,t:number,
         quality:Quality,rain:boolean,moved:boolean,fast:boolean){
    const h=camera.position.y
    if(!rain||quality==='low'||h>70||h<.32||fast){
      this.strength.value=0
      this.dirty=true
      if(this.target&&(!rain||quality==='low'||h>150)){
        this.sceneTexture.value=null
        this.target.dispose()
        this.target=undefined
      }
      return
    }
    if(moved)this.dirty=true
    const high=quality==='high'
    if(!this.dirty||(moved&&this.strength.value>0&&t-this.last<(high?.091:.17)))return
    mirrorCamera(this.cam,camera,.079)
    if(!clipBelow(this.cam,.228)){this.strength.value=0;return}
    this.matrix.multiplyMatrices(this.cam.projectionMatrix,this.cam.matrixWorldInverse)
    const size=high?544:352
    const w=Math.max(160,Math.round(size*Math.min(1,camera.aspect)))
    const height=Math.max(150,Math.round(size/Math.max(1,camera.aspect)))
    this.target??=new T.WebGLRenderTarget(w,height,{
      generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter,depthBuffer:true
    })
    this.target.setSize(w,height)
    const saved=renderer.getRenderTarget(),shadow=renderer.shadowMap.needsUpdate
    // Unbind the sampler even for geometry which is completely clipped.
    this.sceneTexture.value=null
    this.strength.value=0
    renderer.shadowMap.needsUpdate=false
    try{
      renderer.setRenderTarget(this.target)
      renderer.render(scene,this.cam)
    }finally{
      renderer.setRenderTarget(saved)
      renderer.shadowMap.needsUpdate=shadow
    }
    this.sceneTexture.value=this.target.texture
    this.strength.value=1-T.MathUtils.smoothstep(h,22,70)
    this.dirty=false;this.last=t;this.passes++
  }
}
