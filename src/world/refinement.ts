import * as T from 'three'

/** Display-colour buffer. Three r180 uses this switch for targets that feed
 * a display (normally XR) and therefore need exactly the canvas tone curve.
 * Allocate an ordinary RGBA8 attachment and leave the colour bytes unchanged. */
class DisplayBuffer extends T.WebGLRenderTarget {
  readonly isXRRenderTarget=true
  constructor(){
    super(1,1,{internalFormat:'RGBA8',colorSpace:T.SRGBColorSpace,samples:4,resolveDepthBuffer:false,
      minFilter:T.NearestFilter,magFilter:T.NearestFilter})
  }
}

interface Layer {node:T.Object3D;mask:number;phase:number}

/** Rebuild a stationary view in short, interruptible batches on a software
 * rasterizer. Do not resize or clear the displayed canvas until it is ready. */
export class Refinement {
  private buffer=new DisplayBuffer()
  private output=new T.Scene()
  private view=new T.OrthographicCamera(-1,1,1,-1,0,1)
  private layers:Layer[]=[]
  private phase=0
  private sync:WebGLSync|null=null
  private gl:WebGL2RenderingContext
  active=false
  constructor(private renderer:T.WebGLRenderer){
    this.gl=renderer.getContext() as WebGL2RenderingContext
    const geometry=new T.BufferGeometry()
    geometry.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3))
    const screen=new T.Mesh(geometry,new T.ShaderMaterial({
      uniforms:{source:{value:this.buffer.texture}},
      vertexShader:`void main(){gl_Position=vec4(position,1.);}`,
      fragmentShader:`uniform sampler2D source;
        void main(){gl_FragColor=texelFetch(source,ivec2(gl_FragCoord.xy),0);}`,
      depthWrite:false,depthTest:false,toneMapped:false
    }))
    screen.frustumCulled=false
    this.output.add(screen)
  }
  private fence(){
    this.sync=this.gl.fenceSync(this.gl.SYNC_GPU_COMMANDS_COMPLETE,0)
    this.gl.flush()
  }
  cancel(){
    if(this.sync)this.gl.deleteSync(this.sync)
    this.sync=null
    this.layers.length=0
    this.active=false
  }
  begin(scene:T.Scene,camera:T.PerspectiveCamera,width:number,height:number){
    this.active=true
    this.phase=0
    this.buffer.setSize(width,height)
    // The first pass includes every caster, keeping the normal shadow update.
    scene.traverseVisible(node=>{
      if(!node.layers.test(camera.layers)||!('geometry' in node))return
      const mat=(node as T.Mesh).material as T.Material
      const phase=node.castShadow?0:mat.transparent||node.renderOrder>=1000?3:
        mat.name.startsWith('floor-')?2:
        mat instanceof T.ShaderMaterial||mat instanceof T.MeshLambertMaterial?1:0
      this.layers.push({node,phase,mask:node.layers.mask})
    })
    this.fence()
  }
  step(scene:T.Scene,camera:T.PerspectiveCamera,resize:()=>void){
    if(this.sync){
      if(this.gl.clientWaitSync(this.sync,0,0)===this.gl.TIMEOUT_EXPIRED)return false
      this.gl.deleteSync(this.sync);this.sync=null
    }
    const renderer=this.renderer
    if(this.phase===4){
      resize()
      renderer.render(this.output,this.view)
      this.cancel()
      return true
    }
    const bg=scene.background,auto=renderer.autoClear
    if(this.phase>0){scene.background=null;renderer.autoClear=false}
    for(const {node,phase} of this.layers)if(phase!==this.phase)node.layers.mask=0
    try{
      renderer.setRenderTarget(this.buffer)
      renderer.render(scene,camera)
    }finally{
      renderer.setRenderTarget(null)
      renderer.autoClear=auto;scene.background=bg
      for(const {node,mask} of this.layers)node.layers.mask=mask
    }
    this.phase++
    this.fence()
    return false
  }
}
