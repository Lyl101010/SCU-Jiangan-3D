/** Real interactions on a built snapshot, or on Pages via CAMPUS_URL. */
import assert from 'node:assert/strict'
import {open,entry,viewTimeout} from './browser.mjs'
import {walkInput} from './walkInput.mjs'
import {readFile} from 'node:fs/promises'

const [tag='scenic',device='desktop',survey='']=process.argv.slice(2)
const cards=JSON.parse(await readFile('data/scenic.json','utf8'))
const art=survey==='art'||survey==='artSteps'
const entrances=survey==='entrances'
const mobile=device!=='desktop'
const portrait={width:390,height:844},landscape={width:844,height:390}
const size=mobile?device==='landscape'?landscape:portrait:{width:1152,height:756}
const {page,browser,errors}=await open({...size,mobile})
page.setDefaultTimeout(viewTimeout(art||entrances||survey==='artSwitch'||survey==='venues'||survey==='plaza'||survey==='qiming'||survey==='hallLake'||survey==='avenue'||survey==='west'||survey==='research'||survey==='eight'||survey==='east'?280000:85000))
const press=id=>mobile?page.tap(id):page.click(id)
const read=()=>page.evaluate(()=>window.__metrics())
const snap=name=>page.screenshot({path:'artifacts/'+tag+'-'+name+'.png',animations:'disabled'})
const goto=async url=>{
  await page.goto(url,{waitUntil:'domcontentloaded'})
  await page.waitForSelector('body[data-ready=campus]')
  await page.waitForSelector('#loader',{state:'hidden'})
}
const settled=async (scene='',mode='aerial')=>{
  // Allow the renderer to consume any change of mode or field of view.
  await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true)))))
  await page.waitForFunction(([scene,mode])=>{
    const m=window.__metrics()
    return (m.scene||'')===scene&&m.mode===mode&&!m.flight&&!m.loading&&!m.drawing&&!m.fast&&m.scale===1&&
      m.presentedSeason===m.season&&m.presentedWeather===m.weather&&m.frames>0
  },[scene,mode])
  await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true)))))
  return read()
}
const near=(expected,actual,tol=.015)=>assert.ok(Math.abs(expected-actual)<tol,expected+' != '+actual)
const opticalCentre=(m,x=0,y=0)=>{
  near(x,m.shift[0],.00001)
  near(y,m.shift[1],.00001)
}
const controls=async()=>{
  const problems=await page.evaluate(()=>{
    const results=[]
    const ids=['scenic','aerial','walk','tour','sceneTitle','sceneClose','sceneLink','sceneBack','sceneNext','mini','smallMap','reset','weather']
    for(const id of ids){
      const b=document.getElementById(id)
      const r=b.getBoundingClientRect()
      if(!r.width)continue
      const top=document.elementFromPoint(r.x+r.width*.5,r.y+r.height*.5)
      if(r.x<0||r.right>innerWidth+.5||r.y<0||r.bottom>innerHeight+.5||!b.contains(top))
        results.push([id,r.toJSON(),top?.outerHTML.slice(0,64)])
    }
    return results
  })
  assert.deepEqual(problems,[])
}
const imgs=new Set()
page.on('request',req=>{const url=new URL(req.url());if(url.pathname.includes('/scenery/'))imgs.add(url.pathname.split('/').at(-1))})
async function copyLink(walk=false){
  if(!mobile)await page.context().grantPermissions(['clipboard-write','clipboard-read'])
  else await page.context().grantPermissions([])
  const field=walk?'#walkUrl':'#sceneUrl'
  if(walk)await press('#settings')
  await press(walk?'#walkLink':'#sceneLink')
  await page.waitForFunction(([field,message])=>!document.querySelector(field).hidden||
    document.querySelector('#toast').textContent===message,[field,walk?'步行起点链接已复制':'风景链接已复制'])
  const value=await page.evaluate(field=>{
    const input=document.querySelector(field)
    if(input.hidden)return navigator.clipboard.readText()
    return input.value.slice(input.selectionStart,input.selectionEnd)
  },field)
  if(walk)await press('#settings')
  return value
}

// Switch between the two staged art views with actual pointer input.
// Keep a record of the scene at pointerdown. A slow test driver can
// otherwise report an interrupted draw after the first view has settled.
async function artSwitch(){
  const [from,to,step,back]=mobile?
    ['artGallery','artPassage','sceneNext','sceneBack']:
    ['artPassage','artGallery','sceneBack','sceneNext']
  await page.addInitScript(id=>{
    document.addEventListener('pointerdown',e=>{
      if(!e.target.closest('#'+id)||window.artInput)return
      const {scene,camera,drawing,frames,weather}=window.__metrics()
      window.artInput={scene,camera,drawing,frames,weather,type:e.pointerType,trusted:e.isTrusted}
    },true)
  },step)
  const check=async id=>{
    const m=await settled(id)
    const card=cards.find(c=>c.id===id)
    assert.equal(await page.textContent('#sceneTitle'),card.title)
    assert.equal(m.weather,card.weather)
    assert.equal(m.season,card.season)
    await controls()
    await snap(id)
    return m
  }
  await goto(entry+'?scene='+from+'&quality=medium')
  await press('#'+step)
  const before=await page.evaluate(()=>window.artInput)
  assert.equal(before?.scene,from)
  assert.ok(before.trusted&&before.frames>0)
  assert.equal(before.type,mobile?'touch':'mouse')
  if(process.argv.includes('--during'))assert.ok(before.drawing,'the first view was already complete')
  const next=await check(to)
  assert.notEqual(next.weather,before.weather)
  assert.ok(next.frames>before.frames)
  assert.ok(Math.hypot(...next.camera.map((x,i)=>x-before.camera[i]))>1)
  await press('#'+back)
  const restored=await check(from)
  restored.camera.forEach((x,i)=>near(x,before.camera[i]))
  assert.equal(restored.weather,before.weather)
  assert.equal(imgs.size,0,'switching should not load the card grid')
  console.log('PASS',device,before.type,'drawing',before.drawing,from,to,'and back',restored.camera)
}

