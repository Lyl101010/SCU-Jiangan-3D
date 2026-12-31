/** Compare the Jingxing rows with and without the contact sheet.
 * Build with VITE_PROFILE=1, then run
 * node tests/jingxing-view.mjs rows diagnostic plazaAerial 1140 657 */
import {strict as assert} from 'node:assert'
import {writeFile} from 'node:fs/promises'
import {open,entry,viewTimeout} from './browser.mjs'
assert(!process.env.CAMPUS_URL)
const [tag='rack',root='diagnostic',shot='plazaAerial',W='1140',H='657']=process.argv.slice(2)
assert.match(tag,/^[\w-]+$/)
assert.match(shot,/^\w+$/)
const {browser,page,errors}=await open({root,width:+W,height:+H})
page.setDefaultTimeout(viewTimeout(250000))
try{
  await page.goto(entry+'?quality=medium&shot='+shot+'&capture=1',{waitUntil:'domcontentloaded'})
  await page.waitForSelector('body[data-ready=campus]')
  await page.waitForSelector('#loader',{state:'hidden'})
  await page.waitForFunction(()=>{
    const m=window.__metrics()
    return !m.fast&&!m.drawing&&!m.loading&&m.frames>1&&m.scale===1
  })
  const result=await page.evaluate(()=>{
    document.body.dataset.ready='probe'
    const w=window.profileScene
    if(!w||!w.software)throw Error('Local diagnostic only')
    const {camera,renderer:r,scene,mat}=w
    const mask=mat.parked.get('knowledge-entry')?.cycleMask
    if(!mask)throw Error('missing contact sheet')
    const source=mask.value
    const blank=source.clone(),surface=document.createElement('canvas')
    surface.width=surface.height=1
    surface.getContext('2d').fillRect(0,0,1,1)
    blank.source=new source.source.constructor(surface)
    blank.needsUpdate=true
    const rows=w.furniture.root.children.filter(o=>o.name.startsWith('景行路')&&o.count>0)
    const data=rows.map(m=>[m.name,m.count,m.geometry.index.count/3])
    w.env.clock.value=.18
    r.setRenderTarget(null)
    r.setScissorTest(false)
    r.setViewport(0,0,w.canvas.width,w.canvas.height)
    const show=(visible,lit)=>{
      for(const mesh of rows)mesh.visible=visible
      mask.value=lit?source:blank
      r.info.reset()
      r.render(scene,camera)
      return {png:w.canvas.toDataURL().split(',')[1],calls:r.info.render.calls,tri:r.info.render.triangles}
    }
    show(true,true)
    const full=show(true,true),empty=show(false,false),shade=show(false,true),again=show(true,true)
    const error=r.getContext().getError()
    return {data,full,empty,shade,error,repeat:again.png===full.png}
  })
  for(const id of ['full','empty','shade']){
    const {png,calls,tri}=result[id]
    await writeFile('artifacts/'+tag+'-'+id+'.png',Buffer.from(png,'base64'))
    console.log(id,calls,tri)
  }
  console.log('bikes',result.data,'repeat',result.repeat)
  assert.equal(result.error,0)
  assert.equal(result.repeat,true)
  if(shot==='plazaAerial'&&+W===1140&&+H===657){
    assert.equal(result.data.length,1)
    const [[,count,triangles]]=result.data
    assert.equal(count,63)
    assert.ok(count*triangles<=6100)
    assert.equal(result.full.tri-result.shade.tri,triangles*count)
    assert.equal(result.full.calls-result.shade.calls,1)
    assert.equal(result.empty.tri,result.shade.tri)
    assert.ok(result.shade.png!==result.empty.png&&result.full.png!==result.shade.png)
  }
  assert.deepEqual(errors,[])
}finally{await browser.close()}
