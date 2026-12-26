import * as T from 'three'
import {guardLayer} from '../model/batch'

/** Display-colour buffer. Three r180 uses this switch for targets that feed
 * a display (normally XR) and therefore need exactly the canvas tone curve.
 * Allocate an ordinary RGBA8 attachment and leave the colour bytes unchanged. */
class DisplayBuffer extends T.WebGLRenderTarget {
  readonly isXRRenderTarget=true
  constructor(samples=4){
    super(1,1,{internalFormat:'RGBA8',colorSpace:T.SRGBColorSpace,samples,resolveDepthBuffer:false,
      minFilter:T.NearestFilter,magFilter:T.NearestFilter})
  }
}

interface Layer {node:T.Object3D;mask:number;phase:number}

/** Rebuild a stationary view in short, interruptible batches on a software
 * rasterizer. Do not resize or clear the displayed canvas until it is ready. */
export class Refinement {
  private buffer=new DisplayBuffer()
  private previous?:DisplayBuffer
  private renewedPhase=-1
  private renewing=false
  private output=new T.Scene()
  private view=new T.OrthographicCamera(-1,1,1,-1,0,1)
  private layers:Layer[]=[]
  private phase=0
  private passes=4
  private sync:WebGLSync|null=null
  private gl:WebGL2RenderingContext
  private readonly plain:T.ShaderMaterial
  private readonly composite:T.ShaderMaterial
  private readonly screen:T.Mesh<T.BufferGeometry,T.ShaderMaterial>
  private people?:T.Group
  reusable=false
  active=false
  constructor(private renderer:T.WebGLRenderer){
    this.gl=renderer.getContext() as WebGL2RenderingContext
    const geometry=new T.BufferGeometry()
    geometry.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3))
    this.plain=new T.ShaderMaterial({
      uniforms:{source:{value:this.buffer.texture}},
      vertexShader:`void main(){gl_Position=vec4(position,1.);}`,
      fragmentShader:`uniform sampler2D source;
        void main(){gl_FragColor=texelFetch(source,ivec2(gl_FragCoord.xy),0);}`,
      depthWrite:false,depthTest:false,toneMapped:false
    })
    this.composite=new T.ShaderMaterial({
      uniforms:{...this.plain.uniforms,wallDepth:{value:null}},
      vertexShader:this.plain.vertexShader,
      fragmentShader:`uniform sampler2D source;
        uniform highp sampler2D wallDepth;
        void main(){
          ivec2 pixel=ivec2(gl_FragCoord.xy);
          gl_FragColor=texelFetch(source,pixel,0);
          gl_FragDepth=texelFetch(wallDepth,pixel,0).r;
        }`,
      depthTest:true,depthWrite:true,depthFunc:T.AlwaysDepth,toneMapped:false
    })
    this.screen=new T.Mesh(geometry,this.plain)
    this.screen.frustumCulled=false
    this.output.add(this.screen)
  }
  // Resolve depth only while there are nearby actors. As the camera and
  // projection are identical, a depth sample belongs to the same pixel.
  private source(target:DisplayBuffer){
    this.composite.uniforms.source.value=target.texture
    this.composite.uniforms.wallDepth.value=target.depthTexture
  }
  private backdrop(people?:T.Group) {
    this.people=people
    if(!!people===!!this.buffer.depthTexture)return
    this.buffer.dispose()
    this.buffer.depthTexture=people?new T.DepthTexture(this.buffer.width,this.buffer.height,T.UnsignedIntType):null
    this.buffer.resolveDepthBuffer=!!people
    this.source(this.buffer)
    this.screen.material=people?this.composite:this.plain
  }
  private dropPrevious(){
    this.previous?.dispose()
    this.previous=undefined
  }
  release(){
    this.cancel()
    // A switch to high quality also abandons a colour-only stationary pass.
    if(!this.buffer.depthTexture)this.buffer.dispose()
    this.backdrop()
    this.dropPrevious()
  }
  // Keep only one sample per pixel of the last finished background, never
  // another multisampled campus. The depth and colour share the same grid.
  private copyPrevious(width:number,height:number){
    const target=this.previous??=new DisplayBuffer(0)
    target.setSize(width,height)
    target.depthTexture??=new T.DepthTexture(width,height,T.UnsignedIntType)
    const saved=this.renderer.getRenderTarget()
    try{
      this.renderer.setRenderTarget(target)
      this.renderer.render(this.output,this.view)
    }finally{
      this.renderer.setRenderTarget(saved)
    }
    this.source(target)
  }
  present(scene:T.Scene,camera:T.PerspectiveCamera){
    const renderer=this.renderer,actors=this.people
    renderer.render(this.output,this.view)
    if(!actors)return
    // Layer 3 is temporary. Keep the actual lights and their existing shadow
    // maps. Never let the replay touch the atmosphere or cached reflections.
    const bits=camera.layers.mask,clear=renderer.autoClear,bg=scene.background
    const lights=scene.children.filter(node=>node instanceof T.Light)
    try{
      for(const light of lights)light.layers.enable(3)
      for(const actor of actors.children)actor.layers.enable(3)
      camera.layers.set(3)
      // A resolved depth pixel can miss the thin edge of a rail. Reuse
      // its exact box transforms on the multisampled canvas, depth only.
      if(this.screen.material===this.composite)camera.layers.enable(guardLayer)
      scene.background=null
      renderer.autoClear=false
      renderer.render(scene,camera)
    }finally{
      renderer.autoClear=clear
      scene.background=bg
      camera.layers.mask=bits
      for(const actor of actors.children)actor.layers.disable(3)
      for(const light of lights)light.layers.disable(3)
    }
  }
  /** The first close view is already rendered as a single scene. Keep its
   * background at that point, before the first input or idle animation. */
  first(scene:T.Scene,camera:T.PerspectiveCamera,width:number,height:number,actors:T.Group){
    this.backdrop(actors)
    this.buffer.setSize(width,height)
    const saved=this.renderer.getRenderTarget(),visible=actors.visible
    try{
      actors.visible=false
      this.renderer.setRenderTarget(this.buffer)
      this.renderer.render(scene,camera)
    }finally{
      this.renderer.setRenderTarget(saved)
      actors.visible=visible
    }
    this.present(scene,camera)
    this.reusable=true
  }
  private fence(){
    this.sync=this.gl.fenceSync(this.gl.SYNC_GPU_COMMANDS_COMPLETE,0)
    this.gl.flush()
  }
  cancel(){
    this.reusable=false
    if(this.sync)this.gl.deleteSync(this.sync)
    this.sync=null
    this.layers.length=0
    this.source(this.buffer)
    this.renewing=this.active=false
  }
  // During a periodic refresh the shadow map is already complete. Divide
  // expensive opaque passes in material order, keeping every shared material
  // together. The triangle estimate changes the batch boundaries only.
  private split(camera:T.PerspectiveCamera){
    const view=new T.Frustum().setFromProjectionMatrix(
      new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
    const original=[0,1,2,3].map(i=>this.layers.filter(l=>l.phase===i))
    let batches=0
    for(const [phase,limit] of [4,2].entries()){
      const groups=new Map<number,{items:Layer[];weight:number}>()
      let sum=0
      const start=batches
      for(const layer of original[phase]){
        const mesh=layer.node as T.Mesh<T.BufferGeometry,T.Material>
        // The r180 opaque sorter uses Material.id, absent in @types/three.
        const id=(mesh.material as T.Material & {id:number}).id
        let group=groups.get(id)
        if(!group){group={items:[],weight:0};groups.set(id,group)}
        group.items.push(layer)
        if(!mesh.frustumCulled||view.intersectsObject(mesh)){
          const g=mesh.geometry,n=Math.min(g.drawRange.count,g.index?.count??g.attributes.position.count)
          const w=256+n/3*(mesh instanceof T.InstancedMesh?mesh.count:1)
          group.weight+=w
          sum+=w
        }
      }
      const size=Math.max(32000,sum/limit)
      let weight=0
      for(const [,{items,weight:cost}] of [...groups].sort(([a],[b])=>a-b)){
        if(batches-start<limit-1&&weight>0&&weight+cost/2>=size&&cost){
          weight=0
          batches++
        }
        for(const item of items)item.phase=batches
        weight+=cost
      }
      batches++
    }
    // Keep pavements and the final transparent pass intact.
    for(const layer of original[2])layer.phase=batches
    for(const layer of original[3])layer.phase=batches+1
    this.passes=batches+2
  }
  begin(scene:T.Scene,camera:T.PerspectiveCamera,width:number,height:number,actors?:T.Group,refresh=false){
    this.renewing=!!actors&&refresh&&this.people===actors&&
      width===this.buffer.width&&height===this.buffer.height&&width*height<=1100000
    this.renewedPhase=-1
    this.reusable=false
    this.backdrop(actors)
    if(this.renewing)this.copyPrevious(width,height)
    else if(!actors||this.previous?.width!==width||this.previous.height!==height)this.dropPrevious()
    this.active=true
    this.phase=0
    this.buffer.setSize(width,height)
    // A pass updating shadows must see every caster. Only subdivide
    // when the same complete shadow map is available.
    scene.traverseVisible(node=>{
      if(node.parent===actors||!node.layers.test(camera.layers)||!('geometry' in node))return
      const mat=(node as T.Mesh).material as T.Material
      const phase=node.castShadow?0:mat.transparent||node.renderOrder>=1000?3:
        mat.name.startsWith('floor-')?2:
        mat instanceof T.ShaderMaterial||mat instanceof T.MeshLambertMaterial?1:0
      this.layers.push({node,phase,mask:node.layers.mask})
    })
    this.passes=4
    if(this.renewing&&!this.renderer.shadowMap.needsUpdate)this.split(camera)
    this.fence()
  }
  step(scene:T.Scene,camera:T.PerspectiveCamera,resize:()=>void,animate?:()=>void){
    if(this.sync){
      if(this.gl.clientWaitSync(this.sync,0,0)===this.gl.TIMEOUT_EXPIRED)return false
      this.gl.deleteSync(this.sync);this.sync=null
    }
    const renderer=this.renderer
    if(this.phase===this.passes){
      resize()
      this.source(this.buffer)
      this.present(scene,camera)
      this.cancel()
      this.reusable=!!this.people
      return true
    }
    if(this.renewing&&animate&&this.renewedPhase!==this.phase){
      this.renewedPhase=this.phase
      // The animation is a separate presentation, not part of the costs
      // reported for the next completed campus frame.
      const counts={...renderer.info.render}
      animate()
      const {calls,triangles,points,lines}=counts
      Object.assign(renderer.info.render,{calls,triangles,points,lines})
      this.fence()
      return false
    }
    const bg=scene.background,auto=renderer.autoClear
    const actors=this.people,visible=actors?.visible
    if(actors)actors.visible=false
    if(this.phase>0){scene.background=null;renderer.autoClear=false}
    for(const {node,phase} of this.layers)if(phase!==this.phase)node.layers.mask=0
    try{
      renderer.setRenderTarget(this.buffer)
      renderer.render(scene,camera)
    }finally{
      renderer.setRenderTarget(null)
      renderer.autoClear=auto;scene.background=bg
      if(actors)actors.visible=!!visible
      for(const {node,mask} of this.layers)node.layers.mask=mask
    }
    this.phase++
    this.fence()
    return false
  }
}
