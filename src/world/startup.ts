import * as T from 'three'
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
  private gl:WebGL2RenderingContext
  private fence:WebGLSync|null=null
  private mirror=new T.PerspectiveCamera()
  constructor(private renderer:T.WebGLRenderer,private scene:T.Scene,private eye:T.PerspectiveCamera,
    lake:number|undefined,wet:boolean,water:T.Mesh,private shared=false){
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
        const key=m.id+'-'+(node instanceof T.InstancedMesh?node.instanceColor?'tinted':'instanced':node.type)
        if(seen.has(key)||node.frustumCulled&&!frustum.intersectsObject(node))return
        seen.add(key)
        list.children.push(node)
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
  step(){
    const gl=this.gl
    if(this.fence){
      if(gl.clientWaitSync(this.fence,0,0)===gl.TIMEOUT_EXPIRED)return false
      gl.deleteSync(this.fence)
      this.fence=null
    }
    const linear=this.reflection.children.length>0
    const list=linear?this.reflection:this.display
    if(!list.children.length)return true
    const previous=this.renderer.getRenderTarget()
    this.batch.children=list.children.splice(0,8)
    if(linear&&!this.shared)this.renderer.setRenderTarget(this.linear)
    try{
      this.renderer.compile(this.batch,linear?this.mirror:this.eye,this.scene)
    }finally{
      if(linear&&!this.shared)this.renderer.setRenderTarget(previous)
      this.batch.children.length=0
    }
    this.fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0)
    gl.flush()
    return false
  }
  dispose(){
    if(this.fence)this.gl.deleteSync(this.fence)
    this.linear.dispose()
    this.display.children.length=0
    this.reflection.children.length=0
  }
}
