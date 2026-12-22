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
    // A strip inside the top storey of the angled wall. In yimingWalk
    // this stays clear of slabs, link, sky and the last solid return.
    // At this scale no individual tip there can be sampled reliably.
    const strip={}
    const draw=(factor,name)=>{
      camera.setViewOffset(970*factor,650*factor,x*factor,y*factor,width*factor,height*factor)
      r.setRenderTarget(null)
      r.setSize(width*factor,height*factor,false)
      r.render(scene,camera)
      if(shot==='yimingWalk'&&factor===1){
        const rgba=new Uint8Array(width*height*4)
        gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,rgba)
        const green=[]
        for(let i=154;i<226;i++)for(let v=1;v<14;v++){
          const j=Math.floor(i*.567)+v
          green.push(rgba[4*((height-1-j)*width+i)+1])
        }
        const mean=green.reduce((s,a)=>s+a,0)/green.length
        const sigma=Math.sqrt(green.reduce((s,a)=>s+(a-mean)**2,0)/green.length)
        strip[name]={count:green.length,mean,sigma}
      }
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
    return {images,edits,strip,rect,materials:materials.size}
  },{shot,rect})
  for(const [name,image] of Object.entries(images))
    await writeFile('artifacts/'+tag+'-'+name+'.png',Buffer.from(image,'base64'))
  console.log(shot,quality,JSON.stringify(info))
  assert(info.edits>0)
  if(shot==='yimingWalk'&&quality==='medium'){
    const {native,mask}=info.strip
    assert(native.count===936&&native.sigma<1.7,'excessive striping on distant fins')
    assert(Math.abs(mask.mean-255*.27)<1&&mask.sigma<1,'incomplete area coverage')
  }
  assert.deepEqual(errors,[])
}finally{await browser.close()}
