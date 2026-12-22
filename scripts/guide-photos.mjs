/** Browser evidence for the guide. Keep exact, full-sized PNGs under
 * artifacts, with compact WebP copies for the repository. Each view is
 * requested via a normal public link, with either the whole UI or the
 * preview from the site's own shutter. Nothing on the page is restyled. */
import {open,entry} from '../tests/browser.mjs'
import {writeFile,mkdir,readFile} from 'node:fs/promises'
import {build} from 'esbuild'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
const [folder='guide',names='all',format='1360x850',quality='high']=process.argv.slice(2)
assert.match(format,/^\d{3,4}x\d{3,4}$/)
const [desktopWidth,desktopHeight]=format.split('x').map(Number)
assert.ok(['high','medium','low'].includes(quality))
assert.match(folder,/^[a-zA-Z0-9_-]+$/)
const root='artifacts/'+folder+'/'
await mkdir(root,{recursive:true})
const views={
  summer:'scene=lakeSummer', bank:'shot=lakeBend&weather=afternoon', mobileSummer:'scene=lakeSummer',
  northBank:'shot=lakeNorthBank&weather=dusk', hall:'shot=hall&weather=afternoon',
  qimingWest:'shot=qiming&weather=afternoon', grove:'shot=libraryGrove&weather=afternoon',
  front:'shot=library', westFront:'shot=library&weather=golden', blueFront:'shot=library&weather=night',
  bridgeDay:'shot=bridgePhoto', sunnyPlaza:'shot=sun', golden:'scene=sun', returnSpan:'shot=bridgeReturn&weather=golden',
  home:'', overview:'shot=overview', library:'scene=libraryNorth', dusk:'scene=libraryMirror',
  gate:'scene=gateDusk', bridge:'scene=bridgePhoto', walk:'scene=bridgeWalk', rail:'scene=bridgeRail', morning:'scene=bridgeRail&weather=dawn',
  qiming:'scene=qiming', mingyuan:'scene=mingyuanPhoto', east:'shot=eastLane&weather=overcast',
  west:'scene=westEightGate', youth:'scene=youthWalk', cafe:'shot=westCafe', street:'shot=street&weather=night',
  gym:'scene=gymPhoto', swimming:'scene=swimming', phone:'', entrance:'shot=eastSix&weather=night',
  shuiming:'scene=shuimingFront', qizhi:'shot=qizhiPhoto', qizhiNight:'scene=qizhiPath',
  gateTablet:'shot=gatePanel', gateArch:'shot=gateArch', south:'scene=southGate',
  fountain:'shot=fountain&weather=night', white:'scene=whiteWalk', river:'scene=riverEntry',
  riverCenter:'shot=riverCenter', canal:'scene=canalWalk', crossing:'scene=cultureWalk',
  hill:'scene=hillWalk', law:'shot=lawPhoto', lawShore:'scene=lawBank',
  wenBridge:'shot=wenBridge', wenGlass:'scene=wenGlass', rainGate:'scene=eastPortal',
  passage:'shot=eastPassage&weather=night', steps:'scene=libraryStepView', mobileStreet:'scene=street',
  mobileBridge:'scene=cultureWalk', mobileRail:'scene=bridgeRail', mobileOverview:'shot=overview', mobileSun:'scene=sun'
}
// An unknown camera falls back to the home page for visitors. Refuse to
// catalogue such a result, and compare the actual pose with the source.
const cameras=await build({entryPoints:['src/core/views.ts'],platform:'node',format:'esm',bundle:true,write:false})
const cameraModule=await import('data:text/javascript;base64,'+Buffer.from(cameras.outputFiles[0].contents).toString('base64'))
const cards=JSON.parse(await readFile('data/scenic.json','utf8'))
const picks=names==='all'?Object.keys(views):names.split(',')
for(const name of picks)assert.ok(Object.hasOwn(views,name),'No guide entry '+name)
for(const mobile of [false,true]){
  const list=picks.filter(k=>['phone','entrance','mobileStreet','mobileBridge','mobileRail','mobileOverview','mobileSun','mobileSummer'].includes(k)===mobile)
  if(!list.length)continue
  const width=mobile?390:desktopWidth,height=mobile?844:desktopHeight
  const {browser,page,errors}=await open({width,height,mobile})
  page.setDefaultTimeout(100000)
  try{
    for(const name of list){
      const regular=['home','phone'].includes(name)
      const args=new URLSearchParams(views[name])
      const scene=args.get('scene')
      const id=scene||args.get('shot')||'home'
      // A raw shot selects a camera only. Weather and season defaults
      // belong to a scenic card exclusively when opened via ?scene=.
      const card=scene?cards.find(c=>c.id===scene):undefined
      if(scene)assert.ok(card,'Unknown card '+scene)
      assert.ok(Object.hasOwn(cameraModule.views,id),'Unknown camera '+id)
      const expected=cameraModule.frameView(id,width/height)??cameraModule.views[id]
      const url=entry+(regular?'':'?'+views[name]+'&quality='+quality)
      await page.goto(url,{waitUntil:'domcontentloaded'})
      await page.waitForSelector('body[data-ready=campus]')
      await page.waitForSelector('#loader',{state:'hidden'})
      await page.waitForFunction(()=>{
        const s=window.__metrics()
        return s.frames>0&&!s.fast&&!s.drawing&&!s.loading&&!s.flight&&s.scale===1
      })
      await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true)))))
      let png
      if(regular)png=await page.screenshot({type:'png'})
      else{
        if(mobile){
          await page.tap('#settings')
          await page.tap('#takePhoto')
          await page.tap('#shutter')
        }else{
          await page.keyboard.press('h')
          await page.keyboard.press('Space')
        }
        await page.waitForSelector('#printPhoto[open]')
        await page.evaluate(()=>document.getElementById('printImage').decode())
        const download=page.waitForEvent('download')
        if(mobile)await page.tap('#downloadPhoto')
        else await page.click('#downloadPhoto')
        const source=await (await download).createReadStream()
        const chunks=[]
        for await(const chunk of source)chunks.push(chunk)
        png=Buffer.concat(chunks)
      }
      const m=await page.evaluate(()=>window.__metrics())
      assert.ok(m.triangles>0&&m.draws>0)
      assert.equal(m.scene||null,scene)
      assert.equal(m.weather,args.get('weather')||card?.weather||'sunny')
      assert.equal(m.season,args.get('season')||card?.season||'summer')
      const delta=Math.hypot(...m.camera.map((x,i)=>x-expected.eye[i]),...m.focus.map((x,i)=>x-expected.aim[i]))
      assert.ok(delta<.002&&Math.abs(m.fov-(expected.fov||48))<.001,name+' incorrect framing')
      if(!regular)assert.equal(m.quality,quality)
      const w=png.readUInt32BE(16),h=png.readUInt32BE(20)
      assert.deepEqual([w,h],regular?[width,height]:[m.width,m.height])
      // Decode the actual download. Do not redraw the world or crop credits.
      const encoded=await page.evaluate(async base64=>{
        const img=new Image()
        img.src='data:image/png;base64,'+base64
        await img.decode()
        const c=document.createElement('canvas')
        c.width=img.naturalWidth;c.height=img.naturalHeight
        c.getContext('2d',{alpha:false}).drawImage(img,0,0)
        return c.toDataURL('image/webp',.92)
      },png.toString('base64'))
      assert.ok(encoded.startsWith('data:image/webp;base64,'))
      const webp=Buffer.from(encoded.split(',')[1],'base64')
      assert.deepEqual(errors,[])
      const sha=bytes=>createHash('sha256').update(bytes).digest('hex')
      const meta={name,url,viewport:[width,height],mobile,regular,width:w,height:h,quality:m.quality,
        camera:m.camera,weather:m.weather,season:m.season,bytes:webp.length,png:sha(png),webp:sha(webp)}
      await writeFile(root+name+'.png',png)
      await writeFile(root+name+'.webp',webp)
      await writeFile(root+name+'.json',JSON.stringify(meta,null,2)+'\n')
      console.log('PASS',name,w+'x'+h,m.quality,webp.length,url)
    }
  }finally{await browser.close()}
}
