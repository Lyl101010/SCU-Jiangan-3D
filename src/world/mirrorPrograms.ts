import * as T from 'three'

const tone='#include <tonemapping_fragment>'
const output='#include <colorspace_fragment>'
const fog='#include <fog_fragment>'
const linearFog=T.ShaderChunk.fog_fragment.replace(/\bfogColor\b/g,'(inMirror ? mirrorFog : fogColor)')

/** A static view on a software driver can otherwise compile nearly all of
 * its physical materials twice. Let one program write either display or
 * linear light. Keep the same geometry, lighting, wet surfaces and shadows. */
export class MirrorPrograms {
  private materials=new WeakSet<T.Material>()
  private enabled={value:false}
  private fog={value:new T.Color()}
  private clear=new T.Color()
  private attach(m:T.Material){
    if(this.materials.has(m))return
    this.materials.add(m)
    const key=m.customProgramCacheKey(),previous=m.onBeforeCompile.bind(m)
    m.customProgramCacheKey=()=>key+'-reflection-v1'
    m.onBeforeCompile=(s,renderer)=>{
      previous(s,renderer)
      const source=s.fragmentShader
      // Spray and street furniture explicitly apply ACES for linear draws
      // too. Keep that behaviour when the renderer defines TONE_MAPPING.
      const both=source.includes('=ACESFilmicToneMapping(gl_FragColor.rgb)')
      s.uniforms.inMirror=this.enabled
      s.uniforms.mirrorFog=this.fog
      s.fragmentShader='uniform bool inMirror;\nuniform vec3 mirrorFog;\n'+source
        .replace(tone,both?tone:'if(!inMirror){\n'+tone+'\n}')
        .replace(output,'if(!inMirror){\n'+output+'\n}')
        .replace(fog,linearFog)
    }
    m.needsUpdate=true
  }
  // Call after visibility and level-of-detail selection, before compiling
  // or drawing. Tiles may arrive or be released between stationary frames.
  prepare(scene:T.Scene){
    scene.traverseVisible(o=>{
      // Layer 1 alone is display-only. Include the fountain's extra layer.
      if(o.layers.mask===2||!(o instanceof T.Mesh||o instanceof T.Line||o instanceof T.Points))return
      if(Array.isArray(o.material))o.material.forEach(m=>this.attach(m))
      else this.attach(o.material)
    })
  }
  /** r180 uses isXRRenderTarget to select the display program key. It
   * also forces linear framebuffer storage, so the attachment remains
   * RGBA8 or RGBA16F. Restore all metadata before the texture is sampled. */
  draw(renderer:T.WebGLRenderer,scene:T.Scene,camera:T.PerspectiveCamera,target:T.WebGLRenderTarget){
    const rt=target as T.WebGLRenderTarget & {isXRRenderTarget?:boolean}
    const bg=scene.background,xr=rt.isXRRenderTarget,color=rt.texture.colorSpace
    if(scene.fog)this.fog.value.copy(scene.fog.color)
    if(bg instanceof T.Color)scene.background=this.clear.copy(bg).convertSRGBToLinear()
    this.enabled.value=true
    rt.isXRRenderTarget=true
    rt.texture.colorSpace=T.SRGBColorSpace
    try{
      renderer.setRenderTarget(rt)
      renderer.render(scene,camera)
    }finally{
      rt.texture.colorSpace=color
      rt.isXRRenderTarget=xr
      this.enabled.value=false
      scene.background=bg
    }
  }
}

export function drawMirror(renderer:T.WebGLRenderer,scene:T.Scene,camera:T.PerspectiveCamera,
                           target:T.WebGLRenderTarget,shared?:MirrorPrograms){
  if(shared)shared.draw(renderer,scene,camera,target)
  else{
    renderer.setRenderTarget(target)
    renderer.render(scene,camera)
  }
}
