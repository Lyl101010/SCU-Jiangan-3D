/** Exercise the actual label priority and proxy occlusion without loading
 * the rest of the campus renderer. Compare both phone and desktop crops. */
import {strict as assert} from 'node:assert'
import {readFile} from 'node:fs/promises'
import {build} from 'esbuild'
import {open,entry} from './browser.mjs'

assert(!process.env.CAMPUS_URL)
const pack=await build({stdin:{resolveDir:process.cwd(),contents:`
  import * as T from 'three'
  import {catalog} from './src/navigation/places'
  import {views,frameView} from './src/core/views'
  import {Labels} from './src/ui/labels'
  window.pins=async()=>{
    const data=await (await fetch('./data/layout.json')).json(),places=catalog(data)
    const camera=new T.PerspectiveCamera(55,1,.1,5000)
    const nav={places,mode:'orbit',camera,world:{blocks:[],data}}
    const labels=new Labels(document.getElementById('labels'),nav,()=>{})
    let t=1
    window.gotoPin=(id,mode,turn=0,elapsed=1)=>{
      const aspect=innerWidth/innerHeight
      const {eye,aim,fov,roll}=frameView(id,aspect)??views[id]
      camera.position.fromArray(eye)
      camera.aspect=aspect;camera.fov=fov||48
      camera.lookAt(...aim);camera.rotateZ(T.MathUtils.degToRad(roll||0))
      camera.rotateY(turn)
      camera.updateProjectionMatrix();camera.updateMatrixWorld()
      nav.mode=mode
      t+=elapsed
      labels.draw(t)
      const button=document.getElementById('pin-w604436540')
      if(button.hidden||button.parentNode.hidden)return null
      const {left,width,bottom}=button.getBoundingClientRect()
      return [Math.round(left+width/2),Math.round(bottom)]
    }
  }
`},platform:'browser',write:false,bundle:true,define:{'import.meta.env.BASE_URL':JSON.stringify('./')}})
const {browser,page,errors}=await open({root:'public'})
try{
  await page.route(entry+'pin.html',route=>route.fulfill({
    body:'<!doctype html><meta charset="utf-8"><div id="labels"></div>',contentType:'text/html'}))
  await page.goto(entry+'pin.html')
  const css=await readFile('src/ui/site.css','utf8')
  await page.addStyleTag({content:css.replace('/title.woff','./title.woff')})
  await page.addScriptTag({content:pack.outputFiles[0].text})
  await page.evaluate(()=>window.pins())
  for(const [width,height] of [[1136,752],[1024,731],[768,960],[390,844],[320,900]]){
    await page.setViewportSize({width,height})
    const hit=await page.evaluate(()=>{
      const pins={}
      for(const id of ['wingFoyer','wingAccess','wingGallery','wingLinkB','wingPorch','qimingRoof'])
        pins[id]=window.gotoPin(id,'orbit')
      pins.walk=window.gotoPin('wingFoyer','walk')
      pins.tour=window.gotoPin('wingFoyer','tour')
      pins.back=window.gotoPin('wingFoyer','orbit')
      pins.shift=window.gotoPin('wingFoyer','orbit',.004,.016)
      pins.rest=window.gotoPin('wingFoyer','orbit',.004)
      pins.jump=window.gotoPin('wingAccess','orbit',0,.016)
      return pins
    })
    for(const site of ['wingFoyer','wingAccess','qimingRoof'])assert(hit[site],site+' '+width)
    for(const site of ['wingGallery','wingLinkB']){
      if(width>=1024)assert(hit[site]&&hit[site][0]<width*.2,site+' '+width)
      else assert.equal(hit[site],null,'no glass in portrait '+site)
    }
    assert.equal(hit.wingPorch,null)
    assert.equal(hit.tour,null)
    assert.deepEqual(hit.back,hit.wingFoyer)
    assert.deepEqual(hit.walk,hit.wingFoyer)
    assert.notDeepEqual(hit.shift,hit.back,'stale pin '+width)
    assert.deepEqual(hit.shift,hit.rest,'different attachment after stopping '+width)
    assert.deepEqual(hit.jump,hit.wingAccess,'stale position on camera jump '+width)
    console.log(width,'foyer',hit.wingFoyer,'gallery',hit.wingGallery,'link',hit.wingLinkB,'walk',hit.shift)
  }
  assert.deepEqual(errors,[])
}finally{await browser.close()}
