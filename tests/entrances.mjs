/** Click actual, displayed triangles at the new entrances. These shots use
 * the public URL camera presets and require neither hooks nor a profile build. */
import {strict as assert} from 'node:assert'
import {open,entry} from './browser.mjs'

const [name='doors',quality='low',only='',weather='sunny',device='desktop']=process.argv.slice(2)
const limit=Number(process.env.CAMPUS_VIEW_TIMEOUT_MS??0)
assert.ok(Number.isSafeInteger(limit)&&limit>=0,'Invalid entrance timeout')
const phone=device==='mobile'
const {browser,page,errors}=await open(phone?{width:390,height:844,mobile:true}:{width:1024,height:668})
if(limit)page.setDefaultTimeout(limit)
const cases=phone?[
  ['researchEntry',195,542,'e-nw-research'],
  ['westEightPortrait',103,465,'w599579631'],
  ['yimingWalk',149,498,'w604461377']
]:[
  ['mingyuanPhoto',534,377,'w604461376'],
  ['qimingDoor',512,355,'w604436540'],
  ['westEightGate',222,322,'w599579631'],
  ['westTenGate',246,336,'w599573411'],
  ['civil',512,466,'w599652567'],
  ['mechanics',512,458,'w337931367'],
  ['northernInner',285,428,'e-security-n'],
  ['northernLane',226,321,'e-security-s'],
  ['northwestNorth',512,450,'w599535946'],
  ['northwestMaterials',512,450,'w599535947'],
  ['innerWorkshop',512,432,'w599652561'],
  ['energyDoor',512,340,'w599534386'],
  ['parcelDoor',512,350,'w950228545'],
  ['southBack',512,466,'e-south-canteen'],
  ['southSteps',496,393,'e-south-canteen'],
  ['researchEntry',507,375,'e-nw-research'],
  ['artsDoor',506,393,'e-art-center'],
  ['marketEnd',418,282,'w599589116'],
  ['marketStudio',504,385,'w599589114'],
  ['westCafe',512,375,'w599571305'],
  ['westCafePhoto',512,366,'w599571305'],
  ['wenDoor',512,323,'w604433542'],
  ['wenGlass',686,297,'w604433542'],
  ['wenName',443,341,'w604433538'],
  ['wenRoad',492,327,'w604433541'],
  ['eastPorch',530,363,'w573626727'],
  ['eastLane',333,306,'w923118807'],
  ['eastSix',512,373,'w956998276'],
  ['engineering',512,374,'e-engineering']
]
try{
  const selected=only?only.split(',').map(view=>cases.find(c=>c[0]===view)):cases
  assert.ok(selected.every(Boolean),'unknown test camera')
  for(const [view,x,y,expected] of selected){
    await page.goto(entry+'?shot='+view+'&quality='+quality+'&weather='+weather,{waitUntil:'domcontentloaded',timeout:limit||80000})
    await page.waitForSelector('body[data-ready=campus]',{timeout:limit||80000})
    await page.waitForSelector('#loader',{state:'hidden',timeout:limit||80000})
    await page.waitForFunction(()=>{const m=window.__metrics();return !m.fast&&!m.drawing&&!m.flight&&!m.loading&&m.frames>=1})
    const before=await page.evaluate(()=>window.__metrics())
    assert.equal(before.weather,weather)
    if(view==='southBack')assert.ok(before.camera[1]<-1.4,'sunken plaza lost its camera height')
    assert.ok(!before.place)
    await page.screenshot({path:'artifacts/'+name+'-'+view+'.png',timeout:limit||62000})
    assert.equal(await page.evaluate(([x,y])=>document.elementFromPoint(x,y)?.id,[x,y]),'map')
    if(phone)await page.touchscreen.tap(x,y)
    else await page.mouse.click(x,y)
    const after=await page.evaluate(()=>window.__metrics())
    assert.equal(after.place,expected,view+' selected '+after.place)
    await page.waitForSelector('#info:not([hidden])')
    if(view==='researchEntry'||view==='westCafe'||view==='westEightGate'||view==='westTenGate'||view==='mingyuanPhoto'||view==='qimingDoor'){
      // Exercise the moving shader and its return to stationary materials.
      await page.keyboard.press('Escape')
      const frames=await page.evaluate(()=>window.__metrics().frames)
      await page.keyboard.down('ArrowRight')
      try{
        await page.waitForFunction(f=>{
          const m=window.__metrics()
          return m.frames>f+1&&(!m.software||m.fast)
        },frames,{timeout:limit||30000})
      }finally{await page.keyboard.up('ArrowRight')}
      await page.waitForFunction(()=>{
        const m=window.__metrics()
        return !m.loading&&!m.fast&&!m.drawing&&m.scale===1
      },null,{timeout:limit||65000})
      const last=await page.evaluate(()=>window.__metrics())
      assert.ok(last.camera.some((c,i)=>Math.abs(c-before.camera[i])>.001))
      await page.screenshot({path:'artifacts/'+name+'-'+view+'-turn.png',timeout:limit||62000})
    }
    console.log('PASS',view,before.camera.map(x=>x.toFixed(2)).join(','),expected)
  }
  assert.deepEqual(errors,[])
}finally{await browser.close()}
