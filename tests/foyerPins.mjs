/** Exercise the actual label priority and proxy occlusion without loading
 * the rest of the campus renderer. Compare both phone and desktop crops. */
import {strict as assert} from 'node:assert'
import {readFile} from 'node:fs/promises'
import {build} from 'esbuild'
import {homeSizes} from './homeSizes.mjs'
import {open,entry} from './browser.mjs'

assert(!process.env.CAMPUS_URL)
const pack=await build({stdin:{resolveDir:process.cwd(),contents:`
  import * as T from 'three'
  import {catalog} from './src/navigation/places'
  import {views,frameView} from './src/core/views'
  import {Labels} from './src/ui/labels'
  import {scenicFrame,sceneById} from './src/navigation/scenic'
  import {shiftLens} from './src/core/lens'
  import {artGallery} from './src/model/artGallery'
  import {artDisplay} from './src/model/artDisplay'
  import {artTitle} from './src/model/artTitle'
  import {icon} from './src/ui/components'
  import {bridgeFrame} from './src/model/axialPlan'
  import {courtStep} from './src/model/artStepPlan'
  window.pins=async()=>{
    for(const el of document.querySelectorAll('i[data-icon]'))el.replaceWith(icon(el.dataset.icon))
    const data=await (await fetch('./data/layout.json')).json(),places=catalog(data)
    const camera=new T.PerspectiveCamera(55,1,.1,5000)
    const nav={places,mode:'orbit',camera,world:{blocks:[],data}}
    const labels=new Labels(document.getElementById('labels'),nav,()=>{})
    let t=1
    const words={}
    for(const [id,generate] of Object.entries({artGallery,artPassage:artTitle,artSlope:artDisplay})){
      const letters=words[id]=[]
      generate({box(){},quad(){},beam(){},upright(rings,z,d,face,edge,tint,side){
        letters.push(rings.flat().map(([x,y])=>side?new T.Vector3(z,y,x):new T.Vector3(x,y,z)))
      }},true,6.79)
      if(!letters.length)throw Error('Missing lettering '+id)
    }
    window.artSign=id=>{
      const letters=words[id]
      window.gotoPin(id,'aerial')
      const pins=[...document.querySelectorAll('#brand,#topRight,#labels button:not([hidden])')]
      const visible=pins.map(p=>[p.id,p.getBoundingClientRect()]).filter(([,r])=>r.width&&r.height)
      const hit=[]
      let gap=Infinity
      for(const letter of letters){
        const box=new T.Box2()
        for(const vertex of letter){
          const p=vertex.clone().project(camera)
          box.expandByPoint(new T.Vector2(innerWidth*(p.x+1)*.5,innerHeight*(1-p.y)*.5))
        }
        for(const [id,r] of visible){
          const dist=Math.max(r.left-box.max.x,box.min.x-r.right,r.top-box.max.y,box.min.y-r.bottom)
          if(dist<4)hit.push(id)
          gap=Math.min(gap,dist)
        }
      }
      return {hit:[...new Set(hit)],gap:Math.floor(gap),pin:visible.some(([id])=>id==='pin-w604434193')}
    }
    // At the library landing, project each deck edge, both walking
    // lines and the link between them. Text can clear the controls
    // while the places a visitor would walk are still covered.
    window.landing=()=>{
      const controls=['mini','smallMap','tools','modes'].map(id=>document.getElementById(id))
        .map(el=>[el.id,el.getBoundingClientRect()]).filter(([,r])=>r.width&&r.height)
      const covered=[]
      for(const v of [-13.8,-8.5,-3.2,0,3.2,8.5,13.8]){
        const pt=new T.Vector3(...bridgeFrame.p(-4,.18,v)).project(camera)
        const x=(pt.x+1)*innerWidth*.5,y=(1-pt.y)*innerHeight*.5
        if(Math.abs(pt.z)>1||x<0||y<0||x>=innerWidth||y>=innerHeight)covered.push(v+' outside')
        for(const [id,r] of controls)if(x>=r.left&&x<r.right&&y>=r.top&&y<r.bottom)covered.push(v+' '+id)
      }
      return covered
    }
    window.stepClearance=()=>{
      window.gotoPin('artStairPhoto','aerial')
      const {west,width,base,foot}=courtStep
      const top=document.getElementById('sceneStrip').getBoundingClientRect().top
      const y=x=>innerHeight*(1-new T.Vector3(x,base,foot).project(camera).y)*.5
      return top-Math.max(y(west),y(west+width))
    }
    window.gotoPin=(id,mode,turn=0,elapsed=1)=>{
      const aspect=innerWidth/innerHeight
      nav.scenic=sceneById(id)
      const dock=parseFloat(getComputedStyle(document.getElementById('centerDock')).bottom)
      const {eye,aim,fov,roll,shift}=scenicFrame(id,aspect,innerHeight,dock)??frameView(id,aspect,innerHeight,dock)??views[id]
      camera.position.fromArray(eye)
      camera.aspect=aspect;camera.fov=fov||48
      camera.lookAt(...aim);camera.rotateZ(T.MathUtils.degToRad(roll||0))
      camera.rotateY(turn)
      shiftLens(camera,shift)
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
  const html=await readFile('index.html','utf8')
  await page.route(entry+'pin.html',route=>route.fulfill({
    body:html.replace(/<link.*?>/g,'').replace(/<script .*?<\/script>/g,''),contentType:'text/html'}))
  await page.goto(entry+'pin.html')
  const css=await readFile('src/ui/site.css','utf8')
  await page.addStyleTag({content:css.replace('/title.woff','./title.woff')})
  await page.addStyleTag({content:await readFile('src/ui/gallery.css','utf8')})
  await page.addScriptTag({content:pack.outputFiles[0].text})
  await page.evaluate(async()=>{
    document.body.dataset.ready='campus'
    document.body.dataset.mode='aerial'
    document.body.dataset.info='no'
    document.getElementById('ui').hidden=false
    document.getElementById('loader').hidden=true
    await window.pins()
    await document.fonts.ready
  })
  // All three home labels need a visible, clickable span. Around 700px
  // the minimap and the text margins change at different breakpoints.
  const sizes=homeSizes(process.argv.includes('--sweep'))
  const edges=[[320,320],[360,455],[390,320],[520,430],[568,480],[600,561],[700,320],[701,585],[701,600],[740,320]]
  for(const probe of edges)if(!sizes.some(([w,h])=>w===probe[0]&&h===probe[1]))sizes.push(probe)
  const inset=[[568,320,21,0],[740,360,21,44],[812,375,21,44],[844,390,21,44],
    [852,393,21,59],[932,430,21,59],[390,844,34,0],[430,932,34,0]]
  const client=await page.context().newCDPSession(page)
  const safe=async(bottom=0,edge=0)=>client.send('Emulation.setSafeAreaInsetsOverride',{insets:{bottom,left:edge,right:edge}})
  const misses=[]
  const cases=[...sizes,...inset]
  for(const [width,height,bottom,edge] of cases){
    if(bottom)await safe(bottom,edge)
    await page.setViewportSize({width,height})
    const {missed,covered}=await page.evaluate(()=>{
      window.gotoPin('home','aerial')
      const missed=['w599647565','long','r9454822'].filter(id=>{
        const p=document.getElementById('pin-'+id)
        const {left,top,width,height,right,bottom}=p.querySelector('span').getBoundingClientRect()
        return p.hidden||!width||left<0||top<0||right>innerWidth||bottom>innerHeight||
          !p.contains(document.elementFromPoint(left+width/2,top+height/2))
      })
      return {missed,covered:window.landing()}
    })
    if(missed.length||covered.length)misses.push([width,height,missed,covered])
  }
  await safe()
  assert.deepEqual(misses,[],'Home labels and landing '+JSON.stringify(misses.slice(0,10)))
  console.log('Home library, bridge and lake labels',cases.length,'sizes,',cases.length*3,'centres,',cases.length*7,'bridge samples')
  await page.evaluate(()=>{
    document.body.dataset.scenic=''
    document.getElementById('sceneStrip').hidden=false
    document.getElementById('sceneTitle').textContent='翰雅楼夜阶'
  })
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
  const gallery=[[320,900],[320,568],[360,800],[390,844],[412,915],[540,720],[568,320],
    [640,360],[667,375],[740,360],[768,1024],[844,390],[900,880],[960,640],[1024,768],
    [1152,756],[1280,800],[1366,768],[1440,810],[1536,864],[1920,1080]]
  const gap={artGallery:Infinity,artPassage:Infinity,artSlope:Infinity}
  let visible=0,steps=Infinity
  for(const [width,height,bottom,edge] of [...gallery,...inset]){
    if(bottom)await safe(bottom,edge)
    await page.setViewportSize({width,height})
    const clearance=await page.evaluate(()=>window.stepClearance())
    assert(clearance>=10,'Stair behind controls at '+[width,height,clearance])
    steps=Math.min(steps,Math.floor(clearance))
    for(const id of ['artGallery','artPassage','artSlope']){
      const row=await page.evaluate(id=>window.artSign(id),id)
      if(row.pin&&id==='artGallery')visible++
      if(id==='artGallery'&&(width===390||width===1152))assert(row.pin,'missing Arts College pin '+width)
      assert.deepEqual(row.hit,[],id+' sign obscured at '+width+'x'+height)
      gap[id]=Math.min(gap[id],row.gap)
    }
  }
  await safe()
  console.log('Arts College',gallery.length+inset.length,'sizes, minimum gaps in px',gap,'gallery pins',visible,'steps above controls',steps)
  assert.deepEqual(errors,[])
}finally{await browser.close()}
