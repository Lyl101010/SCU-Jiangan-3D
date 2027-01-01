import assert from 'node:assert/strict'
import * as T from 'three'
import {Motion} from '../src/world/motion'
import {roadPaint} from '../src/world/roadPaint'
import {MovingFaces} from '../src/world/frustumRuns'
import {SampleCoverage} from '../src/world/sampleCoverage'
import {Materials,conditions} from '../src/world/materials'
import {thirdId} from '../src/core/eastThirdPlan'
import {seasonUniform} from '../src/world/foliage'
import {lighting} from '../src/world/skyPresets'
import {skies} from '../src/core/types'
import type {Surface} from '../src/model/api'
import {Batch,release} from '../src/model/batch'

function glassInputs(m:Materials,motion:Motion){
  for(const id of ['w599647565','w604436540','w604461376']){
    const b=new Batch(m)
    b.quad([0,0,0],[5,0,0],[5,4,0],[0,4,0],0x3a6c7b,'glass')
    b.box([4,2,-.2],[1,3,.05],0x4e6976,.42,'glass')
    b.quad([1,0,1],[2,0,1],[2,1,1],[1,1,1],0x385f70,'lit')
    // Qiming's brick faces use the paired vertex input with the
    // solid fragment variant, even without separate brick boxes.
    b.quad([1,0,2],[2,0,2],[2,1,2],[1,1,2],0x734532,'brick')
    const root=b.build(id),surface=root.getObjectByName('glass') as T.Mesh
    const boxes=root.getObjectByName('glass-instances') as T.InstancedMesh
    const material=surface.material,transform=boxes.instanceMatrix.array.slice()
    const colors=boxes.instanceColor!.array.slice(),vertices=surface.geometry.attributes.position.array.slice()
    let first:T.InstancedMesh|undefined
    for(const layer of [0,1,2,0]){
      root.traverse(o=>o.layers.set(layer))
      const joined=id!=='w604461376'&&layer!==1
      motion.set(root,true)
      assert.equal(surface.children.length,Number(joined))
      assert.equal(root.getObjectByName('lit')!.children.length,0)
      const brick=root.getObjectByName('brick') as T.Mesh
      const classroom=id==='w604436540'&&layer!==1
      assert.equal(brick.children.length,+classroom)
      if(classroom){
        assert.equal(brick.children[0].layers.mask,1<<layer)
        assert.equal(brick.material.fragmentShader,surface.material.fragmentShader)
        const fragment=brick.material.fragmentShader
        assert.match(fragment,/#ifndef TEACHING_SOLID\s*float classroomShiftAt/)
        assert.match(fragment,/#ifndef TEACHING_SOLID\s*if\(surface>1\.5\)/)
        assert.equal(surface.material.defines.TEACHING_SOLID,undefined)
        assert.deepEqual(brick.material.defines,{...surface.material.defines,TEACHING_SOLID:1})
        assert.equal(brick.material.uniforms.surface.value,1)
        assert.equal(surface.material.uniforms.surface.value,2)
      }
      if(id==='w604461376'&&layer!==1){
        assert.equal(surface.material.uniforms.squareTrees.value,m.squareMaps.squareTrees.value)
        assert.equal(surface.material.uniforms.squareField.value,m.squareMaps.squareField.value)
      }
      if(joined){
        const pane=surface.children[0]
        assert(pane instanceof T.InstancedMesh)
        first??=pane
        assert.equal(pane,first)
        assert.equal(pane.geometry,surface.geometry)
        assert.equal(pane.material,boxes.material)
        assert.equal(pane.layers.mask,1<<layer)
        assert.equal(surface.layers.mask,0)
        assert.equal(pane.count,1)
        assert.equal(pane.instanceColor!.getX(0),-1)
        assert.deepEqual([...pane.instanceMatrix.array],new T.Matrix4().elements)
      }
      motion.set(root,false)
      assert.equal(brick.children.length,0)
      assert.equal(brick.layers.mask,1<<layer)
      assert.equal(surface.material,material)
      assert.equal(boxes.material,material)
      assert.equal(surface.children.length,0)
      assert.equal(surface.layers.mask,1<<layer)
      assert.deepEqual(surface.geometry.attributes.position.array,vertices)
      assert.deepEqual(boxes.instanceMatrix.array,transform)
      assert.deepEqual(boxes.instanceColor!.array,colors)
    }
    let disposed=0
    first?.addEventListener('dispose',()=>disposed++)
    if(id==='w604436540')motion.set(root,true)
    release(root)
    assert.equal(disposed,Number(!!first))
  }
}

/** Use the real material routing. No need to load the decorative maps to
 * check which shader is selected, or to draw on a GPU in the build job. */
export function checkMotionLights(){
  const env=conditions()
  const blank=new T.Texture(),empty=()=>new T.DataTexture()
  const field=()=>({squareTrees:{value:new T.CanvasTexture(null!)},squareField:{value:new T.CanvasTexture(null!)}})
  const m=new Materials(env,blank,field,blank,empty,empty,empty,empty,
    {} as Materials['hall'],{} as Materials['libraryView'])
  m.texture=()=>blank
  // The software browser checks the painted parking map. These unit
  // checks compare the active inputs and do not create an HTML canvas.
  m.parking=()=>({cycleMask:{value:blank},cycleUV:{value:new T.Vector4()}}) as ReturnType<Materials['parking']>
  Object.defineProperty(m,'plazaMask',{value:blank})
  const motion=new Motion(m,env.sun.value)
  glassInputs(m,motion)
  {
    // The original stripe is just outside the view. Its guard band
    // reaches the right edge, and must not be culled by a centre test.
    const {stripes,marking}=roadPaint([[1.30,-.7,1.30,.7,0]])
    const mesh=new T.Mesh(stripes,marking),vp=new T.Matrix4()
    const clip=new MovingFaces(stripes),samples=new SampleCoverage()
    samples.prepare(vp,200,200,1)
    const view=new T.Frustum().setFromProjectionMatrix(vp)
    assert.ok(clip.select(view,samples))
    assert.equal(stripes.drawRange.count,6)
    clip.restore()
    assert.equal(stripes.drawRange.count,Infinity)
    let quick:T.Material|undefined,released=0
    for(let i=0;i<3;i++){
      motion.set(mesh,true)
      assert.notEqual(mesh.material,marking)
      assert.ok(mesh.material.transparent&&!mesh.material.depthWrite&&mesh.material.forceSinglePass)
      assert.equal(mesh.material.polygonOffsetFactor,marking.polygonOffsetFactor)
      if(!quick){
        quick=mesh.material
        quick.addEventListener('dispose',()=>released++)
      }
      motion.set(mesh,true)
      assert.equal(mesh.material,quick)
      motion.set(mesh,false)
      assert.equal(mesh.material,marking)
      assert.ok(!marking.transparent&&marking.depthWrite)
    }
    stripes.dispose()
    marking.dispose()
    assert.equal(released,1)
  }
  const root=new T.Group()
  const cases:[string,Surface,string][]=[
    ['east-entrance','metal','entryLight'],['w604461378','stone','labLights'],
    ['r9454823','paving','doorwayPool'],['r9454823','stone','doorwayPool'],
    ['r9454823','plaster','doorwayPool'],['r9454823','metal','doorwayPool'],
    ['market','metal','marketSpill'],
    ['homes-west','residenceTile','laneBounce'],['homes-west','plaster','laneBounce'],
    ['homes-east','wood','entranceSpill'],
    ['homes-west','metal','entranceSpill'],['homes-east','stone','entranceSpill'],
    ['w604433535','paving','entranceSpill'],['w599571305','metal','cafeLight'],
    ['w604436540','paving','hallBounce'],['w604461376','stone','officeLights'],
    ['long','lit','dawn*vec3(.94'],['long','foliage','bridgeLights'],['long','mosaic','bridgeLights'],
    ['w599647565','metal','doorSpill'],['','opal','night*vec3(2.35']
  ]
  // These also have a daylight treatment. Sharing the generic program
  // would drop the paving, metal glint, pier shadows or library courses.
  const always:[string,Surface,string][]=[
    ['west-court-8','metal','gateLights'],['west-court-8','mosaic','gateBounce(surfacePos,clouds,rain,'],
    ['w604436540','brick','rgb=classroomLight('],['w604436540','plaster','rgb=classroomLight('],
    ['w604436540','metal','rgb=classroomLight('],['w604436540','stone','rgb=classroomLight('],
    ['w604436540','glass','rgb=classroomLight('],['w604436540','facingPanel','return goldSheet('],
    ['w604436540','darkGlass','rgb=classroomLight('],['w604436540','lit','rgb=classroomLight('],
    ['east','stone','sun*=gateTransmission('],['east','brick','sun*=gateTransmission('],
    ['homes-east','foliage','rgb=bedLight('],['shore-quay','foliage','pavingTint*bankLight('],
    ['shore-quay','ashlar','pavingTint*bankLight('],
    ['shore-quay','paving','quayWalk('],['shore-quay','stone','quayWalk('],['shore-quay','metal','quayWalk('],
    ['homes-east','residenceTile','rgb=galleryFinish('],
    ['homes-east','towerScreen','rgb=galleryFinish('],
    ['homes-east','eastGlass','rgb=galleryPane('],
    [thirdId,'thirdGlass','rgb=streetWindow('],
    ['homes-east','eastPanel','texture2D(grating,serviceUV)'],
    ['long','paving','deckShade'],['long','metal','silverRail'],
    ['long','stone','pierLight'],['w599647565','stone','entryStone'],
    ['south','stone','dressedStone'],['south','metal','gateContact'],['south','glass','gatePane']
  ]
  const geo=new T.BoxGeometry()
  const item=(original:T.MeshStandardMaterial)=>{
    const mesh=new T.Mesh(geo,original)
    root.add(mesh)
    const shader=()=>{
      assert.ok(mesh.material instanceof T.ShaderMaterial)
      return mesh.material
    }
    return {mesh,original,shader}
  }
  const walls=[...cases,...always].map(([owner,key,fn])=>({...item(m.use(key,owner)),owner,key,fn}))
  assert.notEqual(m.use('foliage','homes-east'),m.use('foliage','jingxing'))
  assert.equal(m.use('foliage','plaza'),m.use('foliage','jingxing'))
  const basic=item(m.use('metal',''))
  const paving=item(m.floor('southPaving',-2))
  const court=item(m.floor('eastPaving',-5))
  const shared=[-5,-3,-2].map(n=>item(m.floor('paving',n)))
  const lab=item(m.floor('officePaving',-2))
  shared.push(item(m.floor('westBlock',-5)))
  const yard=item(m.floor('westYard',-5))
  const lane=item(m.floor('marketPaving'))
  const porch=item(m.floor('residencePaving',-5))
  const eight=item(m.floor('residencePaving',-5,'west-entry-8'))
  const turf=[item(m.floor('grass')),item(m.floor('grass',-1,'mapped-lawn'))]
  const hard=[paving,court,porch,eight,lab,yard,lane,...shared,item(m.floor('road',-4)),item(m.floor('knowledgePaving',-2))]
  const distant=motion.distant()
  assert.equal(distant.defines.DISTANT_BUILDINGS,1)
  assert.equal(distant.defines.GROUND_SURFACE,undefined)
  distant.dispose()
  let transitions=0
  for(const from of skies){
    const set=(weather:typeof skies[number])=>{
      env.night.value=lighting(weather,false).night
      env.dawn.value=+(weather==='dawn')
    }
    set(from)
    motion.set(root,true)
    for(const to of [from,...skies]){
      set(to)
      motion.lighting()
      const lit=to==='dusk'||to==='night'||to==='dawn'
      // Zero is a valid preprocessor value for paving. It must not
      // take the same path as an absent define on walls or glazing.
      for(const t of hard)assert.equal(t.shader().defines.GROUND_SURFACE,0)
      for(const t of turf)assert.equal(t.shader().defines.GROUND_SURFACE,-1)
      for(const t of [basic,...walls])assert.equal(t.shader().defines.GROUND_SURFACE,undefined)
      const generic=basic.shader()
      const apron=paving.shader()
      assert.ok(apron.fragmentShader.includes('rgb=southApron('))
      assert.ok(apron.fragmentShader.includes('rgb=southFinish('))
      assert.equal(apron.uniforms.gateGrain,undefined)
      assert.equal(apron.uniforms.entryMap.value,paving.original.map)
      for(const t of [court,porch,eight,lab,yard,lane,...shared]){
        const stone=t.shader()
        assert.equal(stone.uniforms.entryMap.value,t.original.map)
        assert.equal(stone.uniforms.entryUV.value,t.original.map!.matrix)
        assert.equal(stone.defines?.PAVING_COORDS,1)
        assert.ok(stone.vertexShader.includes('pavingUV=uv;'))
      }
      assert.notEqual(eight.original,porch.original)
      assert.equal(eight.original.map,porch.original.map)
      const pavingShader=eight.shader().fragmentShader
      assert.ok(eight.shader().lights)
      assert.ok(eight.shader().uniforms.directionalShadowMap)
      assert.equal(eight.shader().defines.FACADE_SHADOW,1)
      assert.equal(eight.shader().defines.WEST_APRON,1)
      assert.equal(porch.shader().defines.WEST_APRON,undefined)
      const entry=pavingShader.indexOf('eightSky(eighthPoint(surfacePos))*groundTint')
      // groundTint is local to the horizontal-surface branch.
      assert.ok(entry>pavingShader.indexOf('vec3 groundTint=')&&entry<pavingShader.indexOf('vec2 surfaceUV=pavingUV;'))
      assert.ok(!porch.shader().fragmentShader.includes('eightSky(eighthPoint(surfacePos))'))
      for(const t of [yard,lane,eight]){
        assert.equal(t.shader().defines.EAST_PAVING,1)
        assert.equal(t.shader().defines.ACES_RESPONSE,1)
        assert.equal(t.shader().uniforms.groundNoise.value,m.noise)
      }
      assert.equal(lane.shader().defines.SHOP_PAVING,1)
      assert.equal(lane.shader().defines.FACADE_SHADOW,1)
      assert.ok(lane.shader().fragmentShader.includes('sun*=arcadeSun('))
      assert.ok(lane.shader().lights)
      assert.ok(lane.shader().uniforms.directionalShadowMatrix&&lane.shader().uniforms.directionalShadowMap)
      assert.ok(lane.shader().fragmentShader.includes('vec3 marketStone('))
      assert.ok(yard.shader().fragmentShader.includes('rgb*=westSeatShade('))
      const floor=lab.shader()
      assert.equal(floor.defines?.OFFICE_PAVING,1)
      assert.equal(floor.defines?.ACES_RESPONSE,1)
      assert.ok(floor.fragmentShader.includes('vec4 labPavers('))
      assert.equal(floor.uniforms.groundNoise.value,m.noise)
      for(const tile of shared){
        const material=tile.shader()
        assert.deepEqual(material.defines,court.shader().defines)
        assert.equal(material.fragmentShader,court.shader().fragmentShader)
        assert.equal(material.vertexShader,court.shader().vertexShader)
        assert.equal(material.uniforms.groundNoise.value,m.noise)
      }
      assert.equal(court.shader().defines?.EAST_PAVING,1)
      assert.equal(court.shader().defines?.ACES_RESPONSE,1)
      const before=walls.map(w=>w.shader().version)
      for(const [i,{owner,key,shader,fn}] of walls.entries()){
        const mat=shader()
        if(owner==='homes-east'&&(key==='residenceTile'||key==='towerScreen'))assert.equal(mat.uniforms.ceramic.value,blank)
        if(owner==='homes-east'&&key==='foliage'){
          assert.equal(mat.uniforms.leafMap.value,blank)
          assert.ok(mat.vertexShader.includes('serviceUV=uv;'))
        }
        if(owner==='shore-quay'){
          assert.equal(mat.defines.SURFACE_NORMAL,1)
          assert.equal(mat.uniforms.quayRails,m.rails)
          const frag=mat.fragmentShader,depth=frag.indexOf('#include <shadowmap_pars_fragment>')
          assert.ok(depth>=0&&frag.indexOf('vec3 quayWalk(')>depth)
          assert.equal(mat.uniforms.quayPart.value,key==='metal'?2:key==='paving'||key==='stone'?1:0)
          assert.ok(mat.fragmentShader.includes('quayPart==2?vec3(1.):texture2D'))
          assert.equal(mat.uniforms.quayMasonry.value,key==='ashlar')
          assert.equal(mat.fragmentShader,walls.find(w=>w.owner===owner&&w.key==='foliage')!.shader().fragmentShader)
          assert.ok(mat.fragmentShader.includes('stoneExposure(p,sunDirection,late,warm)'))
          assert.equal(mat.uniforms.entryMap.value,blank)
          assert.equal(mat.defines.PAVING_COORDS,1)
          assert.equal(mat.defines.ACES_RESPONSE,1)
          assert.equal(mat.fragmentShader.includes('quayLights(surfacePos)'),lit)
        }
        if(key==='eastPanel'){
          assert.equal(mat.uniforms.grating.value,blank)
          assert.ok(mat.vertexShader.includes('serviceUV=uv;'))
        }
        const label=owner+'/'+key+' '+from+' to '+to
        if(owner==='shore-quay'||owner==='w604436540'&&fn==='rgb=classroomLight('||
           owner==='homes-east'&&(key==='stone'||key==='residenceTile'||key==='towerScreen')){
          assert.ok(mat.lights&&mat.defines.FACADE_SHADOW===1,label)
          assert.ok(mat.uniforms.directionalShadowMatrix&&mat.uniforms.directionalShadowMap,label)
          assert.ok(mat.vertexShader.includes('validDepth=step('),label)
          assert.ok(mat.fragmentShader.includes('getShadow(directionalShadowMap[0]'),label)
        }else assert.ok(!mat.lights&&!mat.defines.FACADE_SHADOW,label)
        if(i>=cases.length||lit)assert.ok(mat.fragmentShader.includes(fn),label)
        else if(owner==='homes-east'&&key==='stone'){
          assert.ok(mat.fragmentShader.includes('rgb=roughFace(surfacePos,panel,sun)'),label)
          assert.ok(!mat.fragmentShader.includes(fn),label)
          assert.equal(mat.uniforms.facingStone.value,blank)
          assert.equal(mat.defines.ACES_RESPONSE,1)
          assert.ok(mat.vertexShader.includes('serviceUV=uv;'))
        }else {
          assert.equal(mat.fragmentShader,generic.fragmentShader,label)
          assert.equal(mat.vertexShader,generic.vertexShader,label)
          assert.deepEqual(mat.defines,generic.defines,label)
        }
        if(owner==='w604436540'&&fn==='rgb=classroomLight('){
          const window=key==='glass'||key==='lit'||key==='darkGlass'
          const fixture=key==='stone'||key==='metal'
          assert.equal(mat.defines.TEACHING_GLASS,1,label)
          assert.equal(mat.defines.PAVING_COORDS,1,label)
          assert.equal(mat.uniforms.schoolWall.value,!window&&!fixture,label)
          assert.ok(mat.fragmentShader.includes('!facadeDepth())sun*=bayExposure('),label)
          if(!window&&!fixture){
            assert.equal(mat.uniforms.entryMap.value,m.use(key,owner).map,label)
            assert.equal(mat.uniforms.entryUV.value,mat.uniforms.entryMap.value.matrix,label)
          }
          assert.equal(mat.uniforms.surface.value>1.5,window,label)
          assert.equal(mat.defines.TEACHING_SOLID,window?undefined:1,label)
          if(!window)assert.equal(mat.uniforms.surface.value,1,label)
          assert.ok(mat.fragmentShader.includes('const float surface=1.;'),label)
          assert.ok(mat.fragmentShader.includes('const bool schoolWall=false;'),label)
          assert.equal(mat.fragmentShader.split('rgb=classroomLight(').length,2,label)
          assert.ok(mat.fragmentShader.includes('step(1.5,surface),!schoolWall)'),label)
          assert.ok(mat.fragmentShader.includes('return shadeBelowHall(rgb,p,daylight,morning,toBank,moving)'),label)
          assert.ok(mat.fragmentShader.includes('shelteredSupport(teachingPoint(surfacePos)))sun=0.'),label)
          assert.ok(mat.fragmentShader.includes('return dawnSupport('),label)
          assert.ok(mat.fragmentShader.includes('vec3 lobby='),label)
          assert.ok(mat.fragmentShader.includes('reflectedRay,sunDirection,night,clouds,twilight,dawn,afternoon,golden)'),label)
          assert.equal(mat.uniforms.golden,env.golden)
          assert.equal(mat.uniforms.twilight,env.twilight)
          assert.equal(mat.fragmentShader.includes('teachingFixture(surfacePos)'),fixture&&lit,label)
          if(!lit||!fixture){
            const glazing=walls.find(v=>v.owner===owner&&v.key==='glass')!.shader()
            assert.equal(mat.fragmentShader,glazing.fragmentShader,label)
            assert.equal(mat.vertexShader,glazing.vertexShader,label)
            const expected=window?glazing.defines:{...glazing.defines,TEACHING_SOLID:1}
            assert.deepEqual(mat.defines,expected,label)
          }
        }
        if(owner==='w604436540'&&key==='facingPanel'){
          assert.ok(mat.fragmentShader.includes('return hallCheek(rgb,p,sunVector'),label)
          assert.ok(mat.fragmentShader.includes('if(isHallCheek(p))sun*=hallExposure(p,sunDirection);'),label)
          assert.equal(mat.uniforms.sunDirection.value,env.sun.value)
        }
        if(owner==='south'){
          assert.ok(!mat.fragmentShader.includes('rgb=southApron('),label)
          assert.equal(mat.uniforms.gateGrain?.value,key==='stone'?m.noise:undefined,label)
          assert.equal(mat.fragmentShader.includes('dressedStone'),key==='stone',label)
        }
        if(owner==='east')assert.equal(mat.uniforms.archMap.value,blank)
        if(key==='thirdGlass'){
          assert.equal(mat.uniforms.autumn,env.autumn)
          // Grass and glazing are compiled in one shader while walking.
          assert.ok(mat.fragmentShader.includes(seasonUniform))
          assert.doesNotMatch(mat.fragmentShader.replaceAll(seasonUniform,''),/uniform\s+float\s+autumn\b/)
        }
        assert.equal(mat.uniforms.night,env.night)
        assert.equal(mat.uniforms.dawn,env.dawn)
      }
      motion.lighting()
      assert.deepEqual(walls.map(w=>w.shader().version),before)
      transitions++
    }
    motion.set(root,false)
    for(const {mesh,original} of [...walls,basic,...hard,...turf])assert.equal(mesh.material,original)
  }
  geo.dispose()
  console.log('Movement lighting',cases.length,'lamp variants,',always.length,'daytime treatments,',transitions,'states')
}
