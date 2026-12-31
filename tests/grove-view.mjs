/** Fixed-clock colour comparison of lakeside, gate, Qiming and residence trees.
 * Uses the production tree meshes, impostors, lens, atmospheric fog
 * and tone mapping, without buildings, ground or other occluders. */
import {strict as assert} from 'node:assert'
import {writeFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {build} from 'esbuild'
import {open,entry,viewTimeout} from './browser.mjs'

const [tag='stand',shots='lakeSummer,libraryNorth,libraryBroad,libraryGrove',group='grove',weather='sunny']=process.argv.slice(2)
assert(['dawn','afternoon','golden','sunny','overcast','rain','dusk','night'].includes(weather))
assert(!process.env.CAMPUS_URL&&['grove','others','banks','avenue','west','east','six','eight','transfer','arch','gate','row','crossing','all'].includes(group))
if(shots.split(',').includes('plazaAerial'))assert(shots==='plazaAerial'&&group==='all','Run the fitted aerial separately with all trees')
if(group==='row')assert(['library','sun','bridgeBeds'].includes(shots))
const broken=process.argv.includes('--bad-map')
if(broken)assert.equal(group,'avenue')
const bundle=await build({
  stdin:{resolveDir:process.cwd(),contents:`
    import * as T from 'three'
    import {Planting,plantRoots} from './src/world/planting'
    import {eastTree,courtWall,sixWall,eightWall} from './src/model/eastCourtPlan'
    import {archTree,archDistance} from './src/model/archGardenPlan'
    import {bridgeFrame,gateFrame} from './src/model/axialPlan'
    import {lanePoint,laneTree} from './src/model/westLanePlan'
    import {avenueTree,walkPoint} from './src/model/qimingWalkPlan'
    import {outdoorBulbs,TreeLights} from './src/world/treeLight'
    import {Grove} from './src/world/grove'
    import {MotionTarget} from './src/world/motion'
    import {lakeWidth,broadWidth} from './src/world/libraryGrove'
    import {conditions,noiseTexture} from './src/world/materials'
    import {Atmosphere} from './src/world/atmosphere'
    import {checkShade} from './tests/canalShade'
    import {lakeLens} from './tests/lakeLens'
    import {shiftLens} from './src/core/lens'
    import {loadData,loadMap} from './src/core/assets'
    window.createStand=async(group,broken)=>{
      const [layout,plants,atlas,top]=await Promise.all([
        loadData('layout.json'),loadData('canopy.json'),loadMap('trees.webp',true),loadMap('crowns.webp',true)])
      const special=([x,z])=>!!(lakeWidth(x,z)||broadWidth(x,z))
      if(plants.filter(special).length!==47)throw Error('Unexpected stand size')
      // Isolate the peninsula and the island on the near side of the
      // Qiming facade. Ignore unrelated trees behind its walls.
      const banks=([x,z])=>x>=-303&&x< -140&&z>=31&&z<=202
      const row=([x,z])=>{
        const [u,v]=bridgeFrame.local([x,z])
        return u>=15.38&&u<=18.87&&v>=-63.11&&v<31.08
      }
      const gate=([x,z])=>!!archTree(x,z)?.tall
      const selected=plants.filter(p=>group==='crossing'?row(p)||!!avenueTree(p[0],p[1]):group==='row'?row(p):group==='gate'||(group==='arch'?gate(p):group==='transfer'?gate(p)||laneTree(p[0],p[1])?.raised||!!avenueTree(p[0],p[1])||!!eastTree(p[0],p[1]):
        group==='east'||group==='six'||group==='eight'?eastTree(p[0],p[1])?.site===group:
        group==='west'?laneTree(p[0],p[1])?.raised:group==='avenue'?!!avenueTree(p[0],p[1]):
        group==='banks'?banks(p):group==='all'||special(p)===(group==='grove')))
      if(group==='east'&&selected.length!==13)throw Error('Unexpected East sapling count')
      if(group==='six'&&selected.length!==9)throw Error('Unexpected East Six sapling count')
      if(group==='eight'&&selected.length!==10)throw Error('Unexpected East Eight sapling count')
      if(group==='transfer'&&selected.length!==60)throw Error('Unexpected walking tree counts')
      if(group==='crossing'&&selected.length!==28)throw Error('Expected 8 trees and 20 ginkgos')
      if(group==='row'&&selected.length!==8)throw Error('Unexpected bridge row count: '+selected.length)
      if(group==='arch'&&selected.length!==6)throw Error('Expected six framing trees')
      if(group==='west'&&selected.length!==2)throw Error('Unexpected number of West courtyard trees')
      if(group==='avenue'&&selected.length!==20)throw Error('Unexpected number of ginkgos')
      if(group==='banks'&&selected.length!==60)throw Error('Unexpected number of trees along the lake')
      const renderer=new T.WebGLRenderer({antialias:true,alpha:true})
      const bridge=${JSON.stringify(process.argv.includes('--bridge-frame'))}
      // The SCU views of the row have different native aspect ratios.
      const rowFront=group==='row'&&${JSON.stringify(shots)}==='library'
      const wide=bridge||rowFront||group==='arch'||group==='gate'
      const aerial=${JSON.stringify(shots)}==='plazaAerial'
      const width=aerial?1140:wide?1024:group==='west'?1080:group==='avenue'?1024:1000
      const height=aerial?657:wide?682:group==='west'?810:group==='avenue'?731:667
      renderer.setSize(width,height)
      if(aerial)window.canopyCounts=checkShade(renderer,layout,plants)
      renderer.toneMapping=T.ACESFilmicToneMapping
      const env=conditions()
      const mat={env,noise:noiseTexture(),setLakeAtlas(){}}
      const air=new Atmosphere(new T.Scene(),mat,renderer)
      const scene=new T.Scene()
      scene.fog=air.fog
      const base=plantRoots(layout)
      const bulbs=group==='arch'||group==='gate'||group==='avenue'||group==='west'||group==='east'||group==='six'||group==='eight'?new TreeLights(outdoorBulbs(layout),layout):undefined
      const close=new Grove(mat,selected,base,undefined,bulbs)
      const trees=new Planting(mat,atlas,top,close.region,bulbs,base)
      scene.add(trees.forest(selected),close.root,close.walking)
      const camera=new T.PerspectiveCamera(50,width/height,.1,5000)
      camera.layers.enable(1)
      const frustum=new T.Frustum()
      function setLens(id){
        const v=lakeLens(id)
        const focus=new T.Vector3(...v.aim)
        camera.position.fromArray(v.eye)
        camera.fov=v.fov||48
        camera.lookAt(focus)
        camera.rotateZ(T.MathUtils.degToRad(v.roll||0))
        // SCU 1700 is off-centre. Keep historical controls on their
        // original lenses unless the fitted frame is requested.
        if(aerial||bridge||group==='row')shiftLens(camera,v.shift)
        camera.updateProjectionMatrix()
        camera.updateMatrixWorld()
        const clip=new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
        frustum.setFromProjectionMatrix(clip)
        return focus
      }
      setLens('lakeSummer')
      // Warm the high-resolution silhouettes even for a control shot.
      await Promise.all([
        new Promise(r=>trees.detail(camera,frustum,667,r)),
        new Promise(r=>close.tick(camera,'medium',false,r))
      ])
      if(trees.lakeState!=='ready'||close.state!=='ready')throw Error('Missing tree meshes')
      if(group==='avenue'){
        if(trees.rowState!=='initial')throw Error('A lake shot loaded the Qiming canopy')
        let warnings=0,changes=0
        window.addEventListener('tileerror',()=>warnings++)
        setLens('wingAutumn')
        await new Promise((ok,fail)=>{
          const changed=()=>{changes++;ok()}
          trees.detail(camera,frustum,height,changed)
          trees.detail(camera,frustum,height,changed)
          if(trees.rowState!=='loading')fail(Error('Avenue detail not requested'))
        })
        trees.detail(camera,frustum,height,()=>changes++)
        const state=broken?'fallback':'ready'
        if(trees.pending||trees.rowState!==state||warnings!==+broken||changes!==1)
          throw Error('Unexpected fan-leaf load state')
        if(broken?trees.rowMap.value!==atlas:trees.rowMap.value.image.width!==720)
          throw Error('Incorrect Qiming canopy')
        window.leaveAvenue=()=>{
          let drops=0
          const original=trees.rowMap.value
          original.addEventListener('dispose',()=>drops++)
          camera.position.set(-130,98,290)
          trees.detail(camera,frustum,height,()=>changes++)
          if(drops||trees.rowMap.value!==original)throw Error('View change churned the tree map')
          setLens('lakeSummer')
          trees.detail(camera,frustum,height,()=>changes++)
          trees.detail(camera,frustum,height,()=>changes++)
          if(drops!==+!broken||trees.rowMap.value!==atlas||trees.rowReady.value!==0||
            changes!==1||trees.rowState!==(broken?'fallback':'initial'))
            throw Error('Avenue disposal did not restore the shared atlas')
        }
        setLens('lakeSummer')
      }
      const readings=document.createElement('canvas')
      readings.width=1000
      readings.height=Math.ceil(667*.53)
      const meter=readings.getContext('2d',{willReadFrequently:true})
      function measure(){
        meter.clearRect(0,0,1000,readings.height)
        meter.drawImage(renderer.domElement,0,0)
        const rgba=meter.getImageData(0,0,1000,readings.height).data
        let n=0,light=0,green=0
        for(let i=0;i<rgba.length;i+=4){
          if(rgba[i+3]<=200)continue
          light+=rgba[i]*.213+rgba[i+1]*.715+rgba[i+2]*.072
          green+=+(rgba[i+1]-rgba[i+2]>20)
          n++
        }
        return {n,green:green/Math.max(n,1),light:light/Math.max(n,1)}
      }
      window.crossSquare=()=>{
        const matrix=new T.Matrix4()
        let visits=0,both=0,peak=0,maxSquare=0
        for(const tier of ['low','medium','high']){
          const near=tier==='low'?19:35,avenue=tier==='low'?17:23
          function sample(x,y,z){
            camera.position.set(x,y,z)
            close.tick(camera,tier,true,()=>{})
            const c=close.region.value
            const want=selected.filter(([a,b,h])=>{
              const r=row([a,b])?near:avenue
              return (a-c.x)**2+(base(a,b)+h*.47-c.y)**2+(b-c.z)**2<r*r
            })
            if(c.w!==-(avenue**2)||close.root.visible||close.walking.visible!==!!want.length||close.count!==want.length)
              throw Error('Bad plaza activation '+[tier,x,z,c.w,want.length,close.count])
            const counts=want.map(()=>0)
            for(const m of close.walking.children){
              if(!close.walking.visible||!m.visible)continue
              const flag=m.material.defines.LEAF?2:1
              for(let j=0;j<m.count;j++){
                m.getMatrixAt(j,matrix)
                const p=matrix.elements
                const i=want.findIndex(([a,b])=>Math.hypot(a-p[12],b-p[14],base(a,b)-p[13])<.0001)
                if(i<0||counts[i]&flag)throw Error('Wrong or duplicated plaza tree')
                counts[i]|=flag
              }
            }
            if(counts.some(value=>value!==3))throw Error('Unpaired trunk and crown in plaza')
            const n=want.filter(row).length
            if(n&&n<want.length)both++
            maxSquare=Math.max(maxSquare,n)
            peak=Math.max(peak,want.length)
            visits++
          }
          for(const offset of [-2.2,3.1])for(let i=-66;i<=58;i++){
            const [x,z]=bridgeFrame.q(17.65+offset,i)
            sample(x,1.73,z)
          }
          for(let i=0;i<=86;i++)sample(-115+i*.82,1.72,189+i*.56)
          for(let i=0;i<=86;i++)sample(-45-i*.82,21,237-i*.56)
          camera.position.set(-84,80,178)
          close.tick(camera,tier,true,()=>{})
          if(close.walking.visible||close.count||close.region.value.w!==0)throw Error('Plaza trees retained at altitude')
        }
        return {visits,both,peak,maxSquare}
      }
      window.crossAvenue=()=>{
        let visits=0,peak=0
        for(const level of ['low','medium','high']){
          for(const offset of [-6.,4.5])for(let i=-6;i<=211;i++){
            const [x,z]=walkPoint(i,offset)
            camera.position.set(x,1.7,z)
            close.tick(camera,level,true,()=>{})
            const c=close.region.value
            const expected=selected.filter(([a,b,h])=>
              (a-c.x)**2+(base(a,b)+h*.47-c.y)**2+(b-c.z)**2< -c.w)
            if(close.root.visible||expected.length!==close.count)throw Error('Incorrect number of close ginkgos')
            const wanted=new Set(expected.map(([a,b])=>Math.round(a*10)*1e5+Math.round(b*10)))
            for(const m of close.walking.children){
              if(!close.walking.visible||!m.visible)continue
              if(wanted.size!==m.count)throw Error('Wrong trunk count')
              const matrix=new T.Matrix4(),found=new Set()
              for(let j=0;j<m.count;j++){
                m.getMatrixAt(j,matrix)
                const a=matrix.elements
                const k=Math.round(a[12]*10)*1e5+Math.round(a[14]*10)
                if(found.has(k)||!wanted.has(k))throw Error('Repeated or misplaced ginkgo')
                found.add(k)
              }
            }
            peak=Math.max(peak,close.count)
            visits++
          }
          camera.position.set(120,1.71,164)
          close.tick(camera,level,true,()=>{})
          if(close.walking.visible||close.count||close.region.value.w!==0)throw Error('Avenue retained off site')
          setLens('wingFoyer')
          close.tick(camera,level,false,()=>{})
          if(close.walking.visible||!close.root.visible||!close.count||close.region.value.w<=0)
            throw Error('Detailed meshes missing after walking')
        }
        return {visits,peak}
      }
      window.walkBeds=(east=false,deferred=true,six=false,eight=false)=>{
        let probes=0
        const row=east?close.eastFront:close.courtyardFront
        if(deferred&&row.length)throw Error('Residence tree meshes loaded before arrival')
        for(const tier of ['low','medium','high'])for(const fast of [true,false]){
          for(let i=-28;i<=72;i++){
            const [x,z]=eight?eightWall.q(i,10):six?sixWall.q(i,5):east?courtWall.q(i,13):lanePoint(10.5,i)
            camera.position.set(x,1.715,z)
            close.tick(camera,tier,fast,()=>{})
            const c=close.region.value
            const want=selected.filter(([a,b,h])=>
              (a-c.x)**2+(base(a,b)+h*.47-c.y)**2+(b-c.z)**2<Math.abs(c.w)/(eastTree(a,b)?.distance??1))
            if(close.count!==want.length||fast&&close.root.visible||
              !fast&&close.walking.visible)throw Error('Residence tree count '+[east,tier,fast,i,close.count,want.length])
            const parts=fast?row:close.meshes[east?10:9]
            if(fast&&close.walking.visible&&[close.front,close.archFront,east?close.courtyardFront:close.eastFront].some(g=>g.some(m=>m.visible)))
              throw Error('Tree from the last site is still visible')
            if(parts.length!==2)throw Error('Expected separate wood and leaves')
            for(const m of parts){
              if(!want.length&&fast&&!close.walking.visible)continue
              if(m.count!==want.length)throw Error('Residence geometry count')
              const matrix=new T.Matrix4(),seen=new Set()
              for(let j=0;j<m.count;j++){
                m.getMatrixAt(j,matrix)
                const pos=matrix.elements
                const key=pos[12]+','+pos[14]
                if(seen.has(key))throw Error('Duplicated residence tree')
                seen.add(key)
                if(!want.some(([u,v])=>Math.hypot(u-pos[12],v-pos[14],base(u,v)-pos[13])<.0001))
                  throw Error('Residence tree position '+pos.slice(12,15))
              }
            }
            probes++
          }
        }
        return probes
      }
      window.crossGate=(deferred=true)=>{
        if(deferred&&close.archFront.length)throw Error('Early gate tree allocation')
        let visits=0
        const row=selected.filter(gate),matrix=new T.Matrix4()
        for(const level of ['low','medium','high'])for(const fast of [true,false]){
          for(let i=-78;i<=94;i++){
            const [x,z]=gateFrame.q(0,i)
            camera.position.set(x,1.7,z)
            close.tick(camera,level,fast,()=>{})
            const c=close.region.value
            const want=row.filter(([a,b,h])=>
              ((a-c.x)**2+(base(a,b)+h*.47-c.y)**2+(b-c.z)**2)*archDistance<Math.abs(c.w))
            if(!c.w||fast!==(c.w<0)||close.count!==want.length)throw Error('Arch count '+[level,fast,i,close.count,want.length])
            if(fast&&[close.front,close.eastFront,close.courtyardFront].some(g=>g.some(m=>m.visible)))
              throw Error('Another site visible during the gate walk')
            const parts=fast?close.archFront:close.meshes[11]
            if(parts.length!==2)throw Error('Missing gate geometry')
            for(const part of parts){
              if(part.count!==want.length||part.visible!==!!want.length)throw Error('Gate mesh visibility '+[level,fast,i,part.count,part.visible,want.length])
              const seen=new Set()
              for(let j=0;j<part.count;j++){
                part.getMatrixAt(j,matrix)
                const m=matrix.elements
                const n=want.findIndex(([a,b])=>Math.hypot(a-m[12],b-m[14],base(a,b)-m[13])<.0001)
                if(n<0||seen.has(n))throw Error('Wrong tree pit in '+level+' at '+i)
                seen.add(n)
              }
            }
            visits++
          }
        }
        return visits
      }
      const motion=new MotionTarget()
      // Move the lens across a nearly edge-on leaf at the canal entrance.
      // Keep the grounded tree, camera heading, wind and exposure fixed.
      const patch=renderer.getContext()
      const rgba=new Uint8Array(480*213*4)
      window.drawStand=({id,autumn,fast,weather,far,tier='medium',turn=0,uncut=false,side})=>{
        const focus=setLens(id)
        if(turn||side){
          if(side)camera.translateX(side)
          camera.rotateY(turn)
          camera.updateMatrixWorld()
          frustum.setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
        }
        env.autumn.value=+autumn
        air.set(weather)
        env.clock.value=.36
        air.tick(camera,focus,camera.position.distanceTo(focus),tier,fast)
        close.tick(camera,tier,fast,()=>{},uncut?undefined:frustum)
        if(far){
          close.root.visible=close.walking.visible=false
          close.region.value.w=0
        }
        trees.cull(camera,frustum,height,fast)
        renderer.render(scene,camera)
        const stats=renderer.info.render
        if(side!==undefined){
          patch.readPixels(0,height-213,480,213,patch.RGBA,patch.UNSIGNED_BYTE,rgba)
          let total=0,tail=0,bottom=-1
          // Track the edge of the left crown at roughly three metres.
          const centre=207-Math.round(183*side)
          for(let i=3;i<rgba.length;i+=4){
            if(rgba[i]<=127)continue
            const x=(i>>2)%480,y=212-Math.floor((i>>2)/480)
            total++
            if(Math.abs(x-centre)<48)bottom=Math.max(bottom,y)
            if(x>=188&&x<224&&y>=140&&y<168)tail++
          }
          return [total,tail,bottom,stats.calls,stats.triangles]
        }
        const png=renderer.domElement.toDataURL().split(',')[1],calls=stats.calls,triangles=stats.triangles
        let screen
        if((aerial||bridge||group==='row'||group==='arch'||group==='gate'||group==='avenue'||group==='west'||group==='east'||group==='six'||group==='eight')&&fast){
          motion.draw(renderer,scene,camera)
          screen=renderer.domElement.toDataURL().split(',')[1]
        }
        return {png,screen,
          meter:group==='grove'&&weather==='sunny'&&!autumn&&['libraryBroad','libraryGrove'].includes(id)?measure():null,
          count:selected.length,close:close.count,calls,triangles}
      }
    }
  `},platform:'browser',write:false,bundle:true,define:{'import.meta.env.BASE_URL':JSON.stringify('./')}
})
const {browser,page,errors}=await open({width:1000,height:667,root:'public'})
page.setDefaultTimeout(viewTimeout(70000))
try{
  await page.route(entry+'stand.html',route=>route.fulfill({body:'<!doctype html><body></body>',contentType:'text/html'}))
  await page.goto(entry+'stand.html')
  await page.addScriptTag({content:bundle.outputFiles[0].text})
  let downloads=0
  if(group==='avenue')await page.route('**/data/ginkgo.webp*',route=>{
    downloads++
    if(broken)return route.fulfill({contentType:'image/webp',body:'undecodable'})
    return route.fallback()
  })
  await page.evaluate(([g,b])=>window.createStand(g,b),[group,broken])
  if(shots==='plazaAerial')console.log('Wood shade, summer/autumn',await page.evaluate(()=>window.canopyCounts))
  if(process.argv.includes('--leaf-sweep')){
    assert.equal(shots,'canalBeds')
    assert.equal(group,'all')
    const track=await page.evaluate(weather=>{
      const rows=[]
      for(let i=-20;i<=20;i++){
        const side=i*.024
        const values=window.drawStand({id:'canalBeds',side,autumn:false,fast:false,weather})
        rows.push([i,...values])
      }
      return rows
    },weather)
    assert.equal(track.length,41)
    assert.ok(track.every(([,n,,,calls,tris])=>n>16000&&calls>0&&tris>0))
    await writeFile('artifacts/'+tag+'-leaf-sweep.json',JSON.stringify(track))
    const peak=k=>Math.max(...track.slice(1).map((r,i)=>Math.abs(r[k]-track[i][k])))
    console.log('Crown edge, centre, max coverage change and tip jump',track[20],peak(1),peak(3))
    assert.ok(track[20][2]<16,'visible streak under the leaf fan')
    assert.ok(peak(3)<=6,'leaf tip changes abruptly along the sweep')
  }
  assert.equal(downloads,group==='avenue'?1:0)
  if(group==='avenue'){
    const route=await page.evaluate(()=>window.crossAvenue())
    console.log('Walk past the avenue',route)
    assert(route.peak>=6&&route.peak<=8)
  }
  if(group==='crossing'){
    const route=await page.evaluate(()=>window.crossSquare())
    console.log('Plaza and avenue',route)
    assert.equal(route.visits,3*(2*125+2*87))
    assert(route.maxSquare>=5&&route.maxSquare<=8&&route.both>0)
  }
  if(group==='transfer'){
    const results=await page.evaluate(()=>[window.walkBeds(true),window.walkBeds(true,false,true),window.walkBeds(true,false,false,true),window.crossGate(),window.walkBeds(),
      window.crossAvenue().visits,window.walkBeds(false,false),window.crossGate(false),window.walkBeds(true,false)])
    assert.deepEqual(results,[606,606,606,1038,606,1308,606,1038,606])
    console.log('East, Six, Eight, gate, West, avenue, West, gate, East',results)
  }
  if(group==='arch')assert.equal(await page.evaluate(()=>window.crossGate()),1038)
  if(group==='west'||group==='east')assert.equal(await page.evaluate(side=>window.walkBeds(side),group==='east'),606)
  if(group==='eight')assert.equal(await page.evaluate(()=>window.walkBeds(true,true,false,true)),606)
  if(group==='six'){
    assert.equal(await page.evaluate(()=>window.walkBeds(true,true,true)),606)
    for(const tier of ['low','medium','high'])for(const id of ['eastSix','eastSixFront']){
      const test={tier,id,autumn:false,weather}
      const a=await page.evaluate(p=>window.drawStand(p),{...test,fast:false})
      const b=await page.evaluate(p=>window.drawStand(p),{...test,fast:true})
      assert.equal(a.close,b.close)
      assert.equal(a.png===b.png,true,'Six foliage changes on movement')
      assert(a.calls<=3&&a.triangles<=18558)
      assert(tier==='low'?a.close>0&&a.close<9:a.close===9)
      console.log('Six tier',tier,id,a.close,a.triangles)
    }
  }
  if(group==='east'){
    for(const tier of ['low','high'])for(const id of ['eastLane','eastApproach']){
      const test={tier,id,autumn:false,weather}
      const a=await page.evaluate(p=>window.drawStand(p),{...test,fast:false})
      const b=await page.evaluate(p=>window.drawStand(p),{...test,fast:true})
      assert.equal(a.close,b.close)
      assert(a.png===b.png,'East residence colours jump on '+tier+' at '+id)
      assert(a.calls<=3&&a.triangles<=13*2062)
      assert(tier==='low'?a.close>0&&a.close<13:a.close===13)
      console.log('East tier',tier,id,a.close,a.triangles)
    }
  }
  if(group==='row'&&shots==='bridgeBeds'){
    const stats=await page.evaluate(weather=>{
      let peak=0,skip=0,total=0,saved=0
      for(const tier of ['low','medium','high'])for(let i=0;i<12;i++){
        const item={id:'bridgeBeds',fast:true,weather,tier,autumn:i%2===1,turn:Math.PI*i/6}
        // Leave the clipped formation active for the following turn.
        const b=window.drawStand(item)
        const a=window.drawStand({...item,uncut:true})
        if(b.png!==a.png||a.screen!==b.screen)throw Error('Clipped tree visible '+tier+' '+i)
        if(b.close>a.close||b.triangles>a.triangles)throw Error('Increased submission count')
        if(window.drawStand(item).png!==a.png)throw Error('Tree list was not restored')
        if(a.close>b.close)skip++
        peak=Math.max(peak,b.close)
        total+=a.triangles
        saved+=a.triangles-b.triangles
      }
      return {peak,skip,total,saved}
    },weather)
    assert(stats.skip>0&&stats.saved>0)
    console.log('36 plaza headings',stats)
  }
  const still=new Map()
  for(const id of shots.split(','))for(const fast of [false,true])for(const autumn of [false,true]){
    const {png,screen,...info}=await page.evaluate(p=>window.drawStand(p),{id,fast,autumn,weather})
    const bytes=Buffer.from(png,'base64')
    if(group==='row'){
      assert.equal(info.count,8)
      if(fast){
        const a=await page.evaluate(p=>window.drawStand(p),{id,fast,autumn,weather,uncut:true})
        assert.equal(a.png===png&&a.screen===screen,true,'Plaza culling changed the frame')
        assert(info.triangles<=a.triangles)
      }
      const key=id+'-'+autumn
      if(!fast)still.set(key,bytes)
      else if(id==='bridgeBeds')assert(still.get(key).equals(bytes),'Tree discontinuity at the bridge')
    }
    if(group==='arch'&&id==='gate'){
      assert.equal(info.close,6)
      assert(info.calls<=4&&info.triangles<32000)
      const key=id+'-'+autumn
      if(!fast)still.set(key,bytes)
      else assert(still.get(key).equals(bytes),'Gate trees changed during movement')
      if(autumn)assert.ok(!still.get(id+'-false').equals(bytes),'Right row lost its autumn palette')
    }
    if(group==='east'&&['eastApproach','eastScreens','eastSlabs','eastLane','eastBeds','eastNotch'].includes(id)){
      assert.equal(info.close,13)
      assert(info.calls<=3&&info.triangles<=13*2062)
      const key=id+'-'+autumn
      if(!fast)still.set(key,bytes)
      else assert(still.get(key).equals(bytes),'East saplings changed during a gesture at '+key)
    }
    if(group==='eight'){
      // Six new saplings and the four verge trees straddle x=0.
      // Planting.forest uses separate 476 m cells at rest and one
      // moving buffer. The two close draws and per-tree cost stay fixed.
      assert.equal(info.close,10)
      assert(info.calls<=(fast?3:4)&&info.triangles<=10*2062)
      assert(info.triangles>=10*2060)
      const key=id+'-'+autumn
      if(!fast)still.set(key,bytes)
      else assert(still.get(key).equals(bytes),'Eight crown changed at '+key)
    }
    if(group==='six'){
      const key=id+'-'+autumn
      assert(info.calls<=3&&info.triangles<=18558)
      if(!fast)still.set(key,bytes)
      else assert(still.get(key).equals(bytes),'Six crown changed at '+key)
    }
    if(group==='west'&&id==='westLane'){
      assert.equal(info.close,2)
      assert(info.calls<=3&&info.triangles<7300)
      if(!fast)still.set(autumn,bytes)
      else {
        assert(still.get(autumn).equals(bytes),'West trees changed on a gesture')
        if(!autumn){
          const far=await page.evaluate(p=>window.drawStand(p),{id,fast,autumn,weather,far:true})
          assert.equal(far.triangles,4)
          assert.equal(far.close,0)
          await writeFile('artifacts/'+tag+'-westLane-far-summer.png',Buffer.from(far.png,'base64'))
        }
      }
    }
    const name=[tag,id,fast?'fast':'full',autumn?'autumn':'summer'].join('-')
    await writeFile('artifacts/'+name+'.png',bytes)
    if(screen){
      if(['wingAutumn','wingFoyer'].includes(id)){
        assert.equal(info.close,1)
        assert(info.triangles<2400&&info.calls<=3)
      }
      const output=name.replace('-fast-','-screen-')
      await writeFile('artifacts/'+output+'.png',Buffer.from(screen,'base64'))
    }
    assert(info.calls>0&&info.triangles>0)
    if(info.meter){
      const {n,green,light}=info.meter
      console.log('view',name,n,green.toFixed(3),light.toFixed(2))
      assert(n>75000&&green>.68,'Summer leaves have lost their green tint or silhouette')
      if(!fast)still.set(id,light)
      else assert(Math.abs(still.get(id)-light)<7,'Summer leaves pop when moving')
    }
    console.log(name,info.count,info.close,info.calls,info.triangles,createHash('sha256').update(bytes).digest('hex'))
  }
  if(group==='avenue')await page.evaluate(()=>window.leaveAvenue())
  assert.equal(downloads,group==='avenue'?1:0)
  assert.deepEqual(errors,[])
}finally{await browser.close()}
