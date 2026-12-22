/** Manual free-camera movement with real key, wheel, button and touch input.
 * Use the same script on the build artifact and on GitHub Pages. */
import {strict as assert} from 'node:assert'
import {open,entry} from './browser.mjs'

const [tag='orbit',device='desktop']=process.argv.slice(2),mobile=device==='mobile'
const {browser,page,errors}=await open(mobile?{width:390,height:844,mobile:true}:{width:1024,height:672})
page.setDefaultTimeout(85000)
const wait=(fn,arg)=>page.waitForFunction(fn,arg)
const say=async label=>{
  const m=await page.evaluate(()=>window.__metrics())
  console.log(label,m.camera.map(v=>v.toFixed(3)).join(' '),'dist',distance(m.camera,m.focus).toFixed(2))
  assert.equal(m.mode,'aerial')
  assert(!m.place,'gesture inspected a building')
  return m
}
const distance=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i]))
const stable=async()=>{
  await page.evaluate(()=>new Promise(res=>requestAnimationFrame(()=>requestAnimationFrame(()=>res(true)))))
  await wait(()=>{const s=window.__metrics();return !s.fast&&!s.flight&&!s.loading&&!s.drawing&&s.scale===1})
}
const visit=async(key,weather='sunny')=>{
  await page.goto(entry+'?shot='+key+'&quality=low&weather='+weather,{waitUntil:'domcontentloaded'})
  await page.waitForSelector('body[data-ready=campus]')
  await page.waitForSelector('#loader',{state:'hidden'})
  await stable()
  return say(key)
}
const photo=label=>page.screenshot({path:'artifacts/'+tag+'-'+label+'.png'})
const press=async id=>{await (mobile?page.tap('#'+id):page.click('#'+id));await stable()}
try{
  const init=await visit('street','night')
  const cdp=await page.context().newCDPSession(page)
  const touch=(type,...points)=>cdp.send('Input.dispatchTouchEvent',{type,
    touchPoints:points.map(([x,y],id)=>({x,y,id}))})
  const wall=right=>mobile?(right?10.091:9.943):(right?7.311:8.547)
  const pan=async right=>{
    if(mobile){
      const x=right?304:58,delta=right?-246:246
      const both=(type,u)=>touch(type,[u,274],[u,420])
      await both('touchStart',x)
      for(const f of [.22,.6,1])await both('touchMove',x+delta*f)
      await touch('touchEnd')
    }else{
      const key=right?'d':'a'
      await page.keyboard.down(key)
      await wait(([right,eye,target])=>{
        const a=window.__metrics().camera
        return (a[0]-eye[0])*(right?1:-1)>0&&Math.hypot(a[0]-eye[0],a[2]-eye[2])>target
      },[right,init.camera,.85*wall(right)])
      // Keep pushing against the wall. Release only after several updates.
      await page.evaluate(()=>new Promise(done=>{
        let i=0;const frame=()=>++i<5?requestAnimationFrame(frame):done(true)
        requestAnimationFrame(frame)
      }))
      await page.keyboard.up(key)
    }
    await stable()
  }
  for(const right of [true,false]){
    await pan(right)
    if(!right&&mobile)await pan(right)
    const label=right?'right':'left'
    const m=await say(label)
    const lateral=distance(init.camera,m.camera)
    // Portrait starts farther back to frame both lanterns.
    const stop=wall(right)
    assert(Math.abs(lateral-stop)<.07,label+' pan overshoot or stuck '+lateral)
    assert(Math.abs(lateral-distance(init.focus,m.focus))<.05,'pan changed orbit arm')
    await photo(label)
  }
  if(mobile){
    await touch('touchStart',[155,321],[235,321])
    await touch('touchMove',[126,321],[264,321])
    await touch('touchMove',[88,321],[302,321])
    await touch('touchEnd')
  }else{
    await page.mouse.move(468,363)
    await page.mouse.wheel(0,-355)
  }
  await stable()
  const zoom=await say('zoom')
  assert(distance(zoom.camera,zoom.focus)<distance(init.camera,init.focus)-1)
  await press('home')
  const home=await say('home')
  assert(home.camera[1]>60)
  if(mobile){
    await touch('touchStart',[120,352]);await touch('touchMove',[194,372]);await touch('touchEnd')
  }else{
    await page.mouse.move(460,340);await page.mouse.down()
    await page.mouse.move(578,362,{steps:4});await page.mouse.up()
  }
  await stable()
  const orbit=await say('rotate')
  assert(distance(home.camera,orbit.camera)>10)
  const close=await visit('fountainWall')
  assert(distance(close.camera,[15.876,1.71,371.379])<.002,'close preset shifted')
  await press('plus')
  const closer=await say('close zoom')
  assert(Math.abs(distance(closer.camera,closer.focus)-4)<.002,'plus must move closer')
  await press('plus')
  assert(distance((await say('nearest')).camera,closer.camera)<.002,'nearest should stay still')
  await press('minus')
  assert(distance((await say('pull back')).camera,closer.camera)>1)
  if(!mobile){
    const first=await visit('marketStudio')
    for(let i=0;i<5;i++)await press('plus')
    const last=await say('button zoom')
    assert(distance(last.camera,first.camera)>4&&distance(last.camera,last.focus)>=3.999)
    await press('minus')
    assert(distance((await say('back')).camera,last.camera)>1)
    await visit('qimingDoor')
    await press('north')
    const north=await say('north')
    assert(Math.abs(north.heading)<.01&&north.camera[1]>16,'facing north above the roof')
    await press('overview')
    assert((await say('campus')).camera[1]>800)
    await press('reset')
    assert(distance(home.camera,(await say('reset')).camera)<.05)
  }
  assert.deepEqual(errors,[])
  console.log('PASS',device,'pan to both shop walls, zoom and return')
}finally{await browser.close()}