// The two screen shapes start at opposite ends of the same pair. Test
// both direct links, the gallery, walking and re-opening the original URL.
async function venues(){
  const plaza=survey==='plaza'
  const pair=survey==='art'?['artGallery','artPassage']:
    survey==='artSteps'?['artSlope','artStairPhoto']:
    entrances?['gymPhoto','mingyuanPhoto']:
    plaza?['plazaRing','library']:['gymPhoto','swimming']
  if(mobile)pair.reverse()
  const [first,second]=pair
  const check=async id=>{
    const view=await settled(id)
    const card=cards.find(c=>c.id===id)
    assert.equal(await page.textContent('#sceneTitle'),card.title)
    assert.equal(view.weather,card.weather)
    assert.equal(view.season,card.season)
    await controls()
    await snap(id)
    if(id==='artStairPhoto'){
      const visible=async m=>{
        const {height,top}=await page.evaluate(()=>({height:innerHeight,top:document.querySelector('#sceneStrip').getBoundingClientRect().top}))
        const bottom=height*(.5+.15/Math.tan(m.fov*Math.PI/360)+m.shift[1])
        assert(top>bottom+8,'First riser behind the controls '+[top,bottom])
      }
      await visible(view)
      if(mobile){
        await page.setViewportSize(landscape)
        const wide=await settled(id)
        await visible(wide)
        await snap('stairs-wide')
        await page.setViewportSize(portrait)
        const restored=await settled(id)
        await visible(restored)
        near(restored.fov,view.fov)
        opticalCentre(restored,...view.shift)
      }
    }
    return view
  }
  await goto(entry+'?scene='+first)
  const start=await check(first)
  assert.equal(imgs.size,0,'direct link should not fetch gallery')
  assert.equal(await copyLink(),entry+'?scene='+first)
  await press('#sceneTitle')
  for(const id of pair){
    const image=page.locator('[data-scene-id='+id+'] img')
    await image.scrollIntoViewIfNeeded()
    const size=await image.evaluate(async node=>{
      await node.decode()
      return [node.naturalWidth,node.naturalHeight]
    })
    assert.deepEqual(size,[384,240])
    assert.ok(imgs.has(id+'.webp'))
  }
  await snap(art?'art-cards':plaza?'plaza-cards':'venue-cards')
  await press('[data-scene-id='+second+']')
  const view=await check(second)
  await press('#walk')
  const foot=await settled('','walk')
  let walkUrl
  if(plaza){
    const expected=second==='library'?[-81.73,1.71,153.01]:[-105,1.71,160.3564]
    expected.forEach((x,i)=>near(x,foot.camera[i]))
    walkUrl=await copyLink(true)
    assert.equal(walkUrl,entry+'?scene='+second+'&mode=walk')
  }else if(art){
    const [x,y,z,u,w]={
      artGallery:[-582,1.758,185.3,-555,182.63],
      artPassage:[-547.68,1.758,185.98,-539,184.77],
      artSlope:[-519.91,1.72,249.15,-520.24,228.16],
      artStairPhoto:[-571.49,1.75,136.12,-571.49,124.87]
    }[second]
    near(x,foot.camera[0]);near(y,foot.camera[1]);near(z,foot.camera[2])
    near(foot.heading,Math.atan2(u-x,z-w),.003)
    walkUrl=await copyLink(true)
    assert.equal(walkUrl,entry+'?scene='+second+'&mode=walk')
  }else for(const k of [0,2])near(foot.camera[k],view.camera[k])
  if(entrances||survey==='venues'){
    assert.equal(foot.weather,view.weather)
    walkUrl=await copyLink(true)
    assert.equal(walkUrl,entry+'?scene='+second+'&mode=walk')
  }
  if(!art)near(foot.heading,view.heading,plaza?.003:.015)
  const {drive}=walkInput(page,mobile,tag)
  // The night landing has over four metres of level paving. Releasing
  // the key on distance alone does not establish that the steps work.
  const rise=second==='artStairPhoto'?.9:second==='artSlope'?.6:0
  await drive(true,()=>page.waitForFunction(([x,y,z,rise])=>{
    const [u,h,v]=window.__metrics().camera
    return Math.hypot(u-x,v-z)>1.25&&(!rise||h>=y+rise)
  },[...foot.camera,rise]))
  const moved=await settled('','walk')
  if(rise)assert.ok(moved.camera[1]>=foot.camera[1]+rise,second+' did not climb')
  await snap(art?'art-walk':plaza?'plaza-walk':'venue-walk')
  if(art){
    const dx=moved.camera[0]-foot.camera[0],dz=moved.camera[2]-foot.camera[2]
    assert.ok(dx*Math.sin(foot.heading)-dz*Math.cos(foot.heading)>1.2,'Walk toward scene')
    assert.ok(Math.abs(dx*Math.cos(foot.heading)+dz*Math.sin(foot.heading))<.26,'Clear landing')
  }
  await press('#aerial')
  const back=await settled(second)
  for(const k of [0,1,2])near(back.camera[k],view.camera[k])
  if(plaza||art){
    await press('#sceneClose')
    await press('#magnify')
    await page.fill('#query',art?cards.find(c=>c.id===second).aliases[0]:second==='library'?'图书馆正门':'环岛')
    assert.equal(await page.textContent('#match-0 strong'),cards.find(c=>c.id===second).title)
    if(mobile)await press('#match-0')
    else await page.keyboard.press('Enter')
    await settled(second)
    assert(await page.isHidden('#info'))
    assert(await page.isHidden('#searchPanel'))
    assert.equal(await copyLink(),entry+'?scene='+second)
  }
  await page.reload({waitUntil:'domcontentloaded'})
  await page.waitForSelector('body[data-ready=campus]')
  await page.waitForSelector('#loader',{state:'hidden'})
  const again=await settled(first)
  for(const k of [0,1,2])near(again.camera[k],start.camera[k])
  if(walkUrl){
    await goto(walkUrl)
    const restored=await settled('','walk')
    for(const k of [0,1,2])near(restored.camera[k],foot.camera[k])
    near(restored.heading,foot.heading,.003)
    assert.equal(restored.weather,view.weather)
    assert.equal(restored.season,view.season)
    await snap(entrances?'entrance-start':survey==='venues'?'venue-start':plaza?'plaza-start':'art-start')
  }
  console.log('PASS',survey,device,first,'reload',second,'walk',foot.camera,moved.camera)
}

