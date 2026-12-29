import * as T from 'three'
import type {StationaryInputs} from './surfaceInputs'
import {selectSpray} from './waterside'
import {mirrorCamera,clipBelow} from './reflections'

/** A software driver can stall at every new program's first use. Link just
 * the programs in sight, in interruptible groups, before any long draws.
 * A renderer.compile() traversal does not need to change object parents. */
export class Startup {
  private display=new T.Group()
  private reflection=new T.Group()
  private linear=new T.WebGLRenderTarget(1,1,{depthBuffer:false})
  private batch=new T.Group()
  private turns:T.Mesh[]=[]
  private pending:T.WebGLProgram[]=[]
  private gl:WebGL2RenderingContext
  private fence:WebGLSync|null=null
  private mirror=new T.PerspectiveCamera()
  constructor(private renderer:T.WebGLRenderer,private scene:T.Scene,private eye:T.PerspectiveCamera,
    lake:number|undefined,wet:boolean,water:T.Mesh,private shared=false,inputs?:StationaryInputs){
    this.gl=renderer.getContext() as WebGL2RenderingContext
    scene.updateMatrixWorld()
    const visible=(camera:T.PerspectiveCamera,list:T.Group,seen=new Set<string>())=>{
      const frustum=new T.Frustum().setFromProjectionMatrix(
        new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
      scene.traverseVisible(node=>{
        if(!node.layers.test(camera.layers)||!(node instanceof T.Mesh||node instanceof T.Points||node instanceof T.Line))return
        if(node===water&&camera!==eye)return
        const m=node.material
        if(Array.isArray(m)||!m.visible)return
        const paired=inputs!==undefined&&node instanceof T.Mesh&&inputs.eligible(node)
        const kind=paired?'tinted':node instanceof T.InstancedMesh?node.instanceColor?'tinted':'instanced':node.type
        const key=m.id+'-'+kind
        if(seen.has(key)||node.frustumCulled&&!frustum.intersectsObject(node))return
        seen.add(key)
        list.children.push(paired?inputs.prepare(node):node)
      })
    }
    const seen=new Set<string>()
    visible(eye,this.display,this.shared?seen:undefined)
    this.mirror.layers.enable(2)
    if(wet){
      mirrorCamera(this.mirror,eye,.079)
      if(clipBelow(this.mirror,.228))visible(this.mirror,this.reflection,seen)
    }
    if(lake!==undefined){
      selectSpray(this.mirror,lake)
      mirrorCamera(this.mirror,eye,lake)
      clipBelow(this.mirror,lake-.012)
      visible(this.mirror,this.reflection,seen)
    }
  }
  // One representative of each visible sign and facade program is
  // enough, even when every building has a different text texture.
  preparePan(water:T.Mesh,poles:T.Mesh,sky:T.Mesh,ground:T.Mesh[],skyline?:T.Mesh){
    this.turns.push(water,poles,sky)
    if(skyline)this.turns.push(skyline)
    const sign=this.display.children.find(node=>node instanceof T.Mesh&&
      node.material instanceof T.MeshBasicMaterial&&node.material.userData.local)
    const wall=this.display.children.find(node=>node instanceof T.Mesh&&
      node.material instanceof T.MeshLambertMaterial&&node.material.map)
    if(sign instanceof T.Mesh)this.turns.push(sign)
    if(wall instanceof T.Mesh)this.turns.push(wall)
    // Bound even the highest survey view to two small groups.
    this.turns.push(...ground.slice(0,16-this.turns.length))
  }
  step(){
    const gl=this.gl
    if(this.fence){
      if(gl.clientWaitSync(this.fence,0,0)===gl.TIMEOUT_EXPIRED)return false
      gl.deleteSync(this.fence)
      this.fence=null
    }
    // Linking alone defers uniform/attribute queries until the next
    // draw. Resolve only newly linked turn programs, after the fence
    // and before the expensive stationary draw can queue behind them.
    for(const program of this.pending)if(program.usedTimes>0)program.getUniforms()
    this.pending.length=0
    const turning=this.turns.length>0
    const mirror=!turning&&this.reflection.children.length>0
    const linear=turning||mirror&&!this.shared
    const list=turning?this.turns:mirror?this.reflection.children:this.display.children
    if(!list.length)return true
    const previous=this.renderer.getRenderTarget()
    this.batch.children=list.splice(0,8)
    if(linear)this.renderer.setRenderTarget(this.linear)
    try{
      const programs=this.renderer.info.programs,first=programs?.length??0
      this.renderer.compile(this.batch,mirror?this.mirror:this.eye,this.scene)
      if(turning&&programs)this.pending=programs.slice(first)
    }finally{
      if(linear)this.renderer.setRenderTarget(previous)
      this.batch.children.length=0
    }
    this.fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0)
    gl.flush()
    return false
  }
  dispose(){
    if(this.fence)this.gl.deleteSync(this.fence)
    this.turns.length=this.pending.length=0
    this.linear.dispose()
    this.display.children.length=0
    this.reflection.children.length=0
  }
}
