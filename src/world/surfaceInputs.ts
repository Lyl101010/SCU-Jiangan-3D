import * as T from 'three'

type Pair={source:T.Mesh,instance:T.InstancedMesh}

// Within these finishes different surfaces use the same solid program,
// e.g. a brick face with plaster boxes. Keep generic / single-use surfaces
// out of the cache. The shop glazing and palm leaves use real local axes.
const companions=new Set(['teaching-wall','west-tower','shop-walk','entrance','quay'])

/** On software renderers, use the same physical program for a facade's
 * surfaces and its tinted box instances. One white identity instance
 * preserves the baked positions, normals, UV seams and vertex colours. */
export class StationaryInputs {
  private pairs=new WeakMap<T.Mesh,Pair>()
  private active:Pair[]=[]
  private frustum=new T.Frustum()
  private clip=new T.Matrix4()

  eligible(node:T.Mesh){
    const {material:m,userData:d}=node
    if(!d.fixedSurface||!(m instanceof T.MeshStandardMaterial)||m.transparent)return false
    const area=m.userData.physicalArea
    if(area==='shop-glass'||area==='palm-leaf')return false
    return !!d.pairedBoxes||companions.has(area)||area==='cafe-entry'&&m.name==='foliage'
  }
  private pair(source:T.Mesh){
    let pair=this.pairs.get(source)
    if(!pair){
      const {geometry}=source
      const instance=new T.InstancedMesh(geometry,source.material,1)
      instance.setColorAt(0,new T.Color(1,1,1))
      instance.name=source.name
      pair={source,instance}
      this.pairs.set(source,pair)
      // The instance is detached when a detail group leaves the scene.
      const forget=()=>{
        geometry.removeEventListener('dispose',forget)
        this.pairs.delete(source)
        instance.dispose()
      }
      geometry.addEventListener('dispose',forget)
    }
    const {instance}=pair
    instance.material=source.material
    instance.layers.mask=source.layers.mask
    instance.renderOrder=source.renderOrder
    instance.frustumCulled=source.frustumCulled
    instance.castShadow=source.castShadow
    instance.receiveShadow=source.receiveShadow
    // Scene.onBeforeRender runs after the world matrices were updated.
    instance.matrixWorld.copy(source.matrixWorld)
    return pair
  }
  // Startup only needs a representative, without touching the hierarchy.
  prepare(source:T.Mesh){return this.pair(source).instance}

  select(scene:T.Scene,camera:T.Camera,shadow?:T.Frustum){
    const clip=this.clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
    this.frustum.setFromProjectionMatrix(clip)
    scene.traverseVisible(node=>{
      if(!node.userData.fixedSurface||!(node instanceof T.Mesh)||!node.layers.test(camera.layers)||!this.eligible(node))return
      if(node.frustumCulled&&!this.frustum.intersectsObject(node)&&
        !(shadow&&node.castShadow&&shadow.intersectsObject(node)))return
      this.active.push(this.pair(node))
    })
    // Keep the original hierarchy intact while traversing. The refinement
    // passes and the two mirrors each have their own visibility and masks.
    for(const {source,instance} of this.active){
      source.layers.mask=0
      source.add(instance)
    }
  }
  restore(){
    for(const {source,instance} of this.active){
      source.layers.mask=instance.layers.mask
      source.remove(instance)
    }
    this.active.length=0
  }
}