async function summer(){
  const link=entry+'?scene=lakeSummer'
  const checkBank=m=>{
    near(m.camera[0],-373);near(m.camera[1],1.669);near(m.camera[2],49)
    near(m.heading,Math.atan2(229,-10))
    near(m.roll,0)
    assert.equal(m.weather,'afternoon')
    assert.equal(m.season,'summer')
  }
  await goto(link)
  const first=await settled('lakeSummer')
  assert.equal(first.weather,'afternoon')
  assert.equal(first.season,'summer')
  assert.equal(imgs.size,0,'Deep link requested the menu')
  assert.equal(await page.textContent('#sceneTitle'),'明远湖夏日')
  assert.equal(await page.getAttribute('#walk','title'),'从明远湖西岸起步')
  const wide=size.width/size.height>=1.1
  near(first.roll,wide?.45996:0)
  await controls()
  await snap('summer')
  assert.equal(await copyLink(),link)
  await press('#walk')
  checkBank(await settled('','walk'))
  await snap('bank')
  const {drive}=walkInput(page,mobile,tag)
  await drive(true,()=>page.waitForFunction(()=>window.__metrics().camera[0]>-371))
  const moved=await settled('','walk')
  assert.ok(moved.camera[0]>-371&&Math.abs(moved.camera[2]-49)<.42)
  if(mobile)await page.setViewportSize(wide?portrait:landscape)
  await press('#aerial')
  const restored=await settled('lakeSummer')
  near(restored.roll,mobile?(wide?0:.45996):first.roll)
  for(const k of [0,1,2])near(first.camera[k],restored.camera[k])
  if(mobile){
    assert.ok(Math.abs(restored.fov-first.fov)>5)
    await snap('rotated')
    await page.setViewportSize(size)
    await page.waitForFunction(f=>Math.abs(window.__metrics().fov-f)<.05,first.fov)
    await settled('lakeSummer')
  }
  console.log('PASS',device,'shoreline walk, moved to',moved.camera,'and returned')
  await press('#sceneBack')
  const autumn=await settled('libraryNorth')
  assert.equal(autumn.season,'autumn')
  await press('#sceneNext')
  near(first.fov,(await settled('lakeSummer')).fov)
  await press('#sceneTitle')
  const preview=page.locator('button[aria-current=true][data-scene-id=lakeSummer]')
  assert.equal(await preview.getAttribute('aria-label'),'明远湖夏日，午后')
  await preview.locator('img').evaluate(img=>img.decode())
  await snap('summer-menu')
  await press('[data-scene-id=lakeSummer]')
  await settled('lakeSummer')
  await press('#weather')
  await press('[data-sky=sunny]')
  const day=await settled('lakeSummer')
  assert.equal(day.weather,'sunny')
  assert.equal(await page.textContent('#sceneTitle'),'明远湖畔')
  assert.equal(await copyLink(),link+'&weather=sunny')
  await goto(link+'&mode=walk')
  checkBank(await settled('','walk'))
  console.log('PASS',device,'share, previous and next, menu, sunshine and walking link')
}

async function hallLake(){
  const id='hallLake',link=entry+'?scene='+id
  const companion=link+'&mode=walk'
  const wide=size.width/size.height>=1.1
  const checkFoot=m=>{
    near(m.camera[0],-357.5125)
    near(m.camera[1],1.82)
    near(m.camera[2],253.5609)
    assert.equal(m.weather,'overcast')
  }
  await goto(link)
  const photo=await settled(id)
  assert.equal(photo.weather,'overcast')
  assert.equal(photo.season,'summer')
  near(photo.camera[1],1.64)
  if(wide)near(photo.fov,30.8)
  else assert(photo.fov>50&&photo.fov<52)
  assert.equal(await page.textContent('#sceneTitle'),'报告厅倒影')
  assert.equal(await page.getAttribute('#walk','title'),'从长桥起步，面向水上报告厅')
  assert.equal(imgs.size,0)
  await snap('hallLake')
  await controls()
  console.log('Hall lake',device,photo.camera,photo.fov,photo.draws,photo.triangles)
  assert.equal(await copyLink(),link)
  await press('#walk')
  const foot=await settled('','walk')
  checkFoot(foot)
  await snap('hallDeck')
  assert.equal(await copyLink(true),companion)
  const {drive}=walkInput(page,mobile,tag)
  await drive(true,()=>page.waitForFunction(x=>window.__metrics().camera[0]-x>3.6,foot.camera[0]))
  const last=await settled('','walk')
  const dx=last.camera[0]-foot.camera[0],dz=last.camera[2]-foot.camera[2]
  assert.ok(dx>3.5&&Math.abs(dz-.0496*dx)<.24,'Bridge bearing '+[dx,dz])
  near(last.camera[1],foot.camera[1])
  await press('#aerial')
  const restored=await settled(id)
  near(photo.fov,restored.fov)
  for(let i=0;i<3;i++){
    near(photo.camera[i],restored.camera[i])
    near(photo.focus[i],restored.focus[i])
  }
  await controls()
  console.log('PASS hall lake walk and return',device,foot.camera,Math.hypot(dx,dz).toFixed(2),'m')
  await press('#sceneTitle')
  const item=page.locator('button[aria-current=true][data-scene-id=hallLake]')
  await item.scrollIntoViewIfNeeded()
  assert.match(await item.getAttribute('aria-label'),/报告厅倒影.*阴天/)
  await item.locator('img').evaluate(img=>img.decode())
  await snap('hallMenu')
  await press('[data-scene-id=hallLake]')
  await settled(id)
  if(!mobile){
    await goto(companion)
    checkFoot(await settled('','walk'))
    console.log('PASS hall lake shared walk')
  }
}

