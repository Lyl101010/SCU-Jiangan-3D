/** Local CPU preparation only. Reports nested method timings, not the
 * cost of a WebGL draw or independent components that can be added up. */
import {strict as assert} from 'node:assert'
import {build} from 'esbuild'
import {writeFile,readFile} from 'node:fs/promises'
import {open,entry,viewTimeout} from './browser.mjs'
const tag=process.argv[2]||'prepare'
const eager=process.argv.includes('--eager')
const baseline=process.argv[3]==='--eager'?undefined:process.argv[3]
assert(!process.env.CAMPUS_URL)
const code=await build({stdin:{resolveDir:process.cwd(),contents:`
  import {Scenery} from './src/world/scenery'
  import {Materials} from './src/world/materials'
  import {Batch} from './src/model/batch'
  import {DistantBuildings} from './src/world/distance'
  import {loadData} from './src/core/assets'
  import {painted as createMap} from './src/world/painted'
  window.measure=async eager=>{
    const layout=await loadData('layout.json')
    const painted=new WeakSet()
    const create=HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext=function(kind,...args){
      if(kind==='2d')painted.add(this)
      return create.call(this,kind,...args)
    }
    const totals={},textures=[],seen=new Set(),phases=[],start=performance.now()
    const mark=p=>phases.push([p,Math.round(performance.now()-start)])
    let tracking=true
    function sample(owner,key,name){
      const proto=owner.prototype
      const method=proto[key]
      proto[key]=function(...args){
        if(!tracking)return method.apply(this,args)
        const t=performance.now()
        const result=method.apply(this,args)
        if(eager&&name==='texture')void result.image
        if(eager&&name==='appearance'&&args[0]==='labRoof')void result.map.image
        const elapsed=performance.now()-t
        const row=totals[name]??={calls:0,ms:0,max:0}
        row.calls++
        row.ms+=elapsed
        row.max=Math.max(row.max,elapsed)
        if(name==='texture'&&!seen.has(args[0])){
          seen.add(args[0])
          textures.push({name:args[0],side:result.source.data.width,ms:+elapsed.toFixed(1)})
        }
        return result
      }
    }
    sample(Materials,'texture','texture')
    sample(Materials,'use','appearance')
    sample(Materials,'floor','floor')
    sample(Batch,'build','pack')
    sample(Batch,'sign','signs')
    sample(DistantBuildings,'add','distant')
    sample(DistantBuildings,'finish','concatenate')
    const world=new Scenery(document.createElement('canvas'),layout)
    mark('renderer')
    world.setQuality('medium')
    await world.init(mark)
    mark('prepared')
    tracking=false
    const round=n=>Math.round(n*10)/10
    for(const row of Object.values(totals)){row.ms=round(row.ms);row.max=round(row.max)}
    const memory=performance.memory?.usedJSHeapSize
    // The lab roof enters the cache through Materials.use rather than
    // Materials.texture. Check its actual canvas without forcing a read.
    const ready=[...textures.map(t=>t.name),'labRoof'].filter(name=>
      painted.has(world.mat.maps.get(name).source.data))
    // Outside the timed interval, also visit the surfaces exclusive to
    // closer views. Visit the shared western copy before its original.
    for(const key of ['westBlock','courtVent','fanPanel','eastPanel','towerScreen','galleryTile'])
      world.mat.texture(key)
    let calls=0
    const lazy=createMap(8,ctx=>{calls++;ctx.fillRect(0,0,8,8)})
    const copy=lazy.clone()
    copy.repeat.set(2,3)
    if(calls||lazy.repeat.x!==1||copy.source!==lazy.source)throw Error('Clone prepared too early')
    if(copy.image!==lazy.image||calls!==1)throw Error('Clone prepared twice')
    const spare=createMap(8,()=>calls++),final=document.createElement('canvas')
    spare.image=final
    if(spare.image!==final||calls!==1)throw Error('Replaced fallback was painted')
    const pixels={}
    for(const [key,map] of [...world.mat.maps.entries()].reverse()){
      const canvas=map.image
      if(!painted.has(canvas)||map.image!==canvas)throw Error(key+' did not return a stable image')
      const raw=canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height)
      const digest=await crypto.subtle.digest('SHA-256',raw.data)
      pixels[key]=[Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join(''),
        canvas.width,canvas.height,map.wrapS,map.wrapT,map.colorSpace,map.anisotropy,map.repeat.toArray(),
        map.rotation,map.offset.toArray(),map.matrix.toArray(),map.matrixAutoUpdate]
    }
    if(world.mat.texture('westBlock').source!==world.mat.texture('residencePaving').source)
      throw Error('West paving no longer shares the residence source')
    return {eager,software:world.software,phases,totals,textures,memory,items:world.landmarks.length,ready,pixels}
  }
`},bundle:true,platform:'browser',write:false,define:{'import.meta.env.BASE_URL':JSON.stringify('./')}})
const {browser,page,errors}=await open({root:'public'})
page.setDefaultTimeout(viewTimeout(60000))
try{
  await page.route(entry+'prepare.html',r=>r.fulfill({body:'<!doctype html>',contentType:'text/html'}))
  await page.goto(entry+'prepare.html')
  await page.addScriptTag({content:code.outputFiles[0].text})
  const results=await page.evaluate(flag=>window.measure(flag),eager)
  assert.deepEqual(errors,[])
  assert(results.items>75)
  await writeFile('artifacts/'+tag+'.json',JSON.stringify(results,null,2))
  const {items,software,phases,totals,textures,memory}=results
  const {ready,pixels}=results
  const groups={
    '128x128':'eastPanel',
    '256x256':'asphalt brick courtPaving fanPanel hedge inlayPaving mosaic paving plaster road roof stone towerScreen wood',
    '512x512':'archPaving artStone ashlar courtVent eastPaving facingPanel galleryTile gateAshlar grass knowledgePaving labPaving '+
      'marketPaving officePaving quayStone residencePaving residenceTile southPaving stairStone swimPaving westBlock westYard youthPaving',
    '512x256':'labRoof',
    '768x512':'artLeaf',
    '1024x1024':'arenaPaving',
    '2048x512':'artPrint'
  }
  const expected=Object.fromEntries(Object.entries(groups).flatMap(([size,names])=>
    names.split(' ').map(name=>[name,size])))
  const sizes=Object.fromEntries(Object.entries(pixels).map(([name,[,w,h]])=>[name,w+'x'+h]))
  assert.deepEqual(sizes,expected)
  assert.deepEqual(ready.sort(),eager?[...textures.map(t=>t.name),'labRoof'].sort():[])
  if(baseline)assert.deepEqual(pixels,JSON.parse(await readFile('artifacts/'+baseline+'.json','utf8')).pixels)
  console.log({items,software,phases,totals,memory,initial:ready.length,checked:Object.keys(pixels).length})
  console.table(textures.sort((a,b)=>b.ms-a.ms).slice(0,10))
}finally{await browser.close()}
