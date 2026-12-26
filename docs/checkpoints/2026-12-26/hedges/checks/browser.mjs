import {strict as assert} from 'node:assert'
import {readFileSync} from 'node:fs'
import {extname,resolve,sep} from 'node:path'
import {open} from '../tests/browser.mjs'
const base='https://campus.test'
process.env.CAMPUS_URL=base+'/'
const views=process.argv[2]?.split(',')??['eastDiningFace','eastFourDoor','walk']
const builds=process.argv[3]?.split(',')??['before','after']
const source=resolve('artifacts/web')+sep
const types={'.js':'text/javascript','.css':'text/css','.html':'text/html','.webp':'image/webp','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.woff2':'font/woff2'}
const {browser,page,errors}=await open({width:1080,height:720})
page.setDefaultTimeout(145000)
await page.route('**/*',route=>{
  const url=new URL(route.request().url())
  assert.equal(url.origin,base)
  const name=decodeURIComponent(url.pathname).replace(/\/$/,'/index.html').slice(1)
  const file=resolve(source,name)
  assert.ok(file.startsWith(source))
  return route.fulfill({body:readFileSync(file),contentType:types[extname(file)]||'application/octet-stream'})
})
const d=Math.hypot(31.85,37.9),cos=-31.85/d,sin=37.9/d
const local=([x,y,z])=>[(x-227.48)*cos-(z+508.93)*sin,(x-227.48)*sin+(z+508.93)*cos,y]
const metrics=()=>page.evaluate(()=>window.__metrics())
const settled=async()=>{
  await page.waitForFunction(()=>{
    const m=window.__metrics()
    return !m.loading&&!m.drawing&&!m.fast&&!m.flight&&m.scale===1&&m.frames>0
  })
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))))
  return metrics()
}
async function walk(build){
  const start=await settled()
  console.log(build,'arrival',local(start.camera))
  await page.screenshot({path:'artifacts/'+build+'-front.png'})
  await page.keyboard.down('w')
  await page.keyboard.down('a')
  try{
    await page.waitForFunction(([c,s])=>{
      const [x,,z]=window.__metrics().camera
      return (x-227.48)*c-(z+508.93)*s<9.83
    },[cos,sin],{polling:24,timeout:45000})
  }finally{
    await page.keyboard.up('w')
    await page.keyboard.up('a')
  }
  const [u,v,h]=local((await settled()).camera)
  const aim=[6.45,3.73,.586]
  const yaw=Math.atan2(aim[0]-u,v-aim[1])
  const pitch=Math.atan2(aim[2]-h,Math.hypot(u-aim[0],v-aim[1]))
  console.log(build,'walk station',u,v,h,'aim',yaw,pitch)
  await page.mouse.move(870,220)
  await page.mouse.down()
  await page.mouse.move(870+yaw/.0036,220+(.12-pitch)/.0036)
  await page.mouse.up()
  await settled()
}
try{
  for(const shot of views)for(const build of builds){
    const walkMode=shot==='walk'
    const query=walkMode?'mode=walk&place=w923118807':'shot='+shot+'&capture=1'
    const url=base+'/'+build+'/?'+query+'&quality=medium&weather=overcast&season=summer'
    console.log(new Date().toISOString(),'load',build,shot)
    await page.goto(url,{waitUntil:'domcontentloaded'})
    await page.waitForSelector('body[data-ready=campus]')
    await page.waitForSelector('#loader',{state:'hidden'})
    const a=await settled()
    if(walkMode)await walk(build)
    else await page.addStyleTag({content:'#ui,#labels,#loader{display:none!important}'})
    const m=await settled()
    assert.equal(m.presentedWeather,'overcast')
    assert.ok(m.detail.includes('homes-east'))
    console.log(new Date().toISOString(),build,shot,m.camera,m.focus,m.fov,m.draws,m.triangles,m.frames)
    await page.screenshot({path:'artifacts/'+build+'-'+shot+'.png'})
  }
  assert.deepEqual(errors,[])
}finally{await browser.close()}