async function qiming(){
  const id='qiming',url=entry+'?scene='+id
  await goto(url)
  const start=await settled(id)
  const wide=size.width/size.height>=1.1
  const {drive}=walkInput(page,mobile,tag)
  const tallFov=360/Math.PI*Math.atan(Math.tan(Math.PI/6)*.46*size.height/size.width)
  near(wide?45.58945:tallFov,start.fov)
  opticalCentre(start,wide?-.08968789:0)
  assert.equal(start.season,'summer')
  assert.equal(start.weather,'sunny')
  assert.equal(await page.textContent('#sceneTitle'),'启明楼')
  assert.equal(imgs.size,0)
  await controls()
  await snap('photo')
  await press('#walk')
  const foot=await settled('','walk')
  near(foot.fov,69)
  opticalCentre(foot)
  near(start.heading,foot.heading)
  for(const k of [0,2])near(start.camera[k],foot.camera[k])
  await drive(true,()=>page.waitForFunction(([x,,z])=>{
    const [u,,v]=window.__metrics().camera
    return Math.hypot(u-x,v-z)>3
  },foot.camera))
  const end=await settled('','walk')
  const dx=end.camera[0]-foot.camera[0],dz=end.camera[2]-foot.camera[2]
  assert.ok(dx<-.75&&dz>2.5,'Wrong way across the plaza')
  await snap('walk')
  await press('#aerial')
  const back=await settled(id)
  opticalCentre(back,...start.shift)
  near(back.heading,start.heading)
  near(back.fov,start.fov)
  for(const k of [0,1,2])near(start.camera[k],back.camera[k])
  await controls()
  assert.equal(await copyLink(),url)
  console.log('PASS Qiming',device,'original camera',start.camera,'shift',start.shift,
    'walk and return',foot.camera,Math.hypot(dx,dz).toFixed(2),'metres')
}

async function avenue(){
  const id='wingAutumn',link=entry+'?scene='+id
  const {drive}=walkInput(page,mobile,tag)
  await goto(link)
  const start=await settled(id)
  assert.equal(start.season,'autumn')
  assert.equal(start.weather,'sunny')
  assert.equal(imgs.size,0,'A deep link should not load the gallery')
  assert.equal(await page.textContent('#sceneTitle'),'一教银杏')
  opticalCentre(start)
  near(start.camera[0],-46.953594)
  near(start.camera[2],211.602003)
  if(size.width/size.height>=1.1)near(start.fov,11.724543)
  else assert.ok(start.fov>19&&start.fov<28)
  await controls()
  await snap('silver')
  assert.equal(await copyLink(),link)
  await press('#sceneTitle')
  const card=page.locator('[data-scene-id=wingAutumn]')
  await card.scrollIntoViewIfNeeded()
  const width=await card.locator('img').evaluate(async img=>{await img.decode();return img.naturalWidth})
  assert.equal(width,384)
  assert.equal(await card.getAttribute('aria-current'),'true')
  assert.ok(imgs.has('wingAutumn.webp'))
  await snap('card')
  await press('[data-scene-id=qiming]')
  assert.equal((await settled('qiming')).season,'summer')
  await press('#sceneNext')
  const back=await settled(id)
  near(start.fov,back.fov)
  near(start.heading,back.heading)
  assert.equal(back.season,'autumn')
  await press('#walk')
  const foot=await settled('','walk')
  for(const k of [0,2])near(foot.camera[k],start.camera[k])
  near(start.heading,foot.heading)
  near(foot.fov,69)
  opticalCentre(foot)
  assert.equal(foot.season,'autumn')
  await drive(true,()=>page.waitForFunction(([x,,z])=>{
    const [u,,v]=window.__metrics().camera
    return Math.hypot(u-x,v-z)>2.5
  },foot.camera))
  const end=await settled('','walk')
  const dx=end.camera[0]-foot.camera[0],dz=end.camera[2]-foot.camera[2]
  assert.ok(dx< -1.94&&dz>1.2,'walking in the wrong direction')
  await snap('steps')
  console.log('PASS',device,'Qiming avenue',start.fov,'walk',end.camera,'moved',Math.hypot(dx,dz))
}

