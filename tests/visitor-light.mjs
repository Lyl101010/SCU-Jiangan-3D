/** A fixed pair from the real walking rig. Compare an unmodified standard
 * material with the lamp field, then move the same pose away from the light.
 * This offline diagnostic uses no production globals or full-scene redraw. */
import assert from 'node:assert/strict'
import {build} from 'esbuild'
import {writeFile} from 'node:fs/promises'
import {open,entry} from './browser.mjs'

assert(!process.env.CAMPUS_URL,'offline comparison only')
const tag=process.argv[2]||'walk-light'
const code=await build({
  stdin:{contents:`
    import * as T from 'three'
    import {Visitors} from './src/world/visitors'
    import {Motion} from './src/world/motion'
    import {conditions} from './src/world/materials'
    import {lighting} from './src/world/skyPresets'
    import {marketAxis} from './src/model/marketLane'
    window.check=async()=>{
      const width=384,height=320
      const scene=new T.Scene()
      const canvas=document.createElement('canvas')
      const renderer=new T.WebGLRenderer({canvas,alpha:true,preserveDrawingBuffer:true})
      renderer.setSize(width,height)
      renderer.toneMapping=T.ACESFilmicToneMapping
      const gl=renderer.getContext()
      const camera=new T.PerspectiveCamera(32,width/height,.05,100)
      camera.layers.enable(1)
      const hemi=new T.HemisphereLight(),sun=new T.DirectionalLight()
      const m={env:conditions(),groundMap:await new T.TextureLoader().loadAsync('data/ground.webp')}
      m.groundMap.anisotropy=4
      const motion=new Motion(m,m.env.sun.value)
      const crowd=new Visitors(m,await (await fetch('data/layout.json')).json())
      crowd.people=crowd.people.filter(a=>a.course.start===-34&&a.glance&&a.lead<70)
      scene.add(hemi,sun,crowd.root)
      const frame=shift=>{
        camera.position.fromArray(marketAxis.p(-6.18+shift,1.39,6.11))
        camera.lookAt(...marketAxis.p(-2.55+shift,1.04,4.3))
        camera.updateMatrixWorld()
        const dx=marketAxis.p(shift,0,0),origin=marketAxis.p(0,0,0)
        crowd.root.position.set(dx[0]-origin[0],0,dx[2]-origin[2])
      }
      frame(0)
      crowd.tick(camera,3.81,'high',false)
      const cloth=crowd.figures.mesh.material
      const plain=new T.MeshStandardMaterial({vertexColors:true,roughness:.89,metalness:.02})
      const render=(day,moving,original,shift)=>{
        const sky=lighting(day?'sunny':'night',false)
        m.env.night.value=sky.night
        m.env.sun.value.copy(sky.direction)
        hemi.color.setHex(sky.sky)
        hemi.groundColor.setHex(sky.ground)
        hemi.intensity=sky.ambient
        sun.color.setHex(sky.sun)
        sun.intensity=sky.direct
        sun.position.copy(sky.direction).multiplyScalar(920)
        renderer.toneMappingExposure=sky.exposure
        frame(shift)
        crowd.figures.mesh.material=original?plain:cloth
        if(moving)motion.set(crowd.root,true)
        renderer.render(scene,camera)
        if(moving)motion.set(crowd.root,false)
        const bytes=new Uint8Array(width*height*4)
        gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,bytes)
        return bytes
      }
      const result=[],images={}
      for(const moving of [false,true]){
        for(const [day,shift] of [[true,0],[false,0],[false,12]]){
          const key=(moving?'move':'rest')+(day?'-day':shift?'-away':'-lamp')
          const earlier=render(day,moving,true,shift)
          if(!day&&!shift)images[key+'-before']=canvas.toDataURL()
          const newer=render(day,moving,false,shift)
          images[key]=canvas.toDataURL()
          let n=0,diff=0,prev=0,now=0,clips=0,changed=0
          for(let i=0;i<earlier.length;i+=4){
            if(earlier[i+3]!==255||newer[i+3]!==255)continue
            n++
            const at=p=>.213*p[i]+.715*p[i+1]+.072*p[i+2]
            prev+=at(earlier)
            now+=at(newer)
            if(at(newer)>249)clips++
            const gap=Math.max(...[0,1,2].map(k=>Math.abs(earlier[i+k]-newer[i+k])))
            if(gap>2)changed++
            diff=Math.max(diff,gap)
          }
          result.push({key,n,diff,prev:prev/n,now:now/n,clips,changed})
        }
      }
      return {result,images,actors:crowd.people.length}
    }`,resolveDir:process.cwd()},
  write:false,platform:'browser',target:'es2022',format:'iife',bundle:true,
  define:{'import.meta.env.BASE_URL':JSON.stringify('/SCU-Jiangan-3D/'),'import.meta.env.VITE_PROFILE':'"0"'}
})
const {browser,page,errors}=await open({root:'public'})
try{
  await page.route(entry+'lamp-test.html',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><body></body>'}))
  await page.goto(entry+'lamp-test.html')
  await page.addScriptTag({content:code.outputFiles[0].text})
  const {result,images,actors}=await page.evaluate(()=>window.check())
  for(const [key,image] of Object.entries(images))
    await writeFile('artifacts/'+tag+'-'+key+'.png',Buffer.from(image.split(',')[1],'base64'))
  console.table(result)
  assert.deepEqual(errors,[])
  assert.equal(actors,2)
  for(const row of result){
    assert(row.n>2800)
    if(row.key.endsWith('-day'))assert.equal(row.diff,0)
    else assert(row.clips<row.n*.005)
  }
  for(const kind of ['rest','move']){
    const lamp=result.find(r=>r.key===kind+'-lamp')
    const away=result.find(r=>r.key===kind+'-away')
    const day=result.find(r=>r.key===kind+'-day')
    assert(lamp.changed>lamp.n*.65)
    assert(lamp.now<day.now)
    assert(lamp.now>lamp.prev+6&&lamp.now>away.now+4)
  }
}finally{await browser.close()}
