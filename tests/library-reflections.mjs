/** Compare the same frame with and without the live facade profile.
 * Only the local software profiling build exposes scene objects. */
import {strict as assert} from 'node:assert'
import {mkdir,writeFile} from 'node:fs/promises'
import {open,entry} from './browser.mjs'
assert.ok(!process.env.CAMPUS_URL)
const [tag='square']=process.argv.slice(2)
assert.match(tag,/^[\w-]+$/)
await mkdir('artifacts/'+tag,{recursive:true})
const {browser,page,errors}=await open({width:1000,height:667,root:'diagnostic'})
try{
  page.setDefaultTimeout(150000)
  await page.emulateMedia({reducedMotion:'reduce'})
  await page.goto(entry+'?shot=sun&weather=golden&quality=medium&capture=1',{waitUntil:'domcontentloaded'})
  await page.waitForFunction(()=>{
    const s=window.__metrics?.()
    return s&&s.frames&&!s.drawing&&!s.loading&&!s.fast&&!s.flight&&s.scale===1
  })
  const result=await page.evaluate(()=>{
    const w=window.profileScene,{renderer,camera,scene,canvas,mat}=w
    const profile=mat.libraryView,ref=profile.texture
    if(!w.software||!ref.value)throw Error('Missing library projection')
    document.body.dataset.ready='probe'
    const texture=ref.value
    let disposed=0
    texture.addEventListener('dispose',()=>{disposed++})
    const frames={}
    function compare(mode){
      const {width,height}=canvas
      const gl=renderer.getContext()
      function read(on,suffix){
        ref.value=on?texture:null
        renderer.setRenderTarget(null)
        renderer.render(scene,camera)
        const rgba=new Uint8Array(width*height*4)
        gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,rgba)
        if(gl.getError()!==gl.NO_ERROR)throw Error('Readback failed')
        if(suffix)frames[mode+suffix]=canvas.toDataURL('image/png').split(',')[1]
        return rgba
      }
      const a=read(true,'-view'),b=read(false,'-empty'),c=read(true)
      let left=0,right=0,outside=0,unstable=0
      for(let i=0;i<a.length;i+=4){
        const x=(i/4%width+.5)/width,y=1-(Math.floor(i/4/width)+.5)/height
        const different=q=>Math.max(Math.abs(a[i]-q[i]),Math.abs(a[i+1]-q[i+1]),Math.abs(a[i+2]-q[i+2]))
        if(different(c)>8)unstable++
        if(different(b)<=8)continue
        if(x<.68||x>.997||y<.332||y>.58)outside++
        else if(x<.84)left++
        else right++
      }
      return {width,height,left,right,unstable,outside}
    }
    const rest=compare('rest')
    const t=performance.now()*.001+120
    camera.position.x+=.012
    if(!w.render(t,window.profileNav.focus,true)||!w.fast)throw Error('Missing moving pass')
    const moving=compare('motion')
    // Drive the normal range checks even if the software path is moving.
    w.setWeather('sunny')
    w.detail(t+1)
    const released=!ref.value&&disposed===1
    w.setWeather('golden')
    w.detail(t+2)
    const restored=ref.value===texture&&!profile.pending
    return {frames,rest,moving,released,restored}
  })
  for(const [name,data] of Object.entries(result.frames))
    await writeFile('artifacts/'+tag+'/'+name+'.png',Buffer.from(data,'base64'))
  delete result.frames
  console.log(result)
  assert.deepEqual(errors,[])
  assert.ok(result.released&&result.restored)
  for(const f of [result.rest,result.moving]){
    assert.ok(f.left>f.width*.28&&f.right>f.width*.28,'missing a wing')
    assert.ok(f.outside<10,'profile escapes entrance glass')
    assert.ok(f.unstable<10,'successive draws changed at fixed time')
  }
}finally{await browser.close()}