// Night preset and named daytime destination have different starts.
// Cross the same opening with the real joystick or keyboard in both.
async function research(){
  const id='researchCourt',link=entry+'?scene='+id,walking=link+'&mode=walk'
  const {drive}=walkInput(page,mobile,tag)
  const checkFrame=async()=>{
    const m=await settled(id)
    for(const [i,v] of [-804,28.1,-320.12].entries())near(m.camera[i],v)
    assert.equal(m.weather,'sunny')
    assert.equal(await page.textContent('#sceneTitle'),'远望网安学院')
    assert.equal(await page.getAttribute('#walk','title'),'从网安学院门前起步')
    await controls()
    return m
  }
  await goto(link)
  const first=await checkFrame()
  assert.equal(imgs.size,0,'direct link fetched a card')
  await snap('view')
  assert.equal(await copyLink(),link)
  await press('#sceneTitle')
  const card=page.locator('[data-scene-id=researchCourt]')
  await card.scrollIntoViewIfNeeded()
  assert.equal(await card.getAttribute('aria-current'),'true')
  assert.deepEqual(await card.locator('img').evaluate(async el=>{
    await el.decode()
    return [el.naturalWidth,el.naturalHeight]
  }),[384,240])
  assert(imgs.has(id+'.webp'))
  await snap('menu')
  await press('[data-scene-id=researchCourt]')
  await checkFrame()
  const checkStart=async (weather)=>{
    const m=await settled('','walk')
    near(m.camera[0],-840.73)
    near(m.camera[2],-382.35)
    near(m.heading,Math.atan2(-844.71027+840.73,-382.35+395.68011))
    near(m.fov,69)
    opticalCentre(m)
    assert.equal(m.weather,weather)
    return m
  }
  await press('#walk')
  const foot=await checkStart('sunny')
  await snap('start')
  assert.equal(await copyLink(true),walking)
  const edge={x:-866.48,z:-391.7,dx:45.61,dz:-8.68,len:Math.hypot(45.61,8.68)}
  await drive(true,()=>page.waitForFunction(({x,z,dx,dz,len})=>{
    const [a,,b]=window.__metrics().camera
    return ((b-z)*dx-(a-x)*dz)/len<.617
  },edge))
  const onStep=await settled('','walk')
  const travel=Math.hypot(onStep.camera[0]-foot.camera[0],onStep.camera[2]-foot.camera[2])
  // With diagonal input the browser can present several frames between
  // contact and key-up. Check the barrier normal and leaf actually hit.
  const x=onStep.camera[0]-edge.x,z=onStep.camera[2]-edge.z
  const across=(x*edge.dx+z*edge.dz)/edge.len-23.55
  const outward=(z*edge.dx-x*edge.dz)/edge.len
  near(outward,.615,.003)
  assert.ok(across< -1.35&&across> -2.813,'left door '+across)
  near(onStep.camera[1],2.2,.026)
  await snap('step')
  if(mobile)await page.setViewportSize(size===portrait?landscape:portrait)
  await press('#aerial')
  const back=await checkFrame()
  if(mobile)assert.ok(Math.abs(first.fov-back.fov)>1)
  await snap('return')
  await goto(walking+'&weather=night')
  await checkStart('night')
  await snap('night')
  assert.equal(await copyLink(true),walking+'&weather=night')
  console.log('PASS research',device,'fov',first.fov,back.fov,'walk m',travel,'along and out',across,outward,'step',onStep.camera)
}

async function westEight(){
  const id='westEightGate',place='w599579631'
  const {drive}=walkInput(page,mobile,tag)
  const along=([x,,z])=>[(x+758.43)*.241922+(z-531.33)*.970296,
    -(x+758.43)*.970296+(z-531.33)*.241922]
  const enter=async (foot,name)=>{
    const [u0,v0]=along(foot.camera)
    assert(Math.abs(u0)<.45&&v0>4)
    near(foot.fov,69)
    await snap(name+'-start')
    await drive(true,()=>page.waitForFunction(()=>{
      const [x,,z]=window.__metrics().camera
      return -(x+758.43)*.970296+(z-531.33)*.241922< -2.85
    }))
    const end=await settled('','walk')
    const [u,v]=along(end.camera)
    assert(Math.abs(u)<.65&&v< -2.81&&v> -8,'through the open gate')
    assert.equal(end.weather,foot.weather)
    await snap(name+'-court')
    console.log('Gate',device,name,foot.camera,end.camera,'crossed',(v0-v).toFixed(2),'m')
  }
  await goto(entry+'?scene='+id)
  const first=await settled(id)
  assert.equal(first.weather,'night')
  assert.equal(await page.textContent('#sceneTitle'),'西园八舍')
  const [x,z]=size===portrait?[-774.6,535.34]:[-763.74,532.77]
  near(first.camera[0],x)
  near(first.camera[2],z)
  await snap('gate')
  await press('#walk')
  const foot=await settled('','walk')
  near(foot.camera[0],x)
  near(foot.camera[2],z)
  assert.equal(foot.weather,'night')
  await enter(foot,'night')
  await goto(entry+'?place='+place+'&mode=walk&weather=overcast')
  const door=await settled('','walk')
  near(door.camera[0],-772.22)
  near(door.camera[2],534.76)
  assert.equal(door.weather,'overcast')
  await enter(door,'day')
  console.log('PASS West 8',device,'scene, destination and two walks')
}

