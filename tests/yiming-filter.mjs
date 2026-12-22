/** Inspect the minified fins near the passage at a fixed perspective.
 * Diagnostic build only. The enlarged samples are separate actual draws. */
import {strict as assert} from 'node:assert'
import {writeFile} from 'node:fs/promises'
import {open,entry} from './browser.mjs'
assert(!process.env.CAMPUS_URL)
const [tag='yiming',shot='yimingWalk',quality='medium']=process.argv.slice(2)
const rect={yimingWalk:[532,186,254,268],mingyuanPhoto:[20,185,264,195],
  mingyuanPlaza:[139,0,284,219]}[shot]
assert(rect)
const {browser,page,errors}=await open({width:970,height:650,root:'diagnostic'})
page.setDefaultTimeout(145000)
try{
  await page.goto(entry+'?'+new URLSearchParams({shot,quality}),{waitUntil:'domcontentloaded'})
  await page.waitForFunction(()=>{
    const m=window.__metrics?.()
    return m?.frames>0&&!m.fast&&!m.flight&&!m.drawing&&!m.loading&&m.scale===1
  })
  const {images,...info}=await page.evaluate(({shot,rect})=>{
    document.body.dataset.ready='probe'
    const w=window.profileScene
    const {scene,camera,renderer:r,canvas}=w
    const building=w.landmarks.find(item=>item.id==='w604461377')
    if(window.profileNav.preset!==shot||!building.detail)throw Error('Expected detailed Yiming')
    const materials=new Set()
    building.current.traverseVisible(mesh=>{
      if(mesh.material?.userData.physicalArea==='yiming')materials.add(mesh.material)
    })
    if(!materials.size)throw Error('missing fin surfaces')
    const images={},gl=r.getContext()
    const [x,y,width,height]=rect
    const draw=(factor,name)=>{
      camera.setViewOffset(970*factor,650*factor,x*factor,y*factor,width*factor,height*factor)
      r.setRenderTarget(null)
      r.setSize(width*factor,height*factor,false)
      r.render(scene,camera)
      if(gl.getError()!==gl.NO_ERROR)throw Error(name+' draw failed')
      images[name]=canvas.toDataURL().split(',')[1]
    }
    draw(1,'native')
    draw(4,'fine')
    // Visualize just the shader's local variables on the same faces.
    // R = projected footprint in periods / 2, G = light edge fraction,
    // B = outward position (m). The diagnostic is written unencoded.
    let edits=0
    for(const m of materials){
      const key=m.customProgramCacheKey()
      const prior=m.onBeforeCompile.bind(m)
      m.customProgramCacheKey=()=>key+'-fin-inspection'
      m.onBeforeCompile=(s,renderer)=>{
        prior(s,renderer)
        const source=s.fragmentShader
        const finish='outgoingLight=yimingFinish(outgoingLight,vCampusPos,sun,night,clouds,twilight);'
        if(!source.includes(finish)||!source.includes('return mix(original,color,filtered);'))
          throw Error('Unexpected shader')
        s.fragmentShader=source.replace('return mix(original,color,filtered);','return vec3(width*.5,cap,z);')
          .replace(finish,finish+'gl_FragColor=vec4(outgoingLight,1.);return;')
        edits++
      }
      m.needsUpdate=true
    }
    draw(1,'mask')
    return {images,edits,rect,materials:materials.size}
  },{shot,rect})
  for(const [name,image] of Object.entries(images))
    await writeFile('artifacts/'+tag+'-'+name+'.png',Buffer.from(image,'base64'))
  console.log(shot,quality,JSON.stringify(info))
  assert(info.edits>0)
  assert.deepEqual(errors,[])
}finally{await browser.close()}
