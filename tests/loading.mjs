/** Check actual requests made by a site build at a project subpath.
 * Pass CAMPUS_URL after deploying the same production artifact to Pages. */
import {open,entry} from './browser.mjs'
import {createHash} from 'node:crypto'
import {readFile} from 'node:fs/promises'
import {strict as assert} from 'node:assert'
const {page,browser,errors}=await open({width:896,height:584})
page.setDefaultTimeout(Number(process.env.CAMPUS_VIEW_TIMEOUT_MS)||75000)
const files=[],opening=[]
const scripts=new Set()
const root=new URL(entry)
page.on('request',req=>{
  const u=new URL(req.url())
  if(u.origin===root.origin&&u.pathname.startsWith(root.pathname)){
    const file=u.pathname.slice(root.pathname.length)
    if(file.endsWith('.js'))scripts.add(file)
    if(file.startsWith('opening/'))opening.push(file)
    if(/^(data|materials|opening)\//.test(file))files.push([file,u.searchParams.get('v')])
  }
})
const validate=async name=>{
  assert.deepEqual(opening,name==='campus'?['opening/bridge-wide.webp']:[],name+' opening view')
  assert.equal(await page.locator('#openingView').count(),0,'loading sources detached')
  if(name==='fallback'){
    assert.ok(scripts.size>0,'no script requests captured')
    let bytes=0
    for(const file of scripts){
      assert.match(file,/^assets\/[\w.-]+\.js$/)
      bytes+=(await readFile('dist/'+file)).byteLength
    }
    assert.ok(bytes<112*1024,'2D scripts unexpectedly large: '+bytes)
    console.log('PASS map scripts',scripts.size,bytes,'decoded bytes')
  }
  for(const [file,digest] of files){
    assert(!file.includes('..'))
    const data=await readFile('dist/'+file)
    assert.equal(digest,createHash('sha256').update(data).digest('hex').slice(0,12),file)
  }
  for(const file of ['layout','earth','cells','canopy','context']){
    const n=files.filter(([s])=>s==='data/'+file+'.json').length
    assert.equal(n,name==='campus'||file==='layout'?1:0,'base requests for '+file)
  }
  if(name!=='campus')assert.deepEqual(files.map(f=>f[0]),['data/layout.json'])
  else {
    for(const file of ['ground','trees','crowns']){
      assert.equal(files.filter(([s])=>s==='data/'+file+'.webp').length,1,'one request for '+file)
    }
    assert(files.some(f=>f[0].startsWith('data/tiles/')))
    assert(files.some(f=>f[0].startsWith('materials/')))
  }
  assert.deepEqual(errors,[])
  console.log('PASS',name,files.length,'versioned data files')
}
async function stage(query,name){
  files.length=0
  opening.length=0
  scripts.clear()
  await page.goto(entry+query,{waitUntil:'domcontentloaded'})
  await page.waitForSelector('body[data-ready='+name+']')
  await page.waitForSelector('#loader',{state:'hidden'})
  if(name==='campus')await page.waitForFunction(()=>{
    const m=window.__metrics()
    return m.frames>0&&!m.loading&&!m.fast&&!m.drawing&&m.scale===1
  })
  await validate(name)
}
try{
  await stage('?flat=1&place=e-south-dorm-a','fallback')
  assert.equal(await page.textContent('#placeTitle'),'江安南区学生宿舍')
  assert.equal(await page.getAttribute('body','data-place'),'e-south-dorm-b')
  const total=Number(await page.textContent('#buildingCount'))
  assert.equal(total,JSON.parse(await readFile('dist/data/layout.json','utf8')).buildings.length)
  await stage('?white=1','white')
  await stage('?place=e-south-dorm-a&mode=walk&quality=medium','campus')
  const m=await page.evaluate(()=>window.__metrics())
  assert.equal(m.mode,'walk')
  // Walking dismisses the location card. Verify the actual destination.
  assert.ok(Math.hypot(m.camera[0]-852.66,m.camera[2]-301.32)<.02,'walk starts at the B approach')
  assert.ok(m.detail.includes('e-south-dorm-b'))
  assert.equal(await page.textContent('#buildingCount'),String(total))
  console.log('PASS legacy link in 2D and 3D, live count',total)
}finally{await browser.close()}