async function west(){
  const id='westLane',link=entry+'?scene='+id
  const hint='从六舍与七舍之间起步'
  const {drive}=walkInput(page,mobile,tag)
  const checkView=async()=>{
    const m=await settled(id)
    const wide=page.viewportSize().width/page.viewportSize().height>=1.1
    assert.equal(m.weather,'overcast')
    assert.equal(m.season,'summer')
    assert.equal(await page.textContent('#sceneTitle'),'西园北望')
    assert.equal(await page.getAttribute('#walk','title'),hint)
    for(const [i,v] of [-818.143935,9.248626,628.45136].entries())near(m.camera[i],v)
    near(m.roll,.057924)
    if(wide)near(m.fov,37.396094)
    else assert(m.fov>51&&m.fov<66)
    opticalCentre(m,wide?0:-.08)
    await controls()
    return m
  }
  await goto(link)
  const first=await checkView()
  assert.equal(imgs.size,0,'deep link requested the gallery')
  await snap('north')
  assert.equal(await copyLink(),link)
  await press('#sceneTitle')
  const card=page.locator('[data-scene-id=westLane]')
  await card.scrollIntoViewIfNeeded()
  const dimensions=await card.locator('img').evaluate(async img=>{
    await img.decode()
    return [img.naturalWidth,img.naturalHeight]
  })
  assert.deepEqual(dimensions,[384,240])
  assert.equal(await card.getAttribute('aria-current'),'true')
  assert.ok(imgs.has(id+'.webp'))
  await snap('card')
  await press('[data-scene-id=westLane]')
  await checkView()
  const checkFoot=async()=>{
    const m=await settled('','walk')
    for(const [i,v] of [-834.1336,1.715,610.6611].entries())near(m.camera[i],v)
    near(m.heading,Math.atan2(-839.3137+834.1336,610.6611-587.0002))
    near(m.roll,0)
    near(m.fov,69)
    opticalCentre(m)
    assert.equal(m.weather,'overcast')
    return m
  }
  await press('#walk')
  const foot=await checkFoot()
  await snap('ground')
  await drive(true,()=>page.waitForFunction(([x,,z])=>{
    const [u,,v]=window.__metrics().camera
    return Math.hypot(u-x,v-z)>2.5
  },foot.camera))
  const end=await settled('','walk')
  const dx=end.camera[0]-foot.camera[0],dz=end.camera[2]-foot.camera[2]
  assert.ok(dz< -2.2&&dx< -.41&&Math.abs(dx/dz-.2189)<.04)
  await snap('steps')
  if(mobile)await page.setViewportSize(size===portrait?landscape:portrait)
  await press('#aerial')
  const last=await checkView()
  await snap('back')
  await goto(link+'&mode=walk')
  await checkFoot()
  console.log('PASS',device,'West lane',first.fov,'moved',Math.hypot(dx,dz),'return',last.fov)
}

async function east(){
  const id='eastLane',link=entry+'?scene='+id,walking=link+'&mode=walk'
  const {drive}=walkInput(page,mobile,tag)
  const view=async()=>{
    const m=await settled(id)
    const {width,height}=page.viewportSize(),wide=width/height>=1.1
    for(const [i,v] of [258.366,6.883,-499.526].entries())near(m.camera[i],v)
    const target=wide?[213.216,9.242,-521.009]:[215.6804,14,-544.7318]
    for(const [i,v] of target.entries())near(m.focus[i],v)
    if(wide)near(m.fov,57.367)
    else assert(m.fov>=62&&m.fov<=77)
    assert.equal(m.weather,'overcast')
    assert.equal(m.season,'summer')
    assert.equal(await page.textContent('#sceneTitle'),'东园街景')
    assert.equal(await page.getAttribute('#walk','title'),'从四舍与五舍之间的路口起步')
    assert(await page.locator('#walkLink').isHidden())
    opticalCentre(m)
    await controls()
    return m
  }
  const landing=async()=>{
    const m=await settled('','walk')
    for(const [i,v] of [244.8213,1.685,-510.8327].entries())near(m.camera[i],v)
    near(m.heading,-.710062,.0001)
    near(m.fov,69)
    near(m.roll,0)
    opticalCentre(m)
    assert.equal(m.weather,'overcast')
    assert.equal(m.season,'summer')
    assert(await page.isHidden('#sceneStrip'))
    assert(await page.isHidden('#info'))
    await controls()
    return m
  }
  await goto(link)
  const first=await view()
  assert.equal(imgs.size,0,'Direct East link requested a preview')
  await snap('courtyard')
  assert.equal(await copyLink(),link)
  await press('#sceneTitle')
  const card=page.locator('[data-scene-id=eastLane]')
  await card.scrollIntoViewIfNeeded()
  assert.equal(await card.getAttribute('aria-current'),'true')
  assert.equal(await card.getAttribute('aria-label'),'东园街景，阴天')
  assert.deepEqual(await card.locator('img').evaluate(async img=>{
    await img.decode();return [img.naturalWidth,img.naturalHeight]
  }),[384,240])
  assert(imgs.has('eastLane.webp'))
  await snap('card')
  await press('[data-scene-id=eastLane]')
  await view()
  await press('#walk')
  const foot=await landing()
  await snap('landing')
  const url=await copyLink(true)
  assert.equal(url,walking)
  await drive(true,()=>page.waitForFunction(([x,,z])=>{
    const [u,,v]=window.__metrics().camera
    return Math.hypot(u-x,v-z)>2.5
  },foot.camera))
  const end=await settled('','walk')
  const dx=end.camera[0]-foot.camera[0],dz=end.camera[2]-foot.camera[2]
  assert(dx< -1.5&&dz< -1.8&&Math.abs(dx/dz-.85964)<.02,'East courtyard direction')
  await snap('steps')
  if(mobile)await page.setViewportSize(size===portrait?landscape:portrait)
  await press('#aerial')
  const restored=await view()
  await snap('back')
  console.log('PASS',device,'East walk',first.fov,'moved',Math.hypot(dx,dz),'return',restored.fov)
  await press('#sceneNext')
  await settled('westLane')
  await press('#sceneBack')
  await view()
  await press('#sceneClose')
  await press('#magnify')
  await page.fill('#query','东园街景')
  assert.equal(await page.textContent('#match-0 strong'),'东园街景')
  if(mobile)await press('#match-0')
  else await page.keyboard.press('Enter')
  await view()
  assert(await page.isHidden('#info'))
  assert(await page.isHidden('#searchPanel'))
  console.log('PASS',device,'West / East navigation and search')
  await goto(url)
  await landing()
  assert.equal(await page.locator('#sceneGrid img').count(),0)
  await page.reload({waitUntil:'domcontentloaded'})
  await page.waitForSelector('body[data-ready=campus]')
  await page.waitForSelector('#loader',{state:'hidden'})
  await landing()
  await page.goBack({waitUntil:'domcontentloaded'})
  assert.equal(page.url(),link)
  await page.waitForSelector('body[data-ready=campus]')
  await page.waitForSelector('#loader',{state:'hidden'})
  await view()
  console.log('PASS',device,'East walking link, reload and browser back')
}

