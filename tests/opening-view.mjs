/** Exercise the real loader while its layout request is deliberately
 * held. Never interfere with a public visitor or replace the 3D scene. */
import {strict as assert} from 'node:assert'
import {open,entry} from './browser.mjs'
import {createHash} from 'node:crypto'
import {readFile} from 'node:fs/promises'

assert(!process.env.CAMPUS_URL,'Local build only')
const [tag='opening',list='wide,tall,light,slow,missing,decode,nogl,plan,white,entry,nojs']=process.argv.slice(2)
const root=new URL(entry)
for(const mode of list.split(',')){
  const mobile=mode!=='wide'
  const size=mobile?{width:390,height:844,mobile}:{width:1360,height:800}
  const {browser,page,errors}=await open({...size,javaScriptEnabled:mode!=='nojs'})
  const images=[]
  page.setDefaultTimeout(28000)
  const snap=async key=>{
    if(mode!=='nojs')await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))))
    await page.screenshot({path:'artifacts/'+tag+'-'+key+'.png'})
  }
  const legible=async id=>{
    const contrast=await page.locator(id).evaluate(el=>{
      const luminance=rgb=>rgb.match(/\d+/g).slice(0,3).reduce((sum,c,i)=>{
        const v=Number(c)/255
        return sum+[.2126,.7152,.0722][i]*(v<=.04045?v/12.92:((v+.055)/1.055)**2.4)
      },0)
      const style=getComputedStyle(el)
      const a=luminance(style.color),b=luminance(style.backgroundColor)
      return (Math.max(a,b)+.05)/(Math.min(a,b)+.05)
    })
    assert(contrast>=4.5,'Low contrast '+id+' '+contrast.toFixed(2))
  }
  page.on('request',req=>{
    const url=new URL(req.url())
    if(url.origin===root.origin&&url.pathname.startsWith(root.pathname+'opening/'))images.push(url)
  })
  let release
  const gate=new Promise(ok=>{release=ok})
  await page.route(/\/data\/layout\.json\?v=/,async route=>{
    await gate
    await route.fallback().catch(()=>{})
  })
  const main=/\/assets\/index-[\w-]+\.js$/
  if(mode==='entry')await page.route(main,route=>route.fulfill({status:404,body:''}))
  if(mode==='missing')await page.route(/\/opening\//,route=>route.fulfill({status:404,body:''}))
  await page.addInitScript(mode=>{
    if(mode==='decode'){
      const decode=HTMLImageElement.prototype.decode
      HTMLImageElement.prototype.decode=function(){
        return this.id===''&&this.parentElement?.id==='openingView'?
          Promise.reject(new DOMException('image unavailable','EncodingError')):decode.call(this)
      }
    }
    if(mode==='nogl')Object.defineProperty(window,'WebGL2RenderingContext',{value:undefined})
    if(mode==='light'||mode==='slow')Object.defineProperty(navigator,'connection',{
      value:{saveData:mode==='light',effectiveType:mode==='slow'?'2g':'4g'}})
  },mode)
  const scenic=mode==='wide'||mode==='tall'
  try{
    if(mode==='tall')await page.emulateMedia({reducedMotion:'reduce'})
    await page.goto(entry+(mode==='plan'?'?flat=1':mode==='white'?'?white=1':''),{waitUntil:'domcontentloaded'})
    if(mode==='entry'||mode==='nojs'){
      if(mode==='entry'){
        await page.waitForSelector('#recovery')
        assert.match(await page.innerText('#stage'),/程序未能启动/)
        assert.ok(!await page.isVisible('#flat'))
        assert.ok(errors.some(s=>s.includes('404')&&main.test(s)),errors.join(' '))
        assert.ok(errors.every(s=>s.includes('404')),errors.join(' '))
        errors.length=0
        await legible('#retry')
        await legible('#staticPlan')
      }else assert.ok(!await page.isVisible('#loadingStatus'))
      assert.ok(!await page.isVisible('#loadingTrack'))
      assert.equal(images.length,0)
      const link=page.getByRole('link',{name:'查看校园平面图'})
      assert.equal(await link.evaluate(el=>el.href),new URL('campus-plan.svg',entry).href)
      await snap(mode)
      await link.click()
      await page.waitForURL('**/campus-plan.svg')
      assert.deepEqual(errors,[])
      console.log('PASS',mode,'standalone SVG reachable')
      continue
    }
    await page.waitForSelector(scenic?'#loader.scenic':'#loader.plan')
    await page.evaluate(()=>document.fonts.ready)
    assert.equal(images.length,Number(scenic||mode==='missing'||mode==='decode'),mode+' opening requests')
    if(images.length){
      const file='opening/bridge-'+(mobile?'tall':'wide')+'.webp'
      assert.equal(images[0].href.split('?')[0],new URL(file,entry).href)
      const bytes=await readFile('dist/'+file)
      assert.equal(images[0].searchParams.get('v'),createHash('sha256').update(bytes).digest('hex').slice(0,12))
    }
    const bar=page.getByRole('progressbar',{name:'校园加载进度'})
    const percent=await page.innerText('#percent')
    assert.equal(percent,(await bar.getAttribute('aria-valuenow'))+'%')
    const before=await bar.boundingBox()
    assert(before&&before.width>140)
    assert.equal(await page.locator('.openingLocation').isVisible(),scenic)
    assert.ok(await page.locator('.openingCredit a').isVisible())
    if(scenic){
      await snap(mode)
      const button=page.locator('#quickPlan')
      await button.waitFor({state:'visible'})
      assert.deepEqual(await bar.boundingBox(),before)
      const dims=mobile?[[390,844],[320,568],[768,1024],[568,320],[844,390],[390,844]]:
        [[1360,800],[1024,576],[2160,880]]
      for(const [width,height] of dims){
        await page.setViewportSize({width,height})
        const expected=width/height<=.9?'tall':'wide'
        await page.waitForFunction(key=>{
          const img=document.querySelector('#openingView img')
          return img.complete&&img.naturalWidth&&img.currentSrc.includes('bridge-'+key+'.webp')
        },expected)
        const result=await page.evaluate(()=>{
          const rect=id=>document.querySelector(id).getBoundingClientRect()
          const title=rect('.loadingTitle'),bar=rect('#loadingTrack'),status=rect('#loadingStatus')
          const visible=id=>{
            const r=rect(id),p=document.elementFromPoint(r.left+r.width*.5,r.top+r.height*.5)
            return r.width>0&&r.height>0&&r.top>=0&&r.bottom<=innerHeight&&r.left>=0&&r.right<=innerWidth&&
              document.querySelector(id).contains(p)
          }
          const keep=['.openingSchool','.loadingTitle','#stage','#loadingTrack','#quickPlan','.openingCredit a']
          return title.bottom<status.top&&status.bottom<=bar.top&&bar.bottom<rect('#quickPlan').top&&
            rect('#quickPlan').height>=42&&keep.every(visible)&&document.querySelector('#loader').scrollHeight<=innerHeight
        })
        assert.ok(result,'obscured loading controls at '+width+' x '+height)
        await snap(width+'x'+height)
      }
      await page.evaluate(()=>document.querySelector('#map').dispatchEvent(new Event('webglcontextlost',{cancelable:true})))
      await page.waitForSelector('#recovery')
      assert.ok(!await button.isVisible()&&!await bar.isVisible())
      for(const id of ['#retry','#flat']){
        await legible(id)
        const box=await page.locator(id).boundingBox()
        assert(box&&box.height>=42&&box.y+box.height<=size.height)
      }
      await snap(mode+'-recovery')
      await page.keyboard.press('Tab')
      assert.equal(await page.evaluate(()=>document.activeElement.id),'retry')
      await page.keyboard.press('Tab')
      assert.ok(await page.locator('#flat:focus-visible').isVisible())
    }else if(mode==='missing'){
      assert.ok(errors.some(s=>/404 .*opening\/bridge-tall/.test(s)))
      assert.ok(errors.every(s=>s.includes('404')))
      errors.length=0
      await snap(mode)
    }
    assert.deepEqual(errors,[])
    console.log('PASS',mode,percent,'artwork requests including rotation',images.length)
  }finally{
    await page.close()
    release()
    await browser.close()
  }
}
