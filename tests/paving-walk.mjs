/** Hold actual submitted frames for comparison. No changes to the
 * camera, scene, graphics layers, normal loading or input handlers. */
import {strict as assert} from 'node:assert'
import {open,entry,viewTimeout} from './browser.mjs'
import {holdWalkFrame,checkWalkPose} from './hold-walk.mjs'
const [tag='lab',device='desktop',root='dist',shot='shuimingRail',weather='overcast']=process.argv.slice(2)
assert(!process.env.CAMPUS_URL,'Use the local build')
assert.match(tag,/^[\w-]+$/)
assert.ok(['desktop','mobile'].includes(device))
assert.ok(['shuimingFront','shuimingRail','shuimingBikes','mingyuanPlaza','qizhiLane','libraryPath','marketLane','westCycle','lawCycles','wenDoor','street','hillEast','westEightPhoto'].includes(shot))
assert.ok(['overcast','sunny','night','rain','golden','afternoon','dawn','dusk'].includes(weather))
const mobile=device==='mobile'
const {browser,page,errors}=await open({...mobile?{width:390,height:844,mobile}:{width:1080,height:680},root})
page.setDefaultTimeout(viewTimeout(120000))
const release=()=>page.evaluate(()=>{document.body.dataset.ready='campus'})
const settle=()=>page.waitForFunction(()=>{
  const m=window.__metrics()
  return !m.fast&&!m.drawing&&!m.loading&&m.scale===1
})
async function sample(stage){
  const m=await page.evaluate(()=>window.__metrics())
  assert.equal(m.mode,'walk')
  assert.ok(m.draws>0&&m.triangles>0)
  assert.equal(m.presentedWeather,weather)
  const bytes=await page.screenshot({path:'artifacts/'+tag+'-'+stage+'.png'})
  console.log(stage,m.fast,m.frames,m.camera.map(n=>+n.toFixed(3)),m.draws,m.triangles)
  return {m,src:'data:image/png;base64,'+bytes.toString('base64')}
}
async function compare(fast,still,travel){
  checkWalkPose(fast.m,still.m)
  if(mobile)return
  // Half-open CSS pixel bounds in a 1080 × 680 frame, DPR 1. Compare
  // encoded sRGB bytes within each fixed pair, never between cameras.
  const westEight=[[476,522,653,611],[677,525,876,634],[205,566,344,658],[457,422,650,508]]
  const market=[
    [252,532,673,666],[817,551,1046,651], // bricks
    [8,389,325,528],[14,157,301,255],[171,31,346,132],[811,342,1062,479] // doors, rail, upstairs and opposite
  ]
  const bounds={
    // West 8. Two pale areas facing the gate, one near the wall
    // and one between the leaves of the open portal.
    'westEightPhoto@overcast':westEight,'westEightPhoto@sunny':westEight,
    // Five patches of the forecourt followed by two on the public walk.
    'shuimingRail@overcast':[
      [40,423,428,536],[9,480,358,550],[56,407,266,459],
      [704,435,1056,495],[687,390,839,429],[185,577,593,660],[765,534,991,627]
    ],
    // Pale path (two samples), red band and grass.
    'libraryPath@overcast':[
      [710,536,814,621],[734,639,927,678],[455,514,540,601],[105,478,320,557]
    ],
    // West dorm entry with an independent brick lane as a control.
    'westCycle@sunny':[[162,480,370,623],[726,490,987,632]],
    'marketLane@overcast':market,'marketLane@sunny':market,
    'marketLane@night':market,'marketLane@rain':market,
    // White kerb stripe, broken centreline and crossing at the junction.
    'hillEast@sunny':[[340,379,956,659],[27,277,701,363],[899,237,1043,289]],
    'lawCycles@golden':[[200,438,516,488],[674,430,889,503]]
  }[shot+'@'+weather]
  if(!bounds)return
  const {deltas,paint,edge,crown}=await page.evaluate(async({srcs,bounds,road,gate})=>{
    const canvas=document.createElement('canvas')
    canvas.width=1080
    canvas.height=680
    const ctx=canvas.getContext('2d',{willReadFrequently:true})
    const images=[]
    for(const src of srcs){
      const image=new Image()
      image.src=src
      await image.decode()
      if(image.width!==1080||image.height!==680)throw Error('Unexpected walk screenshot size')
      ctx.drawImage(image,0,0)
      images.push(ctx.getImageData(0,0,1080,680).data)
    }
    // Restrict the comparison to the paint visible when stopped. The
    // patch outside a 12 cm stripe is mostly road, which can mask a loss.
    const paint=road?bounds.map(([x,y,r,b],n)=>{
      const colour=(buf,i)=>{
        const red=buf[i],green=buf[i+1],blue=buf[i+2]
        return n===1?red>157&&red-blue>26&&green-blue>16:
          red>172&&green>170&&blue>149&&red-blue<43
      }
      let still=0,found=0,fast=0
      for(let k=x;k<r;k++){
        // The pale paving behind the first stripe is a separate feature.
        let end=b
        for(let j=y;j<end;j++){
          const i=4*(j*1080+k)
          const moving=colour(images[0],i)
          if(moving)fast++
          if(colour(images[1],i)){
            if(n===0)end=Math.min(end,j+23)
            still++
            if(moving)found++
          }
        }
      }
      return {still,fast,overlap:+(found/Math.max(1,still)).toFixed(3)}
    }):[]
    const deltas=bounds.map(([x,y,r,b])=>{
      let sum=0
      for(let j=y;j<b;j++)for(let i=x;i<r;i++)for(let c=0;c<3;c++){
        const index=4*(j*1080+i)+c
        sum+=Math.abs(images[0][index]-images[1][index])
      }
      return +(sum/(3*(b-y)*(r-x))).toFixed(2)
    })
    // The opposite side line is almost horizontal, less than one
    // moving pixel thick. Check a three-pixel corridor along its axis.
    const edge=road?images.map(image=>{
      const luma=(x,y)=>{
        const i=4*(y*1080+x)
        return .2126*image[i]+.7152*image[i+1]+.0722*image[i+2]
      }
      let visible=0,maxGap=0,gap=0
      for(let x=36;x<665;x++){
        const y=Math.round(282.25-.03818*x)
        const peak=Math.max(luma(x,y-1),luma(x,y),luma(x,y+1))
        let paving=0
        for(let i=4;i<=8;i++)paving+=luma(x,y+i)*.2
        if(peak-paving>25){visible++;gap=0}
        else maxGap=Math.max(maxGap,++gap)
      }
      return {visible,maxGap}
    }):[]
    // The isolated crown inside the open gate. Ignore walls and the
    // trunk. Compare only a fixed camera pair in sunny / overcast mode.
    let crown
    if(gate){
      const values=[[],[]]
      let both=0,either=0
      for(let y=205;y<317;y++)for(let x=449;x<554;x++){
        const i=(y*1080+x)*4
        let hits=0
        for(let n=0;n<2;n++){
          const p=images[n],r=p[i],g=p[i+1],b=p[i+2]
          if(g>=.94*r&&g>1.45*b&&r>1.19*b&&g-b>12){
            values[n].push(.2126*r+.7152*g+.0722*b)
            hits++
          }
        }
        if(hits)either++
        if(hits===2)both++
      }
      crown={pixels:values.map(v=>v.length),overlap:both/either,light:values.map(v=>{
        v.sort((a,b)=>a-b)
        return (v[Math.floor((v.length-1)/2)]+v[Math.floor(v.length/2)])/2
      })}
    }
    return {deltas,paint,edge,crown}
  },{srcs:[fast.src,still.src],bounds,road:shot==='hillEast'&&weather==='sunny',
    gate:bounds===westEight&&travel<=1.2})
  if(paint.length){
    if(travel===0){
      console.log('Opposite stripe, moving and stationary',edge)
      for(const e of edge)assert.ok(e.visible>535&&e.maxGap<14,'opposite edge broken '+JSON.stringify(e))
    }
    console.log('Road paint overlap',paint)
    // A long keypress may cross the kerb. Only the initial view and the
    // first short step fit the calibrated masks. Never pass on an empty ROI.
    if(travel<=.85){
      const minimum=travel===0?[.85,.60,.62]:[.82,.30,.55]
      for(const [i,p] of paint.entries()){
        assert.ok(p.still>[2500,200,250][i],'Missing stationary paint '+i)
        assert.ok(p.overlap>=minimum[i],'Missing road paint '+i+' in motion: '+p.overlap)
      }
    }else console.log('Outside calibrated paint masks',travel)
  }
  console.log('Mean absolute RGB difference per patch',deltas)
  if(crown){
    console.log('West 8 tree',crown)
    assert.ok(crown.pixels.every(n=>n>3000))
    assert.ok(Math.abs(crown.light[0]-crown.light[1])<12,'crown brightness changes at the gate')
    assert.ok(crown.overlap>(travel===0?.68:.84),'tree silhouette shifted')
    assert.ok(deltas.every(value=>value<13),'West 8 entrance changes brightness '+deltas.join(', '))
  }
}
try{
  await page.emulateMedia({reducedMotion:'reduce'})
  await page.addInitScript(()=>{
    const observer=new MutationObserver(()=>{
      if(document.body?.dataset.ready!=='campus')return
      observer.disconnect()
      document.body.dataset.ready='probe'
    })
    observer.observe(document,{subtree:true,attributes:true,attributeFilter:['data-ready']})
  })
  await page.goto(entry+'?mode=walk&shot='+shot+'&quality=medium&weather='+weather,{waitUntil:'domcontentloaded'})
  await page.waitForSelector('body[data-ready=probe]')
  await page.waitForSelector('#loader',{state:'hidden'})
  await page.addStyleTag({content:'#ui,#labels,#loader{display:none!important}'})
  const first=await sample('first')
  await release()
  await settle()
  const full=await sample('full')
  await holdWalkFrame(page,full.m)
  const moving=await sample('moving')
  await release()
  await settle()
  const after=await sample('after')
  // Street-level rain starts at full detail to prepare wet reflections.
  // The keypress must still enter the motion path for every weather.
  assert.equal(first.m.fast,weather!=='rain')
  assert.ok(moving.m.fast&&!full.m.fast&&!after.m.fast)
  const travel=Math.hypot(moving.m.camera[0]-full.m.camera[0],moving.m.camera[2]-full.m.camera[2])
  assert.ok(travel>.079)
  await compare(first,full,0)
  await compare(moving,after,travel)
  assert.deepEqual(errors,[])
}finally{await browser.close()}