async function gallery(){
  await goto(entry+'?quality=medium')
  await settled()
  await controls()
  assert.equal(imgs.size,0,'Preview requests on startup')
  await press('#scenic')
  await page.waitForSelector('#gallery[open]')
  assert.equal(await page.locator('#sceneGrid button').count(),cards.length)
  await page.waitForFunction(()=>Array.from(document.querySelectorAll('#sceneGrid img')).slice(0,4).every(i=>i.naturalWidth))
  await snap('menu')
  // Visit intermediate rows too. Browsers may defer an image in a long
  // scrolling dialog even when its first and last rows have both loaded.
  const cardsInGrid=page.locator('#sceneGrid button')
  for(let i=0;i<cards.length;i+=4){
    await cardsInGrid.nth(i).scrollIntoViewIfNeeded()
    await cardsInGrid.nth(i).locator('img').evaluate(img=>img.decode())
  }
  await cardsInGrid.last().scrollIntoViewIfNeeded()
  await page.waitForFunction(()=>[...document.querySelectorAll('#sceneGrid img')].every(i=>i.naturalWidth===384&&i.naturalHeight===240))
  assert.equal(imgs.size,cards.length)
  await snap('last')
  const fits=await page.evaluate(()=>['gallery','sceneGrid'].every(id=>{
    const el=document.getElementById(id)
    return el.scrollWidth<=el.clientWidth+1
  }))
  assert.ok(fits)
  assert.deepEqual(await page.evaluate(()=>{
    const boxes=[...document.querySelectorAll('#sceneGrid button')].map(b=>b.getBoundingClientRect())
    return boxes.flatMap((a,i)=>boxes.slice(i+1).filter(b=>
      a.left<b.right+5&&b.left<a.right+5&&a.top<b.bottom+5&&b.top<a.bottom+5).map(()=>i))
  }),[],'Preview cards must have a visible gap')
  console.log('PASS',device,'no early images,',imgs.size,'decoded cards')
  await press('[data-scene-id=libraryStepView]')
  const view=await settled('libraryStepView')
  await snap('steps')
  await controls()
  await press('#walk')
  const walk=await settled('','walk')
  for(const k of [0,1,2])near(view.camera[k],walk.camera[k])
  near(view.heading,walk.heading)
  await snap('walk')
  await press('#aerial')
  const back=await settled('libraryStepView')
  near(view.fov,back.fov)
  await press('#sceneNext')
  const bridge=await settled('bridgePhoto')
  assert.equal(bridge.weather,'night')
  const wideBridge=size.width/size.height>=1.1
  near(bridge.roll,wideBridge?1.306:0)
  opticalCentre(bridge,wideBridge?.0214263:0,wideBridge?.095596:0)
  assert.equal(await page.getAttribute('#walk','title'),'从长桥桥面起步')
  await snap('night')
  await press('#walk')
  const deck=await settled('','walk')
  near(deck.camera[0],-123.52);near(deck.camera[2],193.52)
  await press('#aerial')
  opticalCentre(deck)
  opticalCentre(await settled('bridgePhoto'),...bridge.shift)
  console.log('PASS',device,'on foot at',walk.camera,'and on bridge',deck.camera)
  await press('#sceneTitle')
  assert.equal(await page.getAttribute('button[aria-current=true]','data-scene-id'),'bridgePhoto')
  await press('[data-scene-id=libraryNorth]')
  const lake=await settled('libraryNorth')
  assert.equal(lake.season,'autumn')
  assert.equal(lake.weather,'sunny')
  await snap('autumn')
  await press('#weather')
  await press('[data-season=summer]')
  await press('#weather')
  await press('[data-sky=dusk]')
  await settled('libraryNorth')
  const url=await copyLink()
  assert.equal(url,entry+'?scene=libraryNorth&season=summer&weather=dusk')
  await goto(url)
  const shared=await settled('libraryNorth')
  assert.equal(shared.weather,'dusk');assert.equal(shared.season,'summer')
  assert.equal(await page.textContent('#sceneTitle'),'明远湖畔')
  near(shared.fov,lake.fov)
  assert.equal(await page.locator('#sceneGrid img').count(),0)
  console.log('PASS',device,'shared',url)
  if(mobile){
    await page.setViewportSize(device==='landscape'?portrait:landscape)
    await page.waitForFunction(f=>Math.abs(window.__metrics().fov-f)>1,lake.fov)
    await settled('libraryNorth')
    await controls()
    await snap('rotated')
    await page.setViewportSize(size)
    await page.waitForFunction(f=>Math.abs(window.__metrics().fov-f)<.05,lake.fov)
    await settled('libraryNorth')
  }
  if(survey==='banks'||survey==='new'){
    const set=survey==='banks'?['riverEntry','whiteWalk','shuimingFront','qizhiPath']:
      ['libraryMirror',...cards.slice(20).map(c=>c.id)]
    for(const id of set){
      const card=cards.find(c=>c.id===id)
      assert.ok(card)
      await press('#sceneTitle')
      await press('[data-scene-id='+id+']')
      const view=await settled(id)
      assert.equal(view.weather,card.weather)
      assert.equal(await page.textContent('#sceneTitle'),card.title)
      const hint=card.landing==='southGateWalk'?'从南门内侧起步':
        card.landing==='libraryStep'?'从长桥起步，面向图书馆':
        card.landing==='bridgeWalk'?'从长桥桥面起步':'从取景处起步'
      assert.equal(await page.getAttribute('#walk','title'),hint)
      assert.equal(view.season,card.season)
      await controls()
      await snap(id)
      await press('#walk')
      const walk=await settled('','walk')
      if(card.landing==='southGateWalk'){
        near(walk.camera[0],32.33);near(walk.camera[2],437.69)
        near(walk.heading,Math.atan2(5.09,-20.37))
      }else if(card.landing==='libraryStep'){
        near(walk.camera[0],-208.744);near(walk.camera[2],200.113)
        near(walk.heading,Math.atan2(35.796,93.374))
      }else if(card.landing==='bridgeWalk'){
        near(walk.camera[0],-123.52);near(walk.camera[2],193.52)
        near(walk.heading,Math.atan2(-7.73,-2.88))
      }else{
        for(const k of [0,2])near(view.camera[k],walk.camera[k])
        near(view.heading,walk.heading)
      }
      assert.equal(walk.weather,view.weather)
      await press('#aerial')
      await settled(id)
      console.log('PASS from scenic',id,walk.camera)
    }
    await press('#sceneTitle')
    await press('[data-scene-id=libraryNorth]')
    await settled('libraryNorth')
  }
  if(survey==='all'){
    for(const [i,card] of cards.entries()){
      if(i)await press('#sceneNext')
      else {await press('#scenic');await press('[data-scene-id='+card.id+']')}
      const m=await settled(card.id)
      assert.equal(m.weather,card.weather);assert.equal(m.season,card.season)
      await controls()
      await snap(card.id)
      console.log('view',card.id,m.camera,m.fov)
    }
    await press('#sceneNext')
    await settled('libraryNorth')
  }
  if(mobile)await press('#sceneBack')
  else await page.keyboard.press('ArrowLeft')
  let last=await settled(cards.at(-1).id)
  assert.equal(await page.textContent('#sceneTitle'),cards.at(-1).title)
  await controls()
  if(last.scene==='sun'){
    const wide=size.width/size.height>=1.1
    const angle=wide?1.7144:0
    opticalCentre(last,wide?-.0101938:0,wide?.0591413:0)
    near(last.roll,angle)
    assert.equal(last.weather,'golden')
    assert.equal(await page.getAttribute('#walk','title'),'从长桥桥面起步')
    await snap('sun')
    await press('#walk')
    const deck=await settled('','walk')
    near(deck.camera[0],-123.52);near(deck.camera[2],193.52)
    near(deck.heading,Math.atan2(-7.73,-2.88))
    near(deck.roll,0)
    opticalCentre(deck)
    assert.equal(deck.weather,'golden')
    await snap('sun-deck')
    if(mobile)await page.setViewportSize(wide?portrait:landscape)
    await press('#aerial')
    const again=await settled('sun')
    near(again.roll,mobile?1.7144-angle:angle)
    const rotated=mobile?!wide:wide
    opticalCentre(again,rotated?-.0101938:0,rotated?.0591413:0)
    if(mobile){
      await page.setViewportSize(size)
      await page.waitForFunction(f=>Math.abs(window.__metrics().fov-f)<.05,last.fov)
    }
    const restored=await settled('sun')
    near(restored.roll,angle)
    opticalCentre(restored,...last.shift)
    near(restored.fov,last.fov)
    near(restored.camera[0],last.camera[0])
    assert.equal(restored.weather,last.weather)
    console.log('PASS',device,'golden hour, deck and return',restored.camera,restored.roll)
    await press('#sceneBack')
    last=await settled('bridgeRail')
    opticalCentre(last)
    near(last.roll,0)
  }
  if(last.scene==='bridgeRail'){
    await snap('rail')
    await press('#walk')
    const atRail=await settled('','walk')
    for(const k of [0,2])near(last.camera[k],atRail.camera[k])
    near(last.heading,atRail.heading)
    await press('#aerial')
    const again=await settled('bridgeRail')
    near(last.fov,again.fov)
    assert.equal(again.weather,last.weather)
    console.log('PASS',device,'theatre from the bridge',atRail.camera)
  }
  if(mobile)await press('#sceneClose')
  else await page.keyboard.press('Escape')
  assert.equal((await read()).scene,undefined)
  await press('#scenic')
  await press('[data-scene-id=qiming]')
  await settled('qiming')
  await press('#plus')
  await settled()
  assert.ok(await page.isHidden('#sceneStrip'))
  if(!mobile){
    await goto(entry+'?shot=libraryStepBank&quality=low')
    const low=await settled()
    near(low.camera[1],.643)
    await goto(entry+'?shot=libraryStepBank&mode=walk&quality=low')
    const arrived=await settled('','walk')
    for(const k of [0,1,2])near(low.camera[k],arrived.camera[k])
    near(low.heading,arrived.heading)
    console.log('PASS low viewpoint',low.camera,arrived.camera)
  }
}

try{
  if(survey==='artSwitch')await artSwitch()
  else if(art||entrances||survey==='venues'||survey==='plaza')await venues()
  else if(survey==='summer')await summer()
  else if(survey==='hallLake')await hallLake()
  else if(survey==='qiming')await qiming()
  else if(survey==='avenue')await avenue()
  else if(survey==='west')await west()
  else if(survey==='research')await research()
  else if(survey==='eight')await westEight()
  else if(survey==='east')await east()
  else await gallery()
  assert.deepEqual(errors,[])
  console.log('PASS scenic',device,entry)
}finally{await browser.close()}
