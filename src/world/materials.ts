import {stairStone} from './stairStone'
import {canalPrint} from './canalPrint'
import {artPrint} from './artPrint'
import {artLeaves} from './artLeaves'
import {artLight} from './artLight'
import {artPaving} from './artPaving'
import {artStone} from './artStone'
import {artGlass} from './artGlass'
import {labGlass} from './labGlass'
import * as T from 'three'
import {toneOnEveryTarget} from './targetTone'
import {stripPitch,stripTiles,stripWidth} from '../model/plazaStrips'
import {DriveLight,islandRoad} from './islandRoad'
import {trackSurface} from './trackSurface'
import {CrownShade,crownOcclusion} from './crownShade'
import { shopVertex,shopWindow,shopSpill,shopFloor } from './marketLight'
import {marketYaw} from '../model/marketLane'
import {folioMap} from './canalPages'
import {graniteLight,potLight} from './canalLight'
import {riverStone,riverPost} from './riverLight'
import {hillPaving,hillRock,frondVertex,frondMotion,frondLight,palmBark} from './hillLight'
import {whiteLight,whiteStone} from './whiteLight'
import { labLight } from './labLight'
import {porchLight,porchFinish} from './entryShade'
import {archCourses,archFloor,archGround,archShade,granite,courseSpan} from './archPaving'
import { drawBricks,repeatSpan } from './labPaving'
import { qizhiYaw } from '../model/qizhiPlan'
import {alignWest,squarePavers,yardShade} from './westPaving'
import { painted } from './painted'
import {labFinish} from './labApron'
import {labRoof} from './labRoof'
import type {Polygon} from '../core/types'
import { plazaTexture } from './youthPaving'
import { diningAxes,diningFresnel,diningPane,diningRoom,diningSpill } from './diningLight'
import { officeOrigin,officeYaw } from '../model/mingyuanPlaza'
import {southGlass,southLight,basinStone,gateMineral} from './southLight'
import { southOrigin,southYaw } from '../model/southGatePlan'
import { officeGlass,officeLocal,officeSpill,type officeMaps } from './mingyuanLight'
import {foldVarying,louvreFinish} from './louvreFinish'
import {bridgeFinish,finishVarying} from './linkFinish'
import {serviceGlass,serviceGrille,serviceVarying} from './serviceGlass'
import {westGlass,westVarying} from './westGlass'
import {eastGlass,eastVarying} from './eastGlass'
import {thirdGlass} from './thirdGlass'
import {eastGranite,eastSpan,residenceGrid} from './eastSlabs'
import {galleryTiles,sixPanels,gallerySpan,galleryLight,galleryBeam,galleryHedge} from './eastFinish'
import {wingInside,wingReturn} from './wingGlazing'
import {hallReflection,hallPane,hallInside} from './hallGlazing'
import {rowRoots} from './returnGlass'
import {soil,sunlitBed} from './avenueBed'
import {fixtureLights} from './pathLamp'
import {avenueStone,clearSky} from './avenueLight'
import {linkPane} from './linkGlass'
import {roofGlass} from './wingLight'
import { teachingFrame,teachingGlass,teachingRoof,teachingSpill,rearPanels,classroomShade } from './qimingLight'
import { arenaFrame,arenaGlazing,arenaMetal,arenaGround } from './arenaLight'
import { poolFrame,poolGlazing,poolMaterials,poolApron } from './swimLight'
import { yimingCoverage,yimingLight } from './yimingLight'
import { foyerGlass,foyerSpill } from './foyerLight'
import { gateLight,laneWalls,laneFloor } from './westLight'
import { portalFrame,portalSurface } from './gateMasonry'
import {gateTreeLight} from './archCanopy'
import { labVerge, lawnColour, turfColour } from './foliage'
import { hedgeLeaf } from './hedgeLeaf'
import { contactLight,contactLimit } from './contact'
import {RootShade,rootLight} from './rootShade'
import { cycleMap,cycleShade } from './cycleShade'
import { meadowLight } from './meadowLight'
import { quayStone,quaySun,stoneSpan } from './quayStone'
import { terraceLight } from './terraceLight'
import { WetPaving } from './reflections'
import { libraryBays,libraryGlazing,libraryMasonry } from './libraryLight'
import {District,districtLight,districtSun} from './district'
import type {LibraryView} from './libraryView'
import {entryFinish,researchGlass,type ResearchViews} from './researchGlass'
import type {HallView} from './hallView'
import {bridgeSun} from './bridgeSun'
import {landingFinish,smallPitch,plazaAngle} from './landingFinish'
import { daylight,deckIllumination,bridgeSteel,bridgeConcrete,entranceLight,libraryFrame } from './twilight'
import { seeded } from '../core/geometry'
import { resource } from '../core/resources'
import type { Surface } from '../model/api'

export interface Conditions {
  sun:{value:T.Vector3}
  groundBeam:{value:T.Color}
  groundSky:{value:T.Color}
  wallSky:{value:T.Color}
  edgeBulb:{value:T.Vector3}
  mounts:{value:T.Vector4[]}
  mountCount:{value:number}
  autumn:{value:number}
  dawn:{value:number}
  afternoon:{value:number}
  golden:{value:number}
  twilight:{value:number}
  night: {value:number}
  clouds: {value:number}
  rain: {value:number}
  clock: {value:number}
}
export function conditions():Conditions {
  return {sun:{value:daylight.clone()},groundBeam:{value:new T.Color()},groundSky:{value:new T.Color()},wallSky:{value:new T.Color()},edgeBulb:{value:new T.Vector3()},
    mounts:{value:Array.from({length:contactLimit},()=>new T.Vector4())},mountCount:{value:0},autumn:{value:0},dawn:{value:0},afternoon:{value:0},golden:{value:0},twilight:{value:0},night:{value:0},clouds:{value:0},rain:{value:0},clock:{value:0}}
}
export function repeatTexture(size:number, repeat:number, draw:(ctx:CanvasRenderingContext2D,n:number)=>void, color=true) {
  const tex=painted(size,draw)
  tex.wrapS=tex.wrapT=T.RepeatWrapping
  tex.repeat.setScalar(repeat)
  if(color)tex.colorSpace=T.SRGBColorSpace
  tex.anisotropy=4
  return tex
}
export function noiseTexture() {
  const n=256, rng=seeded(26982)
  const arr=new Uint8Array(n*n*4)
  for (let i=0;i<arr.length;i++)arr[i]=rng()*256
  const t=new T.DataTexture(arr,n,n)
  t.wrapS=t.wrapT=T.RepeatWrapping
  t.magFilter=T.LinearFilter
  t.minFilter=T.LinearMipmapLinearFilter
  t.generateMipmaps=true
  t.needsUpdate=true
  return t
}
type Fabric = 'westBlock'|'westYard'|Pattern
type Pattern = 'archPaving'|'southPaving'|'labPaving'|'youthPaving'|'arenaPaving'|'swimPaving'|'knowledgePaving'|'inlayPaving'|'gateAshlar'|'ashlar'|'artStone'|'facingPanel'|'officePaving'|'courtVent'|'fanPanel'|'eastPanel'|'towerScreen'|'galleryTile'|'eastPaving'|'residenceTile'|'residencePaving'|'courtPaving'|'marketPaving'|'stone'|'paving'|'mosaic'|'brick'|'road'|'grass'|'plaster'|'roof'|'asphalt'|'wood'
function surfaceMap(fabric:Pattern):T.Texture {
  const rng=seeded(9432+fabric.length)
  const grass=fabric==='grass',road=fabric==='road'||fabric==='asphalt',wood=fabric==='wood'
  if(fabric==='youthPaving')return plazaTexture()
  const sizes:Record<Pattern,number>={archPaving:courseSpan,southPaving:5.64,labPaving:repeatSpan,youthPaving:11.08,arenaPaving:48*.566,swimPaving:9.6,knowledgePaving:16*smallPitch,inlayPaving:stripTiles*stripPitch,gateAshlar:4.68,ashlar:4.16,artStone:3.84,facingPanel:5.28,officePaving:5.2,courtVent:1,fanPanel:.84,eastPanel:1,towerScreen:gallerySpan,galleryTile:gallerySpan,eastPaving:eastSpan,residenceTile:2.16,residencePaving:residenceGrid.span,courtPaving:3.84,marketPaving:4,grass:7,mosaic:2.482,road:4,asphalt:5,stone:4,plaster:3,roof:7,wood:3,paving:5,brick:2.24}
  if(fabric==='archPaving'){
    const tex=repeatTexture(512,1/sizes.archPaving,granite)
    archCourses(tex)
    return tex
  }
  if(fabric==='labPaving'){
    const tex=repeatTexture(512,1/sizes.labPaving,drawBricks)
    tex.rotation=-qizhiYaw
    return tex
  }
  if(fabric==='courtVent'){
    // The left half is a cabinet, the right half a repeated vertical
    // louvre bank. Keep a border for mipmaps along both atlas cells.
    return repeatTexture(512,1,c=>{
      const casing=c.createLinearGradient(0,0,0,512)
      casing.addColorStop(0,'#fbfaf6')
      casing.addColorStop(.7,'#e4e7e6')
      casing.addColorStop(1,'#bebfba')
      c.fillStyle=casing
      c.fillRect(0,0,256,512)
      c.strokeStyle='#9d9f99';c.lineWidth=2
      c.strokeRect(12,12,231,488)
      for(const x of [26,98,170]){
        c.fillStyle='#151d22'
        c.fillRect(x,79,57,395)
        for(let y=81;y<474;y+=8){
          c.fillStyle='#45525a';c.fillRect(x,y,57,3)
          c.fillStyle='#b1b4af';c.fillRect(x,y,57,1)
        }
        for(const off of [8,28,48]){
          c.fillStyle='#889190';c.fillRect(x+off,79,1.6,395)
        }
      }
      c.fillStyle='#456886';c.fillRect(177,39,52,18)
      c.fillStyle='#aeb8b7';c.fillRect(29,32,47,12)
      c.fillRect(29,49,47,4)
      c.fillStyle='#303933'
      for(const x of [21,235])for(const y of [21,490])c.fillRect(x-2,y-2,4,4)
      c.fillStyle='#717778';c.fillRect(256,0,256,512)
      for(let y=0;y<512;y+=8){
        c.fillStyle='#a9afae';c.fillRect(256,y,256,5)
        c.fillStyle='#d3d4d0';c.fillRect(256,y,256,1.8)
        c.fillStyle='#51595d';c.fillRect(256,y+6,256,2)
      }
    })
  }
  if(fabric==='eastPaving')return repeatTexture(512,1/eastSpan,eastGranite)
  if(fabric==='towerScreen')return repeatTexture(256,1/gallerySpan,sixPanels)
  if(fabric==='galleryTile')return repeatTexture(512,1/gallerySpan,galleryTiles)
  if(fabric==='eastPanel'){
    // SCU 12556, ground photo. The bottom dark line is the lower lip.
    // Work in millimetres so the 2 × 4 holes stay round on the façade.
    return repeatTexture(128,1,(c,n)=>{
      c.scale(n/484,n/1216)
      const paint=c.createLinearGradient(0,0,0,1216)
      paint.addColorStop(0,'#ded6d4');paint.addColorStop(.12,'#f7f4f2')
      paint.addColorStop(.84,'#fefcf8');paint.addColorStop(1,'#eadeda')
      c.fillStyle=paint;c.fillRect(0,0,484,1216)
      const disc=(x:number,y:number,r:number,col:string)=>{
        c.beginPath();c.arc(x,y,r,0,2*Math.PI);c.fillStyle=col;c.fill()
      }
      for(const x of [119,365])for(const y of [182,466,750,1034]){
        disc(x,y+4,44,'#fffdf8')
        disc(x,y,41,'#956f63')
        disc(x,y-4,36,'#362a2c')
        disc(x,y-9,29,'#211d22')
      }
      c.fillStyle='#8e7770';c.fillRect(0,1205,484,11)
    })
  }
  if(fabric==='fanPanel'){
    // One face of the 84 x 53 cm outdoor unit. Draw in millimetres so
    // the rim and grille stay circular on a non-square face.
    const tex=repeatTexture(256,1,(c,n)=>{
      c.scale(n/840,n/530)
      const enamel=c.createLinearGradient(0,0,0,530)
      enamel.addColorStop(0,'#fffefa');enamel.addColorStop(1,'#e4e4df')
      c.fillStyle=enamel;c.fillRect(0,0,840,530)
      c.lineWidth=5;c.strokeStyle='#aaa9a2';c.strokeRect(8,8,824,514)
      c.fillStyle='#999994';c.fillRect(578,0,5,530)
      c.fillStyle='#a8bdc3';c.fillRect(625,68,145,54)
      c.fillStyle='#d4d4ce'
      for(let i=0;i<4;i++)c.fillRect(625,285+i*22,118,9)
      const disc=(x:number,y:number,r:number,color:string)=>{
        c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=color;c.fill()
      }
      for(const x of [25,562,812])for(const y of [25,505])disc(x,y,7,'#777875')
      c.translate(306,265)
      disc(0,0,233,'#b5b6b4')
      disc(0,0,225,'#eff0ee')
      disc(0,0,214,'#31363a')
      for(let i=0;i<5;i++){
        c.rotate(2*Math.PI/5)
        c.beginPath();c.moveTo(-17,1)
        c.bezierCurveTo(-54,-45,-111,-168,-73,-184)
        c.bezierCurveTo(51,-233,84,-109,24,0)
        c.closePath();c.fillStyle='#575e61';c.fill()
      }
      disc(0,0,45,'#45494d')
      c.strokeStyle='#c0c4c1';c.lineWidth=6
      for(let i=-9;i<=9;i++){
        const y=i*22,w=Math.sqrt(215*215-y*y)
        c.beginPath();c.moveTo(-w,y);c.lineTo(w,y);c.stroke()
      }
      c.fillStyle='#b4baba';c.fillRect(-6,-216,12,432)
      disc(0,0,35,'#888d8e')
      disc(0,0,27,'#b5b7b4')
    })
    tex.repeat.set(1/.84,1/.53)
    return tex
  }
  if(fabric==='arenaPaving'){
    // The plaza tiles step back by one course for each column away
    // from the central joint. One texture covers both sides of the V.
    const width=sizes.arenaPaving,depth=48*.608
    const tex=repeatTexture(1024,1/width,(ctx,n)=>{
      const w=n/48
      ctx.fillStyle='#827972'
      ctx.fillRect(0,0,n,n)
      for(let i=0;i<48;i++)for(let j=0;j<48;j++){
        const dark=(i-j)%12===0
        const g=Math.round((dark?108:194)+rng()*12-6)
        const r=g+(dark?5:9),b=g-(dark?4:10)
        ctx.fillStyle='rgb('+r+','+g+','+b+')'
        ctx.fillRect(i*w+.17,j*w+.17,w-.34,w-.34)
        ctx.fillStyle='rgba(60,48,38,.134)'
        ctx.fillRect(i*w,j*w+.45,w,.63)
      }
      const img=ctx.getImageData(0,0,n,n)
      for(let k=0;k<img.data.length;k+=4){
        const shift=19*(rng()+rng()-1)-(rng()<.042?32*rng():0)
        for(let j=0;j<3;j++)img.data[k+j]+=shift
      }
      ctx.putImageData(img,0,0)
    })
    tex.wrapS=T.MirroredRepeatWrapping
    const s=Math.sin(-2.43728),c=Math.cos(-2.43728)
    tex.rotation=2.43728
    tex.repeat.y=1/depth
    tex.offset.set((.14-424.1457*c-93.3143*s)/width%2,(93.3143*c-424.1457*s-59.69)/depth%1)
    return tex
  }
  if(fabric==='swimPaving'){
    const scale=sizes.swimPaving
    const tex=repeatTexture(512,1/scale,(ctx,n)=>{
      const w=n/3
      ctx.fillStyle='#8f8b81'
      ctx.fillRect(0,0,n,n)
      for(let i=0;i<3;i++)for(let j=0;j<3;j++){
        const value=Math.round(209+12*rng())
        ctx.fillStyle='rgb('+(value+3)+','+value+','+(value-8)+')'
        ctx.fillRect(i*w+.57,j*w+.57,w-1.14,w-1.14)
        ctx.fillStyle='rgba(62,49,45,.093)'
        ctx.fillRect(i*w,j*w+.94,w,1.46)
        ctx.fillRect(i*w+.94,j*w,1.46,w)
      }
      const image=ctx.getImageData(0,0,n,n)
      for(let k=0;k<image.data.length;k+=4){
        const v=26*(rng()+rng()-1)-(rng()<.055?36*rng():0)
        for(let j=0;j<3;j++)image.data[k+j]+=v
      }
      ctx.putImageData(image,0,0)
    })
    const s=Math.sin(-.938),c=Math.cos(-.938)
    tex.rotation=.938
    tex.offset.set((-178.39*s-507.2*c-1.77)/scale%1,(-507.2*s+178.39*c-33.86)/scale%1)
    return tex
  }
  if(fabric==='inlayPaving'){
    // One procedural tile covers eight courses in each direction. Let
    // texture filtering average out the mortar as the camera rises.
    const tex=repeatTexture(256,1/sizes.inlayPaving,(ctx,n)=>{
      const w=n/stripTiles
      ctx.fillStyle='#616567'
      ctx.fillRect(0,0,n,n)
      for(let j=0;j<stripTiles;j++)for(let i=0;i<stripTiles;i++){
        const x=i*w,y=j*w,lum=Math.round(16*(rng()-.5))
        const r=167+lum,g=178+lum,b=181+lum
        ctx.fillStyle='rgb('+(r+15)+','+(g+15)+','+(b+16)+')'
        ctx.fillRect(x+.41,y,w-.95,w)
        ctx.fillStyle='rgb('+r+','+g+','+b+')'
        ctx.fillRect(x+.87,y,w-1.47,w)
      }
      const p=ctx.getImageData(0,0,n,n)
      for(let i=0;i<p.data.length;i+=4){
        const grain=(rng()-.5)*24
        for(let c=0;c<3;c++)p.data[i+c]+=grain
      }
      ctx.putImageData(p,0,0)
    })
    tex.repeat.y=1/(stripTiles*stripWidth)
    return tex
  }
  if(fabric==='knowledgePaving'){
    // Match the small-brick base to the analytical joints from SCU 34851.
    // The larger slabs and the twin stone strips have their own finishes.
    const tex=repeatTexture(512,1/sizes.knowledgePaving,(ctx,n)=>{
      const w=n/16
      ctx.fillStyle='#625449'
      ctx.fillRect(0,0,n,n)
      for(let j=0;j<16;j++)for(let i=0;i<16;i++){
        const x=i*w,y=j*w
        const warmth=Math.floor((rng()-.5)*13)
        const lum=Math.floor((rng()-.5)*17+3*Math.cos(i*.9-j*.466))
        const r=136+lum+warmth,g=114+lum,b=96+lum-warmth
        ctx.fillStyle='rgb('+(r+21)+','+(g+20)+','+(b+16)+')'
        ctx.fillRect(x+.72,y+.72,w-1.26,w-1.26)
        ctx.fillStyle='rgb('+r+','+g+','+b+')'
        ctx.fillRect(x+1.48,y+1.48,w-2.29,w-2.29)
      }
      const px=ctx.getImageData(0,0,n,n)
      for(let i=0;i<px.data.length;i+=4){
        const v=(rng()-.5)*28
        for(let j=i;j<i+3;j++)px.data[j]+=v
      }
      ctx.putImageData(px,0,0)
    })
    tex.rotation=plazaAngle
    return tex
  }
  if(fabric==='gateAshlar'){
    // Staining is darkest by the joints of the off-white square blocks.
    return repeatTexture(512,1/sizes.gateAshlar,(ctx,n)=>{
      ctx.fillStyle='#ae9b8a'
      ctx.fillRect(0,0,n,n)
      const w=n/8
      for(let j=0;j<8;j++)for(let i=0;i<8;i++){
        const x=i*w,y=j*w,l=Math.floor(229+rng()*26)
        ctx.fillStyle='rgb('+l+','+(l-3)+','+(l-7)+')'
        ctx.fillRect(x+.88,y+.88,w-1.76,w-1.76)
        const gradient=ctx.createLinearGradient(0,y,0,y+w)
        gradient.addColorStop(0,'rgba(81,64,48,.25)')
        gradient.addColorStop(.09,'rgba(110,90,58,.04)')
        gradient.addColorStop(.61,'rgba(255,255,250,.12)')
        gradient.addColorStop(1,'rgba(99,72,51,.14)')
        ctx.fillStyle=gradient
        ctx.fillRect(x+.88,y+.88,w-1.76,w-1.76)
        ctx.lineWidth=2.42
        ctx.strokeStyle='rgba(142,122,98,.19)'
        ctx.strokeRect(x+2,y+2,w-4,w-4)
      }
    })
  }
  if(fabric==='artStone')return repeatTexture(512,1/sizes.artStone,(ctx,n)=>artStone(ctx,n,rng))
  if(fabric==='ashlar'){
    // Irregular courses of light and dark stone in the retaining wall.
    // Staggered joints and soft staining survive the oblique mip levels.
    return repeatTexture(512,1/sizes.ashlar,(ctx,n)=>{
      ctx.fillStyle='#6d6963'
      ctx.fillRect(0,0,n,n)
      const w=n/8,h=n/16
      for(let j=0;j<16;j++)for(let i=0;i<8;i++){
        const x=i*w+(j%2)*w*.5,y=j*h
        const l=Math.floor(187+rng()*63)
        const v=Math.floor(l*(.85+.13*rng()))
        const gradient=ctx.createLinearGradient(0,y,0,y+h)
        gradient.addColorStop(0,'#f5eee7')
        gradient.addColorStop(.08,'rgb('+l+','+l+','+l+')')
        gradient.addColorStop(.89,'rgb('+v+','+v+','+v+')')
        gradient.addColorStop(1,'#928d82')
        ctx.fillStyle=gradient
        ctx.fillRect(x+1,y+1,w-2.1,h-1.8)
        if(x+w>n)ctx.fillRect(x+1-n,y+1,w-2.1,h-1.8)
      }
      const px=ctx.getImageData(0,0,n,n)
      for(let y=0;y<n;y++)for(let x=0;x<n;x++){
        const i=(y*n+x)*4,t=x*(Math.PI*2/n)
        const stain=Math.max(0,Math.cos(5*t)+.44*Math.cos(16*t)+.28*Math.sin(23*t)-.44)
        const tint=(rng()-.5)*37-stain*(18+12*Math.cos(y*Math.PI*2/n))
        for(let k=i;k<i+3;k++)px.data[k]+=tint
      }
      ctx.putImageData(px,0,0)
    })
  }
  if(fabric==='facingPanel'){
    // Thin folded seams between pale, satin-finished metal panels.
    // Mip filtering keeps the hairlines from flashing on oblique views.
    return repeatTexture(512,1/sizes.facingPanel,(ctx,n)=>{
      ctx.fillStyle='#afa99b'
      ctx.fillRect(0,0,n,n)
      for(let j=0;j<8;j++)for(let i=0;i<4;i++){
        const x=n*i/4,y=n*j/8
        const tone=243+Math.floor(10*rng())
        ctx.fillStyle='rgb('+tone+','+tone+','+(tone-2)+')'
        ctx.fillRect(x+.96,y+.88,n/4-1.44,n/8-1.48)
        ctx.fillStyle='rgba(255,255,255,.48)'
        ctx.fillRect(x+2,y+1.18,n/4-3,1.16)
        ctx.fillStyle='rgba(161,153,133,.23)'
        ctx.fillRect(x+1,y+n/8-1.78,n/4-2,.99)
      }
    })
  }
  if(fabric==='residenceTile'){
    // The green and apricot wing walls have little square ceramic tiles.
    // Keep grout shallow so the facade reads as a continuous wall at range.
    return repeatTexture(512,1/sizes.residenceTile,(ctx,n)=>{
      ctx.fillStyle='#dbd9d3'
      ctx.fillRect(0,0,n,n)
      const w=n/28
      for(let j=0;j<28;j++)for(let i=0;i<28;i++){
        const lum=Math.round(243+12*rng())
        ctx.fillStyle='rgb('+lum+','+lum+','+(lum-2)+')'
        ctx.fillRect(i*w+.41,j*w+.42,w-.82,w-.84)
        ctx.fillStyle='rgba(64,62,44,.16)'
        ctx.fillRect(i*w,j*w,w,.57)
        ctx.fillRect(i*w,j*w,.52,w)
      }
    })
  }
  if(fabric==='residencePaving'){
    // Alternating lengths of cool grey pavers. Each short edge is about
    // 13 cm wide, using the size of the visible post and plaque as a guide.
    const tex=repeatTexture(512,1/sizes.residencePaving,(ctx,n)=>{
      ctx.fillStyle='#7b776e'
      ctx.fillRect(0,0,n,n)
      const {columns,rows}=residenceGrid
      const w=n/columns,h=n/rows
      for(let i=0;i<columns;i++)for(let j=0;j<=rows;j++){
        const x=i*w,y=(j-(i%2)*.5)*h
        const value=Math.floor(182+rng()*37)
        ctx.fillStyle='rgb('+value+','+(value-5)+','+(value-11)+')'
        ctx.fillRect(x+.86,y+.87,w-1.7,h-1.7)
        ctx.fillStyle='rgba(255,254,243,.36)'
        ctx.fillRect(x+1.4,y+1,w-2.65,.95)
        ctx.fillRect(x+.86,y+1,.81,h-2.52)
        ctx.fillStyle='rgba(35,32,29,.23)'
        ctx.fillRect(x+w-1.93,y+1.73,1,h-2.7)
      }
      const im=ctx.getImageData(0,0,n,n)
      for(let i=0;i<im.data.length;i+=4){
        const v=(rng()-.5)*17
        for(let j=0;j<3;j++)im.data[i+j]+=v
      }
      ctx.putImageData(im,0,0)
    })
    tex.rotation=residenceGrid.rotation
    return tex
  }
  if(fabric==='officePaving'||fabric==='southPaving'){
    // Eight square modules at Mingyuan. The gate uses 94 × 47 cm
    // staggered slabs across the plaza, the road and the gate threshold.
    const gate=fabric==='southPaving'
    const pitch=sizes[fabric]
    const tex=repeatTexture(512,1/pitch,(ctx,n)=>{
      ctx.fillStyle=gate?'#716b62':'#8b8278'
      ctx.fillRect(0,0,n,n)
      const w=n/(gate?6:8),h=gate?w*.5:w
      for(let row=0;row<(gate?12:8);row++)for(let col=0;col<(gate?6:8);col++){
        const x=col*w+(gate&&row%2===1?w*.5:0),y=row*h
        const v=gate?Math.floor(186+rng()*44):Math.floor(213+rng()*26)
        const fill=gate?'rgb('+(v+12)+','+(v-1)+','+(v-18)+')':'rgb('+(v+7)+','+(v-1)+','+(v-8)+')'
        const slab=(u:number)=>{
          ctx.fillStyle=fill
          ctx.fillRect(u+.65,y+.57,w-1.16,h-1.10)
          ctx.fillStyle='rgba(255,253,248,.54)'
          ctx.fillRect(u+1,y+1,w-2,.86)
          ctx.fillRect(u+1,y+1,.9,h-2)
          ctx.fillStyle='rgba(66,59,55,.14)'
          ctx.fillRect(u+1,y+h-1.69,w-2,.77)
          ctx.fillRect(u+w-1.78,y+1,.81,h-2)
        }
        slab(x)
        if(x+w>n+.01)slab(x-n)
      }
      const im=ctx.getImageData(0,0,n,n)
      for(let i=0;i<im.data.length;i+=4){
        const v=(rng()+rng()-1)*(gate?36:24)-(rng()<.039?32*rng():0)
        for(let j=0;j<3;j++)im.data[i+j]+=v
      }
      ctx.putImageData(im,0,0)
    })
    const yaw=gate?southYaw:officeYaw
    const [x,z]=gate?southOrigin:officeOrigin,c=Math.cos(yaw),s=Math.sin(yaw)
    tex.rotation=-yaw
    tex.offset.set((z*s-x*c-.45)/pitch%1,(-x*s-z*c-.2)/pitch%1)
    return tex
  }
  if(fabric==='courtPaving'){
    // Stone divider strips and fired clay bricks, aligned to the eastern
    // inner wall at Shuiming. The two course sizes share a single texture.
    const tex=repeatTexture(256,1/sizes.courtPaving,(ctx,n)=>{
      ctx.fillStyle='#87776e'
      ctx.fillRect(0,0,n,n)
      for(let j=0;j<12;j++)for(let i=0;i<12;i++){
        const v=Math.floor(rng()*22)-11
        const [r,g,b]=(i===0||j===0)?[194,187,170]:[154,96,82]
        ctx.fillStyle='rgb('+(r+v)+','+(g+v)+','+(b+v)+')'
        ctx.fillRect(i*n/12,j*n/12,n/12-.65,n/12-.65)
      }
    })
    tex.rotation=Math.atan2(31.29,25.02)
    return tex
  }
  if(fabric==='marketPaving'){
    // The long joint runs obliquely across the lane. Keep each staggered
    // brick intact where it crosses the wrapping boundary of the texture.
    const tex=repeatTexture(512,1/sizes.marketPaving,(ctx,n)=>{
      ctx.fillStyle='#998173'
      ctx.fillRect(0,0,n,n)
      const w=n/16,h=n/32
      for(let i=0;i<32;i++)for(let j=0;j<16;j++){
        const value=Math.floor(rng()*22)-11
        const [r,g,b]=rng()<.704?[189,126,111]:[244,220,187]
        const face='rgb('+(r+value)+','+(g+value)+','+(b+value)+')'
        const y=i*h
        for(let x=(j-(i%2)*.5)*w;x<n;x+=n){
          ctx.fillStyle=face
          ctx.fillRect(x,y,w-.91,h-.87)
          ctx.fillStyle='rgba(255,240,220,.24)'
          ctx.fillRect(x+.09,y+.11,w-1.14,.86)
          ctx.fillStyle='rgba(49,29,23,.18)'
          ctx.fillRect(x+.17,y+h-1.68,w-1.32,.86)
        }
      }
      const image=ctx.getImageData(0,0,n,n)
      for(let i=0;i<image.data.length;i+=4){
        const grain=(rng()+rng()-1)*28
        for(let j=0;j<3;j++)image.data[i+j]+=grain
      }
      ctx.putImageData(image,0,0)
    })
    tex.rotation=-marketYaw-21*Math.PI/180
    return tex
  }
  return repeatTexture(grass?512:256,1/sizes[fabric],(ctx,n)=>{
    ctx.fillStyle='#efefef'
    ctx.fillRect(0,0,n,n)
    if(!grass&&!road&&fabric!=='plaster'){
      const w=n/(fabric==='mosaic'?12:fabric==='paving'?6:fabric==='stone'?4:fabric==='brick'?8:2)
      const h=n/(fabric==='mosaic'?12:fabric==='paving'?10:fabric==='stone'?6:fabric==='brick'?24:wood?16:8)
      ctx.fillStyle=fabric==='paving'?'#999999':'#b4b4b4'
      ctx.fillRect(0,0,n,n)
      const gap=fabric==='brick'?1.45:wood?1.75:.84
      for(let j=0;j<Math.round(n/h);j++) {
        for(let x=(j%2===1&&fabric==='brick'?-w*.5:0);x<n;x+=w) {
          const lum=Math.floor(251-rng()*(fabric==='brick'?33:16))
          ctx.fillStyle=fabric==='mosaic'&&rng()<.33?'rgb('+lum+','+(lum-15)+','+(lum-13)+')':'rgb('+lum+','+lum+','+lum+')'
          ctx.fillRect(x,j*h,w-gap,h-gap)
        }
      }
    }
    const im=ctx.getImageData(0,0,n,n)
    for(let i=0;i<im.data.length;i+=4) {
      const v=(rng()-.5)*(grass?97:road?52:11)
      for(let k=0;k<3;k++)im.data[i+k]+=v
    }
    ctx.putImageData(im,0,0)
    if(grass)for(let j=0;j<13500;j++) {
      const x=rng()*n,y=rng()*n
      ctx.strokeStyle=rng()<.55?'#59695348':'#fffdc58a'
      ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+6*rng()-2,y-1-5*rng());ctx.stroke()
    }
  })
}
const relief:Partial<Record<Fabric,[string,number,number,number]>>={
  archPaving:['Concrete034',.55,.55,.19],labPaving:['Concrete034',.55,.55,.22],
  youthPaving:['PavingStones072',.367,.367,.168],arenaPaving:['Concrete034',.4,.4,.186],swimPaving:['Concrete034',.37,.37,.145],knowledgePaving:['Concrete034',.47,.42,.214],
  inlayPaving:['Concrete034',.41,.43,.126],
  southPaving:['Concrete034',.53,.53,.29],gateAshlar:['Concrete034',.27,.32,.33],artStone:['Concrete034',.37,.41,.58],ashlar:['Concrete034',.336,.31,.51],officePaving:['Concrete034',.56,.56,.19],stone:['Concrete034',.21,.34,.37],plaster:['Plaster002',.57,.57,.34],
  paving:['PavingStones072',.25,.25,.18],brick:['Bricks029',.446,.446,.48],
  road:['Asphalt003',.58,.58,.72],asphalt:['Asphalt003',.55,.55,.68],
  westBlock:['Concrete034',.63,.63,.21],westYard:['Concrete034',.58,.58,.17],
  eastPaving:['Concrete034',.66,.92,.17],
  residenceTile:['Concrete034',.66,.66,.11],residencePaving:['Concrete034',.63,.63,.21],
  mosaic:['Concrete034',.59,.35,.2],roof:['Concrete034',.26,.2,.33]
}
const varying='varying vec3 vCampusPos;\n'
export function campusShader(shader:T.WebGLProgramParametersWithUniforms,env:Conditions,louvers=false) {
  Object.assign(shader.uniforms,env)
  shader.vertexShader=(louvers?yimingCoverage:'')+varying+shader.vertexShader.replace('#include <project_vertex>',`
    #include <project_vertex>
    vec4 wc = vec4(transformed,1.);
    #ifdef USE_INSTANCING
      wc=instanceMatrix*wc;
    #endif
    vCampusPos=(modelMatrix*wc).xyz;
    ${louvers?'vYimingFace=vCampusPos.xz;':''}`)
  shader.fragmentShader=varying+'uniform float night, clouds, rain, clock, dawn, afternoon, golden, twilight;uniform vec3 sun;\n'+shader.fragmentShader
}
function quaysideLight(lamps:number[][]){
  const coordinates=lamps.map(([x,,z])=>
    'd=pos.xz-vec2('+x.toFixed(5)+','+z.toFixed(5)+');r=min(r,dot(d,d));').join('\n')
  return `
  vec3 quayLights(vec3 pos){
    float r=1000.;
    vec2 d;
    ${coordinates}
    float intensity=.366/(1.+.072*r)+.638/(1.+.146*r);
    float floor=1.-smoothstep(.8,3.45,pos.y);
    return vec3(1.13,.713,.369)*intensity*(.26+.74*floor);
  }
  `
}
export class Materials {
  readonly noise=noiseTexture()
  readonly drive=new DriveLight()
  readonly island={value:new T.Vector3()}
  // The lightweight moving pass may be compiled before the shared CC0
  // normal map is ready. A zero scale keeps the low tier completely flat.
  readonly roadMaps={roadNormal:{value:this.noise as T.Texture},roadRelief:{value:new T.Vector3()}}
  readonly wet=new WetPaving(this.noise)
  readonly district=new District()
  readonly crowns=new CrownShade()
  readonly roots=new RootShade()
  private maps=new Map<string,T.Texture>()
  private items=new Map<string,T.Material>()
  private parked=new Map<string,ReturnType<typeof cycleMap>>()
  parking(site:string){
    let row=this.parked.get(site)
    if(!row){row=cycleMap(site);this.parked.set(site,row)}
    return row
  }
  private lakeMap?:T.Texture
  private lakeAtlas?:T.Texture
  get libraryPlanting(){return this.lakeMap??=this.projectLake(this.lakeAtlas)}
  setLakeAtlas(atlas:T.Texture){
    this.lakeAtlas=atlas
    // Keep all glass and in-motion uniforms bound to the same texture.
    if(this.lakeMap)this.projectLake(atlas,this.lakeMap)
  }
  private street?:T.DataTexture
  get streetMaps(){
    return {...this.hallMaps,thirdLayout:{value:this.street??=this.projectThird?.()}}
  }
  private doorwayMap?:T.DataTexture
  readonly cycadMap={value:null as T.DataTexture|null}
  private meadowMap?:T.DataTexture
  get meadow(){return this.meadowMap??=this.projectMeadow()}
  private archMap?:T.Texture
  get hallMaps(){
    return {hallNoise:{value:this.noise},hallTree:{value:this.trees}}
  }
  get avenueMaps(){return {rowRoots:{value:rowRoots},rowImage:{value:this.trees}}}
  get bedMaps(){
    return {...this.avenueMaps,
      soilShade:{value:this.groundMap},soilGrain:{value:this.noise},soilGrass:{value:this.texture('grass')},
      ...this.crowns.field}
  }
  get teachingMaps(){
    return {hallView:this.hall.texture,...this.avenueMaps}
  }
  get plazaMask(){return this.archMap??=archShade(this.trees)}
  private officeTable?:ReturnType<typeof officeMaps>
  get squareMaps(){return this.officeTable??=this.projectSquare()}
  private arenaMap?:T.Texture
  get arenaGarden(){return this.arenaMap??=this.projectArena()}
  readonly rails={value:new Float32Array(24)}
  readonly quayLight:string
  constructor(readonly env:Conditions,readonly groundMap:T.Texture,private projectSquare:()=>ReturnType<typeof officeMaps>,private trees:T.Texture,private projectArena:()=>T.Texture,private projectLake:(atlas?:T.Texture,target?:T.Texture)=>T.Texture,private projectDoors:()=>T.DataTexture,private projectMeadow:()=>T.DataTexture,readonly hall:HallView,readonly libraryView:LibraryView,spots:number[][]=[],private projectThird?:()=>T.DataTexture,readonly research?:ResearchViews){
    this.quayLight=quaysideLight(spots)
  }
  private samples=4
  sampling(n:number){
    if(n===this.samples)return
    this.samples=n
    const change=(t:T.Texture)=>{
      if(t.anisotropy===n)return
      t.anisotropy=n;t.needsUpdate=true
    }
    change(this.groundMap)
    this.maps.forEach(change)
    this.normals.forEach(change)
    this.items.forEach(m=>{if(m instanceof T.MeshStandardMaterial&&m.normalMap)change(m.normalMap)})
  }
  private detailed=false
  private normals=new Map<string,T.Texture>()
  private layer(mat:T.MeshStandardMaterial,kind:Fabric) {
    mat.userData.fabric=kind
    if(!this.detailed||!relief[kind])return
    const [file,x,z,amount]=relief[kind]!
    const map=this.normals.get(file)
    if(map){
      // Distinct UV scales share the texture source and its one GPU image.
      mat.normalMap=map.clone()
      mat.normalMap.repeat.set(x,z)
      // Reuse the asphalt normal, with much less relief on cast rubber.
      mat.normalScale.setScalar(mat.userData.physicalArea==='running-track'?.284:amount)
      if(kind==='road'){
        this.roadMaps.roadNormal.value=mat.normalMap
        this.roadMaps.roadRelief.value.set(x,z,amount)
      }
      mat.needsUpdate=true
    }
  }
  preparing=false
  get pending(){return this.district.pending||this.hall.pending||this.libraryView.pending||this.research?.pending||this.preparing&&!this.detailed}
  /** Share the five small CC0 height details between materials. The base
   * scene never waits for them; they only load when approaching the ground. */
  async detail(changed:()=>void) {
    if(this.preparing)return
    this.preparing=true
    const loader=new T.TextureLoader()
    const all=[...new Set(Object.values(relief).map(entry=>entry[0]))]
    await Promise.allSettled([...all,'Grass-2048'].map(async file=>{
      const grass=file==='Grass-2048'
      const map=await loader.loadAsync(resource('materials/'+file+(grass?'':'_Normal')+'.webp'))
      map.wrapS=map.wrapT=T.RepeatWrapping;map.anisotropy=this.samples
      if(grass){
        const ctx=document.createElement('canvas')
        ctx.width=ctx.height=512
        const brush=ctx.getContext('2d')!
        brush.drawImage(map.image,0,0,512,512)
        const im=brush.getImageData(0,0,512,512)
        for(let j=0;j<im.data.length;j+=4){
          const l=im.data[j+1]*.84+134
          im.data[j]=l;im.data[j+1]=l;im.data[j+2]=l
        }
        brush.putImageData(im,0,0)
        const grassMap=this.texture('grass')
        grassMap.image=ctx;grassMap.repeat.setScalar(.27);grassMap.updateMatrix()
        grassMap.needsUpdate=true;map.dispose()
      }else this.normals.set(file,map)
    }))
    this.detailed=true
    this.items.forEach(m=>{
      if(m instanceof T.MeshStandardMaterial)this.layer(m,m.userData.fabric)
    })
    changed()
  }
  texture(kind:Fabric|'hedge'|'quayStone'|'stairStone'):T.Texture {
    let map=this.maps.get(kind)
    if(!map){
      if(kind==='stairStone')map=repeatTexture(512,1,stairStone)
      else if(kind==='westBlock')map=alignWest(this.texture('residencePaving').clone(),false)
      else if(kind==='westYard')map=alignWest(repeatTexture(512,1,squarePavers),true)
      else if(kind==='quayStone')map=repeatTexture(512,1/stoneSpan,quayStone)
      else map=kind==='hedge'?repeatTexture(256,1.09,hedgeLeaf):surfaceMap(kind)
      map.anisotropy=this.samples;this.maps.set(kind,map)
    }
    return map
  }
  use(key:Surface,owner='',slab?:Polygon) {
    if(key==='labRoof'){
      const known=this.items.get(key)
      if(known)return known
      if(!slab)throw Error('Missing laboratory roof outline')
      const map=labRoof(slab)
      map.anisotropy=this.samples
      this.maps.set(key,map)
      const material=new T.MeshStandardMaterial({
        name:'roof',map,side:T.DoubleSide,vertexColors:true,roughness:.85,metalness:.015
      })
      this.layer(material,'roof')
      material.customProgramCacheKey=()=>'solid'
      this.items.set(key,material)
      return material
    }
    if(owner==='w573621755'&&key==='paving')return this.floor('arenaPaving',-2)
    // The landmark batches have constant lamp positions. Their
    // lighting functions stay out of the rest of the material cache.
    if(key==='canalPrint')return canalPrint(this.samples)
    if(key==='artPrint'){
      const known=this.items.get(key)
      if(known)return known
      const map=artPrint()
      map.anisotropy=this.samples
      this.maps.set(key,map)
      const face=new T.MeshStandardMaterial({name:key,map,vertexColors:true,roughness:.73})
      face.userData.artFinish=true
      face.customProgramCacheKey=()=>key
      face.onBeforeCompile=s=>{
        campusShader(s,this.env)
        s.fragmentShader=artLight+s.fragmentShader.replace('#include <opaque_fragment>',`
          outgoingLight+=diffuseColor.rgb*(.29+.26*clouds)*(1.-night);
          if(night>.001)outgoingLight+=night*artSpill(vCampusPos,diffuseColor.rgb);
          #include <opaque_fragment>`)
      }
      this.items.set(key,face)
      return face
    }
    if(key==='artLeaf'){
      const known=this.items.get(key)
      if(known)return known
      const map=artLeaves()
      map.anisotropy=this.samples
      this.maps.set(key,map)
      const plant=new T.MeshLambertMaterial({map,vertexColors:true,alphaTest:.33,
        side:T.DoubleSide,name:key})
      plant.onBeforeCompile=s=>{
        campusShader(s,this.env)
        s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
          float backlight=clamp(dot(inverseTransformDirection(normal,viewMatrix),sun),-1.,1.);
          outgoingLight+=diffuseColor.rgb*(.65-.20*backlight)*(1.-night)*mix(1.,.48,clouds);
          // Diffuse sky between the windows and the low hedge.
          if(vCampusPos.z>177.9&&vCampusPos.z<182.44&&vCampusPos.x < -556.){
            float bed=1.-smoothstep(1.04,1.54,vCampusPos.y);
            outgoingLight+=bed*clouds*(1.-rain)*(1.-night)*
              (vec3(.049,.052,.051)+.49*diffuseColor.rgb);
          }
          #include <opaque_fragment>`)
      }
      plant.customProgramCacheKey=()=>key
      this.items.set(key,plant)
      return plant
    }
    if(key==='folio'){
      const known=this.items.get(key)
      if(known)return known
      const map=folioMap()
      map.anisotropy=this.samples
      const face=new T.MeshStandardMaterial({map,name:key,side:T.DoubleSide,roughness:.72,metalness:.06})
      face.customProgramCacheKey=()=>key
      face.onBeforeCompile=s=>{
        campusShader(s,this.env)
        s.uniforms.bookShade={value:this.groundMap}
        s.fragmentShader='uniform sampler2D bookShade;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
          vec3 shade=texture2D(bookShade,vCampusPos.xz/vec2(3072.,-2048.)+.5).rgb;
          outgoingLight+=night*diffuseColor.rgb*(.058+shade.b*vec3(1.86,1.39,.76));
          #include <opaque_fragment>`)
      }
      this.items.set(key,face)
      return face
    }
    if(key==='artTile'){
      const known=this.items.get(key)
      if(known)return known
      const skin=new T.MeshStandardMaterial({name:key,vertexColors:true,map:this.texture('mosaic'),
        side:T.FrontSide,roughness:.71})
      this.layer(skin,'mosaic')
      skin.userData.artFinish=true
      skin.customProgramCacheKey=()=>key
      skin.onBeforeCompile=s=>{
        campusShader(s,this.env)
        s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
          vec3 n=inverseTransformDirection(normal,viewMatrix);
          vec3 sunlit=mix(vec3(.691,.727,.701),vec3(3.01,3.29,2.26),step(.5,n.z));
          vec3 hazy=mix(vec3(2.79,2.75,2.67),vec3(.827,.862,.926),step(.5,n.z));
          vec3 tileLight=vCampusPos.x < -555.74 && (n.z>.5 || vCampusPos.x < -584.43)
            ?mix(sunlit,hazy,clouds):vec3(.91,.94,.93);
          outgoingLight*=mix(tileLight,vec3(1.),max(max(golden,dawn),max(night,afternoon)));
          #include <opaque_fragment>`)
      }
      this.items.set(key,skin)
      return skin
    }
    if(key==='labGlass'){
      const known=this.items.get(key)
      if(known)return known
      const pane=new T.MeshBasicMaterial({name:key,side:T.FrontSide})
      pane.customProgramCacheKey=()=>key
      pane.onBeforeCompile=s=>{
        campusShader(s,this.env)
        s.vertexShader='varying vec2 labUV;\n'+s.vertexShader.replace('#include <begin_vertex>',
          '#include <begin_vertex>\nlabUV=uv;')
        s.fragmentShader='#ifndef TONE_MAPPING\n#include <tonemapping_pars_fragment>\n#endif\n'+labGlass+
          s.fragmentShader.replace('#include <opaque_fragment>',`
          vec3 eye=normalize(vCampusPos-cameraPosition);
          outgoingLight=labWindow(eye,sun,clouds,rain,night,max(dawn,max(golden,twilight)));
          #include <opaque_fragment>`).replace('#include <tonemapping_fragment>',toneOnEveryTarget)
      }
      this.items.set(key,pane)
      return pane
    }
    if(key==='artGlass'){
      const known=this.items.get(key)
      if(known)return known
      const pane=new T.MeshBasicMaterial({name:key,side:T.FrontSide})
      pane.customProgramCacheKey=()=>key
      pane.onBeforeCompile=s=>{
        campusShader(s,this.env)
        s.uniforms.galleryTrees={value:this.trees}
        s.fragmentShader='#ifndef TONE_MAPPING\n#include <tonemapping_pars_fragment>\n#endif\n'+artGlass+
          s.fragmentShader.replace('#include <opaque_fragment>',`
          vec3 eye=normalize(vCampusPos-cameraPosition);
          outgoingLight=galleryGlass(vCampusPos,eye,clouds,night,max(dawn,max(golden,twilight)),rain);
          #include <opaque_fragment>`).replace('#include <tonemapping_fragment>',toneOnEveryTarget)
      }
      this.items.set(key,pane)
      return pane
    }
    if(key==='foyerGlass'){
      const known=this.items.get(key)
      if(known)return known
      const pane=new T.MeshStandardMaterial({name:key,side:T.FrontSide,roughness:.18,metalness:.11})
      pane.customProgramCacheKey=()=>key
      pane.onBeforeCompile=s=>{
        campusShader(s,this.env)
        s.uniforms.foyerView={value:this.doorwayMap??=this.projectDoors()}
        s.uniforms.foyerTrees={value:this.trees}
        s.uniforms.skyNoise={value:this.noise}
        s.vertexShader='varying vec2 doorway;\n'+s.vertexShader.replace('#include <begin_vertex>',
          '#include <begin_vertex>\ndoorway=uv;')
        s.fragmentShader=foyerGlass+s.fragmentShader.replace('#include <opaque_fragment>',`
          vec3 normalW=inverseTransformDirection(normal,viewMatrix);
          vec3 eye=normalize(vCampusPos-cameraPosition);
          outgoingLight=entranceGlass(vCampusPos,normalW,eye,clouds,twilight,night);
          #include <opaque_fragment>`)
        // The moving sRGB target skips Three's display transform.
        // Use the same exposure once, before the screen-space filter.
        s.fragmentShader='#ifndef TONE_MAPPING\n#include <tonemapping_pars_fragment>\n#endif\n'+
          s.fragmentShader.replace('#include <tonemapping_fragment>',toneOnEveryTarget)
      }
      this.items.set(key,pane)
      return pane
    }
    if(key==='westGlass'||key==='eastGlass'||key==='thirdGlass'){
      const east=key!=='westGlass',street=key==='thirdGlass'
      const known=this.items.get(key)
      if(known)return known
      const mat=new T.MeshStandardMaterial({name:key,vertexColors:true,side:T.FrontSide,roughness:.22})
      mat.customProgramCacheKey=()=>key
      mat.onBeforeCompile=s=>{
        campusShader(s,this.env)
        if(street)Object.assign(s.uniforms,this.streetMaps)
        s.vertexShader=(east?eastVarying:westVarying)+s.vertexShader.replace('#include <begin_vertex>',
          '#include <begin_vertex>\n'+(east?'roomUV':'westUV')+'=uv;')
        s.fragmentShader=(street?thirdGlass:east?eastGlass:westGlass)+s.fragmentShader.replace('#include <opaque_fragment>',`
          outgoingLight=${street?'streetWindow':east?'galleryPane':'residenceWindow'}(vCampusPos,inverseTransformDirection(normal,viewMatrix),
            normalize(vCampusPos-cameraPosition),vColor.rgb,clouds,rain,max(max(golden,dawn),twilight),night);
          #include <opaque_fragment>`)
      }
      this.items.set(key,mat)
      return mat
    }
    if(key==='courtGlass'||key==='courtVent'){
      const previous=this.items.get(key)
      if(previous)return previous
      const vent=key==='courtVent'
      const mat=new T.MeshStandardMaterial({name:key,vertexColors:true,side:T.DoubleSide,
        map:vent?this.texture(key):null,roughness:vent?.51:.262,metalness:vent?.219:.1})
      mat.customProgramCacheKey=()=>key
      mat.onBeforeCompile=s=>{
        campusShader(s,this.env)
        if(!vent)Object.assign(s.uniforms,this.hallMaps)
        s.vertexShader=serviceVarying+s.vertexShader.replace('#include <begin_vertex>',
          '#include <begin_vertex>\nserviceUV=uv;')
        const finish=vent?
          'grilleTone(outgoingLight,vCampusPos.y,clouds,night,max(max(dawn,golden),twilight))':
          `classroomScreen(vCampusPos,inverseTransformDirection(normal,viewMatrix),
            normalize(vCampusPos-cameraPosition),vColor.rgb,clouds,rain,max(max(golden,dawn),twilight),night)`
        s.fragmentShader=(vent?serviceGrille:serviceGlass)+s.fragmentShader.replace('#include <opaque_fragment>',
          'outgoingLight='+finish+';\n#include <opaque_fragment>')
      }
      this.items.set(key,mat)
      return mat
    }
    const porch=owner==='w604436543'
    if(key==='atriumGlass'||(key==='hall'&&(porch||owner==='w604436540'))){
      const id=(porch?'qiming-b-':'lecture-')+key
      const known=this.items.get(id)
      if(known)return known
      const opening=key==='atriumGlass'
      const mat=new T.MeshStandardMaterial({
        name:key,vertexColors:true,side:opening?T.FrontSide:T.DoubleSide,
        roughness:opening?.18:.72,metalness:opening?.12:.027,
        transparent:opening,depthWrite:!opening
      })
      mat.customProgramCacheKey=()=>id
      mat.onBeforeCompile=s=>{
        campusShader(s,this.env)
        if(opening)Object.assign(s.uniforms,this.hallMaps)
        const reflection=opening?hallReflection+(porch?wingReturn:''):''
        const pane=opening?hallPane(porch):porch?wingInside:hallInside
        s.fragmentShader=teachingFrame+reflection+s.fragmentShader
          .replace('#include <opaque_fragment>',pane+'\n#include <opaque_fragment>')
      }
      this.items.set(id,mat)
      return mat
    }
    if(key==='cafeGlass'||key==='hall'){
      const known=this.items.get(key)
      if(known)return known
      const window=key==='cafeGlass'
      const mat=new T.MeshStandardMaterial({
        name:key,vertexColors:true,side:window?T.FrontSide:T.DoubleSide,
        roughness:window?.15:.69,metalness:window?.09:.033,transparent:window,depthWrite:!window
      })
      mat.customProgramCacheKey=()=>key
      mat.onBeforeCompile=s=>{
        campusShader(s,this.env)
        if(window){
          s.uniforms.skyNoise={value:this.noise}
          s.uniforms.cafeTrees={value:this.trees}
        }
        const fs=window?'uniform sampler2D skyNoise;\n'+diningPane:''
        s.fragmentShader=diningAxes+fs+s.fragmentShader.replace('#include <opaque_fragment>',
          (window?diningFresnel:diningRoom)+'\n#include <opaque_fragment>')
      }
      this.items.set(key,mat)
      return mat
    }
    const wing=owner==='w604436541'||owner==='w604436542'||owner==='w604436543'
    if(key==='metalLouvre'){
      const previous=this.items.get(key)
      if(previous)return previous
      const mat=new T.MeshStandardMaterial({name:key,vertexColors:true,side:T.DoubleSide,roughness:.39,metalness:.26})
      mat.customProgramCacheKey=()=>key
      mat.onBeforeCompile=s=>{
        campusShader(s,this.env)
        Object.assign(s.uniforms,this.avenueMaps)
        s.vertexShader=foldVarying+s.vertexShader.replace('#include <begin_vertex>',
          '#include <begin_vertex>\nfoldUV=uv;')
        s.fragmentShader=louvreFinish+s.fragmentShader.replace('#include <opaque_fragment>',`
          outgoingLight=foldedEnamel(vCampusPos,inverseTransformDirection(normal,viewMatrix),
            vColor.rgb,sun,${clearSky},clouds,rain,night);
          #include <opaque_fragment>`)
      }
      this.items.set(key,mat)
      return mat
    }
    if(key==='linkFinish'){
      const previous=this.items.get(key)
      if(previous)return previous
      const mat=new T.MeshStandardMaterial({name:key,vertexColors:true,side:T.DoubleSide,roughness:.57,metalness:.13})
      mat.customProgramCacheKey=()=>key
      mat.onBeforeCompile=s=>{
        campusShader(s,this.env)
        s.uniforms.linkNoise={value:this.noise}
        s.vertexShader=finishVarying+s.vertexShader.replace('#include <begin_vertex>',
          '#include <begin_vertex>\nlinkUV=uv;')
        s.fragmentShader=bridgeFinish+s.fragmentShader.replace('#include <opaque_fragment>',`
          outgoingLight=linkCoating(vCampusPos,inverseTransformDirection(normal,viewMatrix),
            outgoingLight,vColor.rgb,clouds,max(max(golden,dawn),twilight),night);
          #include <opaque_fragment>`)
      }
      this.items.set(key,mat)
      return mat
    }
    if(key==='linkGlass'){
      const previous=this.items.get(key)
      if(previous)return previous
      const mat=new T.MeshStandardMaterial({name:key,vertexColors:true,transparent:true,
        depthWrite:false,side:T.DoubleSide,roughness:.175,metalness:.107})
      mat.customProgramCacheKey=()=>key
      mat.forceSinglePass=true
      mat.onBeforeCompile=s=>{
        campusShader(s,this.env)
        s.uniforms.linkNoise={value:this.noise}
        s.fragmentShader='uniform sampler2D linkNoise;\n'+s.fragmentShader.replace(
          '#include <opaque_fragment>',linkPane+'\n#include <opaque_fragment>')
      }
      this.items.set(key,mat)
      return mat
    }
    if((wing||owner==='w604436540')&&key==='skylight'){
      const id='wing-skylight'
      const cached=this.items.get(id)
      if(cached)return cached
      // The backing is opaque. No alpha sorting against the window walls.
      const mat=new T.MeshStandardMaterial({
        name:id,vertexColors:true,side:T.DoubleSide,roughness:.284,metalness:.16
      })
      mat.customProgramCacheKey=()=>id
      mat.onBeforeCompile=s=>{
        campusShader(s,this.env)
        s.uniforms.lightNoise={value:this.noise}
        s.vertexShader='varying vec2 wingGrid;\n'+s.vertexShader.replace('#include <begin_vertex>',
          '#include <begin_vertex>\nwingGrid=uv;')
        s.fragmentShader=s.fragmentShader.replace('void main() {',roofGlass+'\n$&').replace('#include <opaque_fragment>',
          'outgoingLight=diffuseSkylight(outgoingLight,diffuseColor.rgb,normal);\n#include <opaque_fragment>')
      }
      this.items.set(id,mat)
      return mat
    }
    if(key==='skylight'){
      const known=this.items.get(key)
      if(known)return known
      const pane=new T.MeshStandardMaterial({
        name:key,vertexColors:true,side:T.DoubleSide,roughness:.16,metalness:.11,
        transparent:true,opacity:.54,depthWrite:false
      })
      pane.forceSinglePass=true
      this.items.set(key,pane)
      return pane
    }
    const shelter=owner==='east-entrance'&&(key==='metal'||key==='gateAshlar')
    const portal=owner==='east'&&key==='brick'||(owner==='east'||owner==='east-entrance')&&key==='stone'
    const terrace=owner==='shore-library'&&['stone','grass','foliage','metal'].includes(key)
    const quay=owner==='shore-quay'&&['stone','metal','paving','ashlar','foliage'].includes(key)
    const silver=owner==='long'&&key==='metal'
    const pier=owner==='long'&&key==='stone'
    const deckTop=owner==='long'&&(key==='paving'||key==='mosaic')
    const deck=owner==='long'&&['mosaic','paving','metal','stone','foliage'].includes(key)
    const louvers=owner==='w604461377'&&['plaster','metal','lit','glass'].includes(key)
    const arenaPane=owner==='w573621755'&&['glass','lit','darkGlass'].includes(key)
    const arenaSkin=owner==='w573621755'&&key==='metal'
    const pool=owner==='w1174250744'&&key!=='opal'
    const poolPane=pool&&['glass','lit','darkGlass'].includes(key)
    const poolGreen=pool&&key==='foliage'
    const waterproofing=(owner==='w604436540'||wing)&&key==='roof'
    const classroom=owner==='w604436540'&&['paving','stone','facingPanel','metal'].includes(key)
    const teachingWall=owner==='w604436540'&&(key==='brick'||key==='plaster')
    const lampFace=owner==='long'&&key==='lit'
    const teaching=owner==='w604436540'&&['glass','lit','darkGlass'].includes(key)
    const office=owner==='w604461376'
    const forecourt=office&&['paving','stone','metal'].includes(key)
    const survey=owner==='e-nw-research'?this.research?.tower:owner==='w914372357'?this.research?.west:undefined
    const researchDoor=owner==='e-nw-research'&&key==='ashlar'&&survey
    const researchPane=survey&&['glass','lit','darkGlass'].includes(key)
    const towerGlass=office&&['glass','lit','darkGlass'].includes(key)
    const readingRoom=owner==='w599647565'
    const stepStone=readingRoom&&key==='paving'
    const door=readingRoom&&['stone','plaster','paving','metal'].includes(key)
    const atrium=readingRoom&&key==='lit'
    const readingGlass=readingRoom&&['lit','darkGlass','glass'].includes(key)
    const granite=door&&key!=='metal'
    const lab=owner==='w604461378'&&['stone','grass','plaster','metal'].includes(key)||
      owner==='r9454823'&&['stone','paving','plaster','metal'].includes(key)
    const fixture=classroom&&(key==='stone'||key==='metal')
    const opal=key==='opal'
    const court=(owner==='west-court-8'||owner==='west-court-10')&&['mosaic','brick','metal','stone','residenceTile'].includes(key)
    const cafe=(owner==='w599571305'||owner==='youth')&&['metal','stone','plaster','foliage'].includes(key)
    const shop=owner==='market'&&key==='darkGlass'
    const arcade=owner==='market'&&['metal','stone','plaster'].includes(key)
    const gallery=(owner==='homes-east'||owner==='w956998274')&&(key==='residenceTile'||key==='towerScreen')
    const laneWall=owner==='homes-west'&&(key==='residenceTile'||key==='plaster')
    const foyer=owner==='homes-east'&&key==='wood'||
      (owner==='homes-west'||owner==='homes-east'||owner==='w956998274')&&(key==='stone'||key==='metal')||
      owner==='w604433535'&&['metal','stone','paving','ashlar','brick'].includes(key)
    const gatePane=owner==='south'&&key==='glass'
    const gateWall=owner==='south'&&(key==='stone'||key==='metal')
    const basin=key==='cutStone'
    const white=owner==='white'&&key==='plaster'
    const planter=owner==='canal'&&key==='plaster'
    const granitePath=owner==='causeway'
    const river=owner==='revetment'
    const posts=owner==='riverside'&&key==='plaster'
    const hillPath=owner==='hill-paving'
    const outcrop=owner==='hill'&&key==='plaster'
    const palms=owner==='palms'&&key==='foliage',rind=(owner==='hill'||owner==='canal')&&key==='wood'
    const beds=owner==='homes-east'&&key==='foliage'
    const variant=researchDoor?'research-entry':teachingWall?'teaching-wall':beds?'gallery-bed':key==='eastPanel'?'gallery-panel':gallery?'gallery-wall':laneWall?'west-tower':waterproofing?'qiming-roof':shelter?'east-shelter':planter?'pot-red':granitePath?'causeway':palms?'palm-leaf':rind?'palm-stem':outcrop?'hill-sand':hillPath?'hill-paving':posts?'river-post':river?'river-stone':white?'white-stone':basin?'cut-stone':gateWall?'south-stone':gatePane?'south-pane':lab?'lab-court':portal?'east-portal':foyer?'foyer-frame':shop?'shop-glass':arcade?'shop-walk':cafe?'cafe-entry':terrace?'terrace':arenaPane?'arena-glass':arenaSkin?'arena-shell':poolPane?'pool-glass':poolGreen?'pool-bed':pool?'pool':classroom?'knowledge-entry':quay?'quay':teaching?'teaching-glass':louvers?'yiming':forecourt?'office-entry':towerGlass?'office-glass':researchPane?'research-glass':opal?'globe':court?'courtyard':lampFace?'bridge-lamp':deck?'deck':door?'entrance':readingGlass?'reading-room':''
    const hedge=key==='foliage'&&(owner==='w604434193'||owner==='plaza'||owner==='jingxing'||owner==='homes-east'||owner==='r9454823')
    const artFinish=owner==='w604434193'&&(key==='foliage'||key==='artStone'||key==='paving')
    const artSolid=owner==='w604434193'&&(key==='stone'||key==='plaster')
    const plazaStone=owner==='plaza'&&key==='stone'
    const cache=researchPane?owner+key:plazaStone?'plaza-stone':artFinish||artSolid?'art-'+key:hedge&&!beds?'cut-hedges':key+variant
    const cached=this.items.get(cache)
    if(cached)return cached
    const gl=key==='glass'||key==='darkGlass'||key==='lit'
    const textured=!researchDoor&&!gl&&!opal&&key!=='metal'&&!palms&&!rind
    const m=new T.MeshStandardMaterial({
      vertexColors:true,side:T.DoubleSide,roughness:gl?.18:key==='metal'?.48:key==='facingPanel'?.57:basin?.53:.85,
      metalness:gl?.23:key==='metal'?.32:key==='facingPanel'?.085:.015,
      map:textured?this.texture(stepStone?'stairStone':quay&&key==='ashlar'?'quayStone':key==='towerScreen'?key:gallery?'galleryTile':basin||portal&&key==='stone'?'plaster':hedge||poolGreen||(terrace||quay)&&key==='foliage'?'hedge':key==='foliage'?'grass':key as Fabric):null
    })
    if(researchDoor||teachingWall||beds||gallery||laneWall||shelter||planter||granitePath||palms||outcrop||river||white||gateWall||gatePane||lab||portal||foyer||shop||arcade||cafe||terrace||arenaPane||arenaSkin||pool||lampFace||classroom||quay||teaching||louvers||deck||door||readingGlass||towerGlass||forecourt||court||opal)m.userData.physicalArea=variant
    m.name=key
    if(researchPane)m.userData.physicalArea=owner
    if(plazaStone)m.userData.physicalArea='plaza-stone'
    if(artFinish)m.userData.artFinish=true
    if(artSolid)m.userData.artSolid=true
    if(textured&&key!=='foliage')this.layer(m,stepStone?'plaster':basin?'stone':key as Fabric)
    if(silver){m.roughness=.36;m.metalness=.53}
    m.customProgramCacheKey=()=>silver?'bridge-silver':deckTop?'bridge-paving':(gl||terrace||deck&&key==='foliage'||cafe&&key==='stone'||classroom?key:'solid')+variant
    if(artFinish||artSolid){
      m.customProgramCacheKey=()=>key==='paving'||key==='foliage'?cache:'art-base'
      m.onBeforeCompile=s=>{
        campusShader(s,this.env)
        if(key==='paving'){
          s.uniforms.courtNoise={value:this.noise}
          s.fragmentShader=artPaving+s.fragmentShader.replace('#include <map_fragment>',
            'diffuseColor.rgb*=artPath(vCampusPos,texture2D(map,vMapUv).rgb,clouds*(1.-rain)*(1.-night),false);')
        }
        s.fragmentShader=artLight+s.fragmentShader.replace('#include <opaque_fragment>',`
          float soft=clouds*(1.-rain)*(1.-night);
          ${key==='paving'?`
          float path=(1.-smoothstep(-561.,-554.3,vCampusPos.x))*smoothstep(177.5,178.5,vCampusPos.z)*(1.-smoothstep(186.8,187.2,vCampusPos.z));
          outgoingLight*=1.+soft*path*1.01;`:key==='foliage'?`
          float bed=(1.-smoothstep(1.1,1.41,vCampusPos.y))*step(178.,vCampusPos.z)*(1.-step(182.44,vCampusPos.z))*(1.-step(-556.,vCampusPos.x));
          outgoingLight+=soft*bed*(vec3(.046,.053,.045)+diffuseColor.rgb*.49);`:''}
          if(night>.001)outgoingLight+=artSpill(vCampusPos,diffuseColor.rgb)*night;
          #include <opaque_fragment>`)
      }
    }
    if(hillPath){
      m.userData.physicalArea=variant
      m.polygonOffset=true
      m.polygonOffsetFactor=-.064
      m.polygonOffsetUnits=-3
      m.onBeforeCompile=s=>{
        campusShader(s,this.env)
        s.uniforms.hillNoise={value:this.noise}
        s.uniforms.hillShade={value:this.groundMap}
        s.fragmentShader=hillPaving+s.fragmentShader.replace('#include <opaque_fragment>',`
          outgoingLight=hillFinish(outgoingLight,diffuseColor.rgb,vCampusPos,vColor.rgb,night,rain,clouds,max(max(dawn,golden),max(afternoon,twilight)));
          #include <opaque_fragment>`)
        this.wet.attach(s)
      }
    }
    if(palms||rind)m.onBeforeCompile=s=>{
      campusShader(s,this.env)
      s.uniforms.palmNoise={value:this.noise}
      if(palms){
        s.uniforms.palmGround={value:this.groundMap}
        s.vertexShader=frondVertex+s.vertexShader.replace('#include <begin_vertex>',frondMotion)
        s.fragmentShader=frondLight+s.fragmentShader.replace('#include <opaque_fragment>',`
          outgoingLight=palmShade(outgoingLight,vCampusPos,diffuseColor.rgb,
            inverseTransformDirection(normal,viewMatrix),sun,clouds,night,rain,twilight);
          #include <opaque_fragment>`)
      }else{
        s.vertexShader='varying vec2 rind;\n'+s.vertexShader.replace('#include <begin_vertex>',`
          #include <begin_vertex>
          rind=uv;`)
        s.fragmentShader=palmBark+s.fragmentShader.replace('#include <opaque_fragment>',`
          outgoingLight=palmScars(outgoingLight,vCampusPos,rain);
          #include <opaque_fragment>`)
      }
    }
    if(outcrop)m.onBeforeCompile=s=>{
      campusShader(s,this.env)
      s.uniforms.outcrop={value:this.noise}
      s.fragmentShader=hillRock+s.fragmentShader.replace('#include <opaque_fragment>',`
        outgoingLight=hillSand(outgoingLight,vCampusPos,vColor.rgb,
          inverseTransformDirection(normal,viewMatrix),rain,night);
        #include <opaque_fragment>`)
    }
    if(posts)m.onBeforeCompile=s=>{
      campusShader(s,this.env)
      s.uniforms.ironSpot={value:this.noise}
      s.uniforms.railShadow={value:this.groundMap}
      s.fragmentShader=riverPost+s.fragmentShader.replace('#include <opaque_fragment>',`
        outgoingLight=postFinish(outgoingLight,diffuseColor.rgb,vCampusPos,night,rain);
        #include <opaque_fragment>`)
    }
    if(planter)m.onBeforeCompile=s=>{
      campusShader(s,this.env)
      s.uniforms.redNoise={value:this.noise}
      s.uniforms.redShade={value:this.groundMap}
      s.fragmentShader=potLight+s.fragmentShader.replace('#include <opaque_fragment>',`
        outgoingLight=redStone(outgoingLight,vCampusPos,vColor.rgb,rain,night,clouds,max(max(dawn,golden),max(afternoon,twilight)));
        #include <opaque_fragment>`)
    }
    if(granitePath)m.onBeforeCompile=s=>{
      campusShader(s,this.env)
      s.uniforms.canalNoise={value:this.noise}
      s.uniforms.canalShade={value:this.groundMap}
      s.uniforms.cycadMap=this.cycadMap
      s.vertexShader='varying vec2 canalUV;\n'+s.vertexShader.replace('#include <uv_vertex>',`
        #include <uv_vertex>
        canalUV=uv;`)
      s.fragmentShader=graniteLight+s.fragmentShader
        .replace('#include <roughnessmap_fragment>',`
          #include <roughnessmap_fragment>
          roughnessFactor=mix(roughnessFactor,.286,rain);`)
        .replace('#include <opaque_fragment>',`
          outgoingLight=graniteFinish(outgoingLight,diffuseColor.rgb,vCampusPos,night,rain,clouds,max(max(dawn,golden),max(afternoon,twilight)));
          #include <opaque_fragment>`)
    }
    if(river)m.onBeforeCompile=s=>{
      campusShader(s,this.env)
      s.uniforms.riverNoise={value:this.noise}
      s.uniforms.riverShade={value:this.groundMap}
      s.vertexShader='varying vec2 riverUV;\n'+s.vertexShader.replace('#include <uv_vertex>',`
        #include <uv_vertex>
        riverUV=uv;`)
      s.fragmentShader=riverStone+s.fragmentShader
        .replace('#include <roughnessmap_fragment>',`
          #include <roughnessmap_fragment>
          roughnessFactor=mix(roughnessFactor,.246,rain);`)
        .replace('#include <opaque_fragment>',`
          outgoingLight=riverFinish(outgoingLight,diffuseColor.rgb,vCampusPos,night,rain,clouds,max(max(dawn,golden),max(afternoon,twilight)));
          #include <opaque_fragment>`)
    }
    if(white)m.onBeforeCompile=s=>{
      campusShader(s,this.env)
      s.uniforms.whiteNoise={value:this.noise}
      s.uniforms.whiteGround={value:this.groundMap}
      s.fragmentShader=whiteLight+whiteStone+s.fragmentShader.replace('#include <opaque_fragment>',`
        vec3 stone=whiteFinish(outgoingLight,diffuseColor.rgb,vCampusPos,
          texture2D(whiteGround,vCampusPos.xz/vec2(3072.,-2048.)+.5).b,night);
        outgoingLight=whiteSurface(stone,diffuseColor.rgb,vCampusPos,rain);
        #include <opaque_fragment>`)
      this.wet.attach(s)
    }
    if(basin)m.onBeforeCompile=s=>{
      campusShader(s,this.env)
      s.uniforms.stoneGrain={value:this.noise}
      s.fragmentShader=basinStone+s.fragmentShader.replace('#include <opaque_fragment>',`
        outgoingLight=basinFinish(outgoingLight,vCampusPos,diffuseColor.rgb,night,rain);
        #include <opaque_fragment>`)
    }
    if(gateWall)m.onBeforeCompile=s=>{
      campusShader(s,this.env)
      if(key==='stone')s.uniforms.gateGrain={value:this.noise}
      s.fragmentShader=southLight+(key==='stone'?gateMineral:'')+s.fragmentShader.replace('#include <opaque_fragment>',`
        ${key==='stone'?'outgoingLight=dressedStone(outgoingLight,vCampusPos,clouds,night,rain);':''}
        outgoingLight=southFinish(outgoingLight,vCampusPos,diffuseColor.rgb,night);
        #include <opaque_fragment>`)
    }
    if(shelter)m.onBeforeCompile=s=>{
      campusShader(s,this.env)
      s.uniforms.pavilionMetal={value:key==='metal'?1:0}
      s.fragmentShader=portalFrame+porchLight+porchFinish+s.fragmentShader.replace('#include <opaque_fragment>',`
        outgoingLight=stoneReveal(outgoingLight,vCampusPos,diffuseColor.rgb,night,clouds);
        #include <opaque_fragment>`)
      this.wet.attach(s)
    }
    if(portal)m.onBeforeCompile=shader=>{
      campusShader(shader,this.env)
      shader.uniforms.portalGrain={value:this.noise}
      shader.uniforms.isGateBrick={value:Number(key==='brick')}
      // Restore model metres from the lining's 3 m plaster map below.
      shader.uniforms.archMap={value:this.plazaMask}
      shader.fragmentShader=portalFrame+gateTreeLight+portalSurface+shader.fragmentShader.replace('#include <lights_fragment_end>',`
        #include <lights_fragment_end>
        float transmitted=gateTransmission(portalCoordinates(vCampusPos),${clearSky},dawn);
        reflectedLight.directDiffuse*=transmitted;
        reflectedLight.directSpecular*=transmitted;`).replace('#include <opaque_fragment>',`
        outgoingLight=portalStone(outgoingLight,vCampusPos,diffuseColor.rgb,vMapUv*3.,night,clouds);
        #include <opaque_fragment>`)
    }
    if(terrace)m.onBeforeCompile=shader=>{
      campusShader(shader,this.env)
      shader.uniforms.libraryShade={value:this.groundMap}
      shader.fragmentShader='uniform sampler2D libraryShade;\n'+terraceLight+shader.fragmentShader.replace('#include <opaque_fragment>',`
        vec2 shade=texture2D(libraryShade,terraceUV(vCampusPos)).rg;
        outgoingLight=terraceFinish(outgoingLight,diffuseColor.rgb,vCampusPos,shade,night,clouds,max(max(dawn,golden),max(afternoon,twilight)));
        #include <opaque_fragment>`)
      if(key==='grass')shader.fragmentShader=turfColour+shader.fragmentShader.replace(
        '#include <color_fragment>','#include <color_fragment>\ndiffuseColor.rgb=turf(diffuseColor.rgb,.5);')
      if(key==='stone')this.wet.attach(shader)
    }
    if(beds)m.onBeforeCompile=s=>{
      campusShader(s,this.env)
      s.uniforms.galleryField={value:this.groundMap}
      s.fragmentShader='uniform sampler2D galleryField;\n'+galleryHedge+s.fragmentShader.replace('#include <opaque_fragment>',`
        float lamp=night>.001?texture2D(galleryField,vCampusPos.xz/vec2(3072.,-2048.)+.5).b:0.;
        outgoingLight=bedLight(outgoingLight,diffuseColor.rgb,vCampusPos,rain,clouds,night,lamp);
        #include <opaque_fragment>`)
    }
    if(gallery||key==='eastPanel')m.onBeforeCompile=s=>{
      campusShader(s,this.env)
      s.fragmentShader=galleryBeam+s.fragmentShader.replace('#include <lights_fragment_end>',`
        #include <lights_fragment_end>
        vec3 facingWorld=inverseTransformDirection(normal,viewMatrix);
        float cover=canopyVisibility(vCampusPos,facingWorld,sun,dot(facingWorld,sun));
        reflectedLight.directDiffuse*=cover;
        reflectedLight.directSpecular*=cover;`)
      if(!gallery)return
      s.uniforms.galleryField={value:this.groundMap}
      s.fragmentShader='uniform sampler2D galleryField;\n'+galleryLight+s.fragmentShader.replace('#include <opaque_fragment>',`
        float lamp=night>.001?texture2D(galleryField,vCampusPos.xz/vec2(3072.,-2048.)+.5).b:0.;
        outgoingLight=galleryFinish(outgoingLight,vCampusPos,diffuseColor.rgb,clouds,rain,night,lamp);
        #include <opaque_fragment>`)
    }
    if(researchDoor)m.onBeforeCompile=s=>{
      campusShader(s,this.env)
      s.uniforms.researchAxis=researchDoor.uniforms.researchAxis
      s.fragmentShader=entryFinish+s.fragmentShader.replace('#include <opaque_fragment>',`
        outgoingLight=researchFinish(outgoingLight,diffuseColor.rgb,vCampusPos,night,twilight,rain);
        #include <opaque_fragment>`)
    }
    if(laneWall)m.onBeforeCompile=s=>{
      campusShader(s,this.env)
      s.fragmentShader=laneWalls+s.fragmentShader.replace('#include <opaque_fragment>',`
        if(night>.001)outgoingLight+=night*laneBounce(vCampusPos,diffuseColor.rgb);
        #include <opaque_fragment>`)
    }
    if(arcade||foyer)m.onBeforeCompile=s=>{
      campusShader(s,this.env)
      s.uniforms.streetMap={value:this.groundMap}
      s.fragmentShader='uniform sampler2D streetMap;\n'+(foyer?foyerSpill:shopSpill)+s.fragmentShader.replace('#include <opaque_fragment>',`
        if(night>.001){
          float lamp=texture2D(streetMap,vCampusPos.xz/vec2(3072.,-2048.)+.5).b;
          outgoingLight+=night*${foyer?'entranceSpill':'marketSpill'}(diffuseColor.rgb,vCampusPos,lamp);
        }
        #include <opaque_fragment>`)
    }
    if(cafe)m.onBeforeCompile=s=>{
      campusShader(s,this.env)
      s.fragmentShader=diningAxes+diningSpill+s.fragmentShader.replace('#include <opaque_fragment>',`
        if(night>.001)outgoingLight+=night*cafeLight(vCampusPos)*(.053+diffuseColor.rgb);
        #include <opaque_fragment>`)
      if(key==='stone')this.wet.attach(s)
    }
    if(arenaSkin)m.onBeforeCompile=shader=>{
      campusShader(shader,this.env)
      shader.fragmentShader=arenaFrame+arenaMetal+shader.fragmentShader.replace('#include <opaque_fragment>',`
        outgoingLight=arenaPanel(outgoingLight,vCampusPos,vColor.rgb,night,clouds,twilight);
        #include <opaque_fragment>`)
    }
    if(pool&&!poolPane)m.onBeforeCompile=shader=>{
      campusShader(shader,this.env)
      shader.fragmentShader=poolFrame+poolMaterials+shader.fragmentShader.replace('#include <opaque_fragment>',`
        outgoingLight=poolFinish(outgoingLight,vCampusPos,vColor.rgb,night,clouds,twilight,${poolGreen?'1.':'0.'});
        #include <opaque_fragment>`)
      if(key==='stone'||key==='paving')this.wet.attach(shader)
    }
    if(lab)m.onBeforeCompile=shader=>{
      campusShader(shader,this.env)
      shader.fragmentShader=labLight+shader.fragmentShader.replace('#include <opaque_fragment>',`
        if(night>.001)outgoingLight+=night*labLights(vCampusPos)*(.024+diffuseColor.rgb);
        #include <opaque_fragment>`)
    }
    if(opal||court)m.onBeforeCompile=shader=>{
      campusShader(shader,this.env)
      if(court)shader.fragmentShader=gateLight+shader.fragmentShader
      shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
        ${opal?`
          float edge=abs(dot(normal,normalize(vViewPosition)));
          outgoingLight+=night*vec3(2.81,1.91,.98)*(.61+.39*edge);
        `:`
          if(night>.001)outgoingLight+=night*gateLights(vCampusPos)*(.027+diffuseColor.rgb);
          outgoingLight+=gateBounce(vCampusPos,clouds,rain,${clearSky})*diffuseColor.rgb;
        `}
        #include <opaque_fragment>`)
    }
    if(waterproofing)m.onBeforeCompile=shader=>{
      campusShader(shader,this.env)
      shader.uniforms.qimingNoise={value:this.noise}
      shader.fragmentShader=teachingFrame+teachingRoof+shader.fragmentShader.replace('#include <color_fragment>',`
        #include <color_fragment>
        diffuseColor.rgb=roofTint(diffuseColor.rgb,vCampusPos);`)
    }
    if(classroom||quay||deck||door||forecourt)m.onBeforeCompile=shader=>{
      campusShader(shader,this.env)
      if(quay){
        shader.uniforms.quayMasonry={value:key==='ashlar'}
        shader.uniforms.quayPath={value:key==='paving'||key==='metal'||key==='stone'}
        shader.uniforms.quayRails=this.rails
        shader.fragmentShader='uniform bool quayPath;\n'+quaySun+shader.fragmentShader.replace('#include <lights_fragment_end>',`
          #include <lights_fragment_end>
          #if NUM_DIR_LIGHTS > 0
            #if !defined(USE_SHADOWMAP) || NUM_DIR_LIGHT_SHADOWS==0
              if(quayPath&&rain<.5){
                float light=quaySunlight(vCampusPos,sun,false);
                reflectedLight.directDiffuse*=light;
                reflectedLight.directSpecular*=light;
              }
            #endif
            if(quayMasonry&&max(max(afternoon,golden),night)>.001){
              vec3 incident=directionalLights[0].color*max(0.,dot(normal,directionalLights[0].direction));
              vec3 lit=incident*BRDF_Lambert(material.diffuseColor);
              vec3 exposure=stoneExposure(vCampusPos,sun,afternoon,golden);
              reflectedLight.directDiffuse=min(reflectedLight.directDiffuse,lit*exposure);
              reflectedLight.directSpecular*=exposure;
            }
          #endif`)
      }
      const back=classroom&&key==='facingPanel'
      shader.fragmentShader=(classroom?teachingFrame+teachingSpill+(back?rearPanels:fixture?fixtureLights:''):quay?this.quayLight:deck?deckIllumination+(deckTop?bridgeSun:silver?bridgeSteel:pier?bridgeConcrete:''):forecourt?officeLocal+officeSpill:libraryFrame+entranceLight+(granite?libraryMasonry:''))+shader.fragmentShader
      if(back){
        Object.assign(shader.uniforms,this.teachingMaps)
        // The gold face has its own measured spacing. Keep the original
        // finish on the lecture hall and the backs of the classrooms.
        shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
          vec4 sheet=texture2D(map,vMapUv);
          diffuseColor*=mix(sheet,vec4(.94,.94,.92,1.),endSheet(teachingPoint(vCampusPos)).z);`)
      }
      // The low tier has no shadow map. Use the same classroom parapet
      // test as the moving pass on the end wall facing the sun.
      if(back)shader.fragmentShader=shader.fragmentShader.replace('#include <lights_fragment_end>',`
        #include <lights_fragment_end>
        #if !defined(USE_SHADOWMAP) || NUM_DIR_LIGHT_SHADOWS==0
          if(dawn>.5||${clearSky}>.001){
            vec3 wall=teachingPoint(vCampusPos);
            if(isHallCheek(wall)){
              float visible=hallExposure(wall,sun);
              reflectedLight.directDiffuse*=visible;
              reflectedLight.directSpecular*=visible;
            }
          }
        #endif`)
      if(deckTop||back){
        Object.assign(shader.uniforms,this.crowns.field)
        shader.fragmentShader=crownOcclusion+shader.fragmentShader
      }
      if(deckTop)shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`
        #include <color_fragment>
        float treeBed=treeCourse(vCampusPos,wetNoise,golden);
        if(treeBed>=0.)diffuseColor.rgb=vColor.rgb*treeBed;`).replace('#include <lights_fragment_end>',`
        #include <lights_fragment_end>
        #if NUM_DIR_LIGHTS > 0
          // Clamp the sun's unoccluded diffuse contribution. The large
          // shadow map can have already shaded this patch of paving.
          float penumbra=deckShade(vCampusPos,1.-smoothstep(.0,.8,max(clouds,max(night,twilight))),dawn,golden,afternoon);
          if(vCampusPos.y<.17&&max(afternoon,max(dawn,golden))>.5)penumbra=max(penumbra,treeShadow(vCampusPos));
          vec3 incident=directionalLights[0].color*max(0.,dot(normal,directionalLights[0].direction));
          vec3 openSun=incident*BRDF_Lambert(material.diffuseColor);
          reflectedLight.directDiffuse=min(reflectedLight.directDiffuse,openSun*(1.-.89*penumbra));
          if(golden>.5){
            float visibility=clamp(reflectedLight.directDiffuse.g/max(.0001,openSun.g),0.,1.);
            // Replace the wide generic roughness highlight with the
            // narrower, joint-filtered lobe on the sunlit paving.
            reflectedLight.directSpecular=reflectedLight.directSpecular*.29+
              pavedGlint(vCampusPos,sun,visibility,diffuseColor.rgb);
          }
        #endif`)
      shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
        ${classroom?'if(dawn>.5)outgoingLight=hallBounce(outgoingLight,vCampusPos);':''}
        ${back?'outgoingLight=rearCladding(outgoingLight,vCampusPos,vColor.rgb,max(afternoon,max(golden,dawn))>.5?treeShadow(vCampusPos):0.,'+clearSky+',false,sun);':''}
        ${deckTop?'outgoingLight=deckDay(outgoingLight,vCampusPos,'+clearSky+',false);':''}
        ${pier?'outgoingLight=pierLight(outgoingLight,vColor.rgb,vCampusPos,inverseTransformDirection(normal,viewMatrix),clouds,night,dawn,golden);':''}
        ${silver?'outgoingLight=silverRail(outgoingLight,vColor.rgb,vCampusPos,inverseTransformDirection(normal,viewMatrix),normalize(cameraPosition-vCampusPos),sun,clouds,night,twilight,dawn,golden);':''}
        ${granite?'outgoingLight=libraryStone(outgoingLight,vCampusPos,inverseTransformDirection(normal,viewMatrix),vColor.rgb,rain,twilight);outgoingLight=hallSun(outgoingLight,vCampusPos,autumn,clouds,max(max(dawn,golden),night),afternoon,false);':''}
        if(night>.001){
          vec3 spill=${fixture?'teachingFixture':classroom?'teachingLights':quay?'quayLights':deck?'bridgeLights':forecourt?'officeLights':'doorSpill'}(vCampusPos);
          outgoingLight+=night*spill*(.063+diffuseColor.rgb);
        }
        #include <opaque_fragment>`)
      if(key!=='foliage')this.wet.attach(shader)
    }
    if(gl)m.onBeforeCompile=shader=>{
      campusShader(shader,this.env,louvers)
      shader.uniforms.skyNoise={value:this.noise}
      if(shop)shader.vertexShader=shopVertex(shader.vertexShader)
      if(readingGlass){
        shader.uniforms.libraryPlanting={value:this.libraryPlanting}
        shader.uniforms.libraryView=this.libraryView.texture
        shader.vertexShader='varying vec2 lakePane;\n'+shader.vertexShader.replace(
          '#include <begin_vertex>','#include <begin_vertex>\nlakePane=uv;')
      }
      if(arenaPane)shader.uniforms.arenaGarden={value:this.arenaGarden}
      if(researchPane)Object.assign(shader.uniforms,survey.uniforms,this.research!.mirror.uniforms)
      if(towerGlass)Object.assign(shader.uniforms,this.squareMaps)
      if(teaching)Object.assign(shader.uniforms,this.teachingMaps)
      shader.fragmentShader='uniform sampler2D skyNoise;\n'+(gatePane?southGlass:shop?shopWindow:arenaPane?arenaFrame+arenaGlazing:poolPane?poolFrame+poolGlazing:readingGlass?libraryFrame+libraryGlazing+libraryBays:towerGlass?officeLocal+officeGlass:researchPane?researchGlass:teaching?teachingFrame+teachingGlass:'')+shader.fragmentShader
      // The reflection gradient follows the observer. Warm interior panes
      // stay sparse to avoid turning the whole city into a light source.
      shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
        vec3 N = inverseTransformDirection(normal,viewMatrix);
        vec3 gaze=normalize(vCampusPos-cameraPosition);
        vec3 R=reflect(gaze,N);
        // Sample the same weather as the sky. The two elevation bands
        // distinguish the distant tree line from the high blue sky.
        vec2 direction=normalize(R.xz+vec2(.0001));
        float haze=texture2D(skyNoise,R.xz*.027+R.y*.011).g;
        float row=texture2D(skyNoise,direction*.16).r;
        float sky=smoothstep(.004,.10,R.y-(row-.46)*.085);
        float rim=pow(1.-clamp(dot(-gaze,N),0.,1.),2.);
        float transmittance=smoothstep(.12,.52,diffuseColor.g);
        float silver=${key==='darkGlass'?'.18':'1.'};
        float low=1.-smoothstep(.32,.69,abs(R.y));
        float facing=clamp(dot(direction,normalize(sun.xz)),0.,1.);
        float sheen=pow(facing,27.);
        float strip=pow(facing,198.);
        float centre=pow(facing,624.);
        vec3 below=mix(vec3(.011,.026,.029),vec3(.071,.135,.121),row*haze);
        below=mix(below,vec3(.15,.145,.136),smoothstep(.05,.37,-R.y));
        vec3 blue=mix(vec3(.025,.105,.267),vec3(.268,.419,.548),exp(-abs(R.y)*4.8))*(.79+.32*haze);
        vec3 reflected=mix(below,mix(blue,vec3(.284,.348,.398),clouds*.73),sky);
        reflected+=vec3(1.,.966,.879)*(sheen*.41+strip*1.84+centre*2.3)
                   *low*sky*(1.-clouds)*transmittance*silver;
        if(golden>.5){
          float disc=clamp(dot(R,sun),0.,1.);
          vec3 westernAir=blue*vec3(.641,.768,.914)+vec3(.29,.269,.154)*exp(-abs(R.y)*5.1);
          reflected=mix(below*vec3(.972,.796,.593),westernAir,sky);
          reflected+=vec3(1.,.821,.499)*(.51*pow(disc,7.)+2.2*pow(disc,106.)+
                     5.3*pow(disc,960.))*transmittance*sky*silver;
        }
        if(dawn>.5){
          float disc=clamp(dot(R,sun),0.,1.);
          reflected=mix(below*vec3(.746,.628,.549),blue*vec3(.882,.794,.753),sky);
          vec3 ember=vec3(1.,.396,.086)*(.45*pow(disc,6.)+1.62*pow(disc,92.)+3.8*pow(disc,776.));
          reflected+=ember*transmittance*sky*silver;
        }
        reflected+=twilight*sky*exp(-abs(R.y)*5.7)*
          (vec3(.49,.134,.026)*pow(facing,5.)+vec3(.147,.054,.018));
        vec2 panel=vec2((vCampusPos.x-vCampusPos.z*.83)*.53,
                        (vCampusPos.y-.4)*.236);
        vec2 id=floor(panel);
        float rnd=${readingGlass?'textureLod(skyNoise,(id+.5)/256.,0.)':'texture2D(skyNoise,(id+.5)/256.)'}.r;
        float light=${key==='lit'?'.35+smoothstep(.12,.45,rnd)*.54':'step(.825,rnd)*.15'};
        // The recess is darker just under the slab. A narrow horizontal
        // glint suggests a row of interior lights at night.
        float floorBand=1.-smoothstep(.73,.97,fract(panel.y))*.34;
        vec3 rooms=outgoingLight*(.18+.17*rnd)*floorBand;
        vec3 tint=mix(vec3(.91,.978,1.),vec3(1.),smoothstep(.2,.8,transmittance));
        reflected*=tint*mix(.29,1.13,transmittance)*(.87+.13*rnd);
        outgoingLight=rooms+reflected*(.57+.35*rim+.19*transmittance)*(1.-night*.947);
        float lamps=smoothstep(.965,.998,cos(panel.y*6.283185+1.97))*step(.23,rnd);
        vec3 bulb=mix(vec3(1.22,.578,.179),vec3(.88,.782,.558),rnd);
        ${atrium?`
        readingLights(vCampusPos,rnd,light,bulb,lamps);
        `:''}
        outgoingLight+=night*bulb*light*(1.+lamps*1.37)*floorBand;
        ${gatePane?'outgoingLight=gatePane(outgoingLight,vCampusPos,night);':''}
        ${shop?'outgoingLight=marketWindow(outgoingLight,vCampusPos,N,gaze,night,twilight);':''}
        ${arenaPane?'outgoingLight=arenaPane(outgoingLight,vCampusPos,gaze,R,night,clouds,twilight);':''}
        ${poolPane?'outgoingLight=poolPane(outgoingLight,vCampusPos,gaze,R,night,clouds,twilight);':''}
        ${lampFace?'outgoingLight+=dawn*vec3(.94,.216,.014);':''}
        ${teaching?'outgoingLight=teachingPane(outgoingLight,vCampusPos,gaze,R,sun,night,clouds,twilight,dawn,afternoon,golden);':''}
        ${researchPane?'outgoingLight=researchWindow(outgoingLight,vCampusPos,N,gaze,R,vec3(clouds,rain,night),vec4(dawn,afternoon,golden,twilight));':''}
        ${towerGlass?'outgoingLight=officeWindows(outgoingLight,vCampusPos,N,gaze,R,night,clouds,twilight,sun,dawn,golden);':''}
        ${readingGlass?`outgoingLight=libraryWindows(outgoingLight,vCampusPos,gaze,R,N,facing,haze,night,clouds,twilight,${key==='darkGlass'?'1.':'0.'},sun*golden,afternoon,sun.y);`:''}
        #include <opaque_fragment>`)
    }
    if(teachingWall||teaching||fixture){
      const base=m.onBeforeCompile.bind(m)
      m.onBeforeCompile=(shader,renderer)=>{
        if(teachingWall)campusShader(shader,this.env)
        else base(shader,renderer)
        shader.fragmentShader=(teachingWall?teachingFrame:'')+classroomShade+shader.fragmentShader.replace('#include <lights_fragment_end>',`
          #include <lights_fragment_end>
          #if !defined(USE_SHADOWMAP) || NUM_DIR_LIGHT_SHADOWS==0
            if(rain<.5){
              vec3 p=teachingPoint(vCampusPos);
              float visible=dawn>.5&&shelteredSupport(p)?0.:bayExposure(p,teachingAxis(sun));
              reflectedLight.directDiffuse*=visible;
              reflectedLight.directSpecular*=visible;
            }
          #endif`).replace('#include <opaque_fragment>',`
          outgoingLight=classroomLight(outgoingLight,teachingPoint(vCampusPos),${clearSky},1.-max(max(dawn,night),twilight),dawn,-teachingAxis(sun).xz,${teaching?'1.':'0.'},false);
          #include <opaque_fragment>`)
      }
    }
    if(louvers){
      const base=m.onBeforeCompile.bind(m)
      m.onBeforeCompile=(shader,renderer)=>{
        if(gl)base(shader,renderer)
        else campusShader(shader,this.env,true)
        shader.fragmentShader=yimingLight+shader.fragmentShader.replace('#include <opaque_fragment>',`
          outgoingLight=yimingFinish(outgoingLight,vCampusPos,sun,night,clouds,twilight);
          #include <opaque_fragment>`)
      }
    }
    this.items.set(cache,m)
    return m
  }
  floor(kind:Fabric,offset=0,area:''|'hill-lawn'|'running-track'|'avenue'|'avenue-lawn'|'mapped-lawn'|'west-park'|'library-bank'|'west-entry-8'='') {
    const cache='floor-'+kind+offset+area
    const existing=this.items.get(cache)
    if(existing)return existing
    if(area==='avenue-lawn'){
      const bed=new T.MeshStandardMaterial({name:cache,vertexColors:true,roughness:1})
      bed.userData.physicalArea=area
      bed.customProgramCacheKey=()=>area
      bed.onBeforeCompile=s=>{
        campusShader(s,this.env)
        Object.assign(s.uniforms,this.bedMaps)
        s.fragmentShader=soil+s.fragmentShader.replace('#include <opaque_fragment>',
          sunlitBed+'\n#include <opaque_fragment>')
      }
      this.items.set(cache,bed)
      return bed
    }
    const avenue=area==='avenue'
    const track=area==='running-track'
    const road=kind==='road'
    const gate=kind==='southPaving',arch=kind==='archPaving',yard=kind==='westYard'
    const youth=kind==='youthPaving',market=kind==='marketPaving'
    const arena=kind==='arenaPaving',knowledge=kind==='knowledgePaving'||kind==='inlayPaving',swim=kind==='swimPaving'
    const grass=kind==='grass',court=kind==='residencePaving',square=kind==='officePaving'
    const m=new T.MeshStandardMaterial({
      vertexColors:true,side:T.FrontSide,map:this.texture(kind),roughness:grass?.99:.85,
      polygonOffset:offset!==0,polygonOffsetFactor:offset*.007,polygonOffsetUnits:offset*.5
    })
    m.name=cache
    if(area)m.userData.physicalArea=area
    this.layer(m,kind)
    const cycles=square||youth||arena||knowledge||market||area==='west-park'
    if(road)m.userData.physicalArea='road'
    if(gate)m.userData.physicalArea='south-stone'
    if(youth)m.userData.physicalArea='cafe-entry'
    if(court)m.userData.physicalArea=area||'courtyard'
    if(square)m.userData.physicalArea='office-entry'
    if(market)m.userData.physicalArea='market-entry'
    if(knowledge){
      m.userData.physicalArea='knowledge-entry'
      // SCU 35705. Keep the warmer response of the textured brick and
      // the stone's lower blue response local to the low western sun.
      // The same uniform is shared with the moving pass.
      m.userData.sunsetPavingTint={value:kind==='inlayPaving'?
        new T.Vector3(1.02,.935,.812):new T.Vector3(1.39,1.42,1.31)}
      // Daylight range from the square in SCU 1702, 34851 and the aerial.
      m.userData.plazaPavers={value:+(kind==='knowledgePaving')}
      m.userData.dayPavingTint={value:kind==='inlayPaving'?
        new T.Vector3(.557,.51,.492):new T.Vector3(.565,.603,.665)}
    }
    if(arena)m.userData.physicalArea='arena-entry'
    if(swim)m.userData.physicalArea='swim-entry'
    m.customProgramCacheKey=()=>area==='west-park'?area:avenue?'avenue':track?'running-track':road?'road':yard?'west-yard':arch?'arch-walk':gate?'south-walk':market?'shop-ground':youth?'youth-ground':arena?'arena-ground':swim?'swim-ground':grass?'lawn-ground':knowledge?'knowledge-ground':square?'office-ground':court?'gate-ground':'hard-ground'
    m.onBeforeCompile=s=>{
      campusShader(s,this.env)
      if(cycles)Object.assign(s.uniforms,this.parking(m.userData.physicalArea))
      s.uniforms.groundMap={value:this.groundMap}
      s.uniforms.noiseMap={value:this.noise}
      if(road)Object.assign(s.uniforms,{lawnCircle:this.island},this.drive.uniforms)
      Object.assign(s.uniforms,this.crowns.field,this.roots.field)
      if(avenue||knowledge)Object.assign(s.uniforms,this.teachingMaps)
      if(knowledge){
        s.uniforms.sunsetPavingTint=m.userData.sunsetPavingTint
        s.uniforms.dayPavingTint=m.userData.dayPavingTint
        s.uniforms.plazaPavers=m.userData.plazaPavers
      }
      if(arch)s.uniforms.archMap={value:this.plazaMask}
      if(grass){
        s.uniforms.libraryBank={value:+(area==='library-bank')}
        s.uniforms.meadow={value:this.meadow}
        s.uniforms.districtMap=this.district.field
        s.uniforms.districtLamps=this.district.streets.map
      }
      s.fragmentShader=(square?labFinish:'')+(knowledge?landingFinish:'')+(road?islandRoad:'')+(yard?yardShade:'')+(avenue?teachingFrame+avenueStone:knowledge?avenueStone:'')+crownOcclusion+contactLight+rootLight+laneFloor+(track?trackSurface:'')+(market?shopFloor:'')+(arch?archGround:'')+(cycles?cycleShade(m.userData.physicalArea):'')+(grass?turfColour+labVerge+lawnColour+meadowLight+districtLight:'')+(gate?southLight:youth?diningAxes+diningSpill:arena?arenaFrame+arenaGround:swim?poolFrame+poolApron:knowledge?teachingFrame+teachingSpill:court?gateLight:square?officeLocal+officeSpill:'')+'uniform sampler2D groundMap, noiseMap;\n'+s.fragmentShader
      s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>',`
        #include <color_fragment>
        ${square?'vec4 labStone=labPavers(diffuseColor.rgb,vCampusPos,noiseMap,sun,(1.-night)*(1.-clouds),rain);diffuseColor.rgb*=labStone.rgb;':''}
        ${knowledge?'diffuseColor.rgb=landingSlabs(diffuseColor.rgb,vCampusPos,golden,'+clearSky+',noiseMap);':''}
        vec2 uvWorld = vCampusPos.xz;
        vec2 groundUV = uvWorld / vec2(3072.,-2048.) + .5;
        vec3 sh = texture2D(groundMap,clamp(groundUV,.0001,.9999)).rgb;
        sh=mix(sh,vec3(1.,1.,0.),smoothstep(.457,.498,max(abs(groundUV.x-.5),abs(groundUV.y-.5))));
        float detail = texture2D(noiseMap,uvWorld*.000165).r*.66+texture2D(noiseMap,uvWorld*.00078).g*.34;
        ${road?'diffuseColor.rgb*=ringTone(vCampusPos,noiseMap);':''}
        ${track?'diffuseColor.rgb*=trackColour(uvWorld,noiseMap);':''}
        ${market?'diffuseColor.rgb=marketStone(diffuseColor.rgb,uvWorld);':''}
        ${arch?archFloor:''}
        ${grass?`
        diffuseColor.rgb=lawnPaint(diffuseColor.rgb,vCampusPos,noiseMap,detail);
        diffuseColor.rgb=knollGrass(diffuseColor.rgb,uvWorld,noiseMap);
        diffuseColor.rgb*=labGrass(vCampusPos,autumn,clouds)*districtScale(uvWorld,${districtSun},1.);
        diffuseColor.rgb*=grassShade(uvWorld,(1.-night)*(1.-max(max(twilight,afternoon),max(dawn,golden)))*(1.-.88*clouds),afternoon);`:`
        diffuseColor.rgb *= (1.-rain*.24)*(.94+.12*detail);`}
      `)
      s.fragmentShader=s.fragmentShader.replace('#include <roughnessmap_fragment>',`
        #include <roughnessmap_fragment>
        ${arch?'float polish=archPolish(vCampusPos);roughnessFactor=mix(roughnessFactor,.65+.10*detail,polish);':''}
        roughnessFactor=mix(roughnessFactor,.12+.19*detail,rain*${grass?'.35':'1.'});`)
      s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
        float ao=${youth||arena||swim||knowledge?'.484+.516*sh.r':'.25+.75*sh.r*sh.r'};
        float mottling=texture2D(noiseMap,uvWorld*.017).r;
        float leafShade=smoothstep(.12,.53,1.-sh.g)*(1.-smoothstep(.79,.99,1.-sh.g));
        sh.g+=leafShade*(mottling-.43)*.225;
        float directShade=1.-(1.-sh.g)*.91*(1.-night)*(1.-.75*clouds)*(1.-max(max(twilight,afternoon),max(dawn,golden)));
        ${arch?'outgoingLight+=archHaze(normalize(cameraPosition-vCampusPos),sun,polish,rain,clouds);':''}
        outgoingLight*=ao*mix(${youth?'vec3(.43,.49,.59)':arena?'vec3(.259,.391,.581)':swim?'vec3(.56,.635,.723)':knowledge?'vec3(.552,.634,.751)':square?'vec3(.421,.48,.613)':'vec3(.159,.24,.359)'},vec3(1.),directShade);
        ${avenue||knowledge?'outgoingLight=avenueTiles(outgoingLight,teachingPoint(vCampusPos),'+clearSky+');':''}
        ${arch?'if(night>.001)outgoingLight+=night*entryLight(archLocal(vCampusPos),vCampusPos.y)*(.08+diffuseColor.rgb);':''}
        ${gate?'outgoingLight=southFinish(southApron(outgoingLight,clouds,rain,night),vCampusPos,diffuseColor.rgb,night);':''}
        ${youth?'if(night>.001)outgoingLight+=night*cafeLight(vCampusPos)*(.095+diffuseColor.rgb);':''}
        ${track?'outgoingLight=trackFinish(outgoingLight,diffuseColor.rgb,uvWorld,night);':''}
        ${arena?'outgoingLight=arenaTiles(outgoingLight,vCampusPos,night);':''}
        ${swim?'outgoingLight=poolGround(outgoingLight,vCampusPos,night);':''}
        ${knowledge?'if(night>.001)outgoingLight+=night*teachingLights(vCampusPos)*(.09+diffuseColor.rgb);':''}
        ${square?'if(night>.001)outgoingLight+=night*officeLights(vCampusPos)*(.035+diffuseColor.rgb);':''}
        ${court?`
          outgoingLight+=apronSky(clouds,rain,${clearSky})*eightSky(eighthPoint(vCampusPos))*diffuseColor.rgb;
          if(night>.001)outgoingLight+=night*gateLights(vCampusPos)*(.027+diffuseColor.rgb);`:''}
        ${avenue||knowledge?'if(night>.001)sh.b=avenueNight(teachingPoint(vCampusPos),sh.b);':''}
        if(night>.001)sh.b=courtyardPool(vCampusPos,sh.b,${grass?'true':'false'});
        // Light falls on the walk. Lawns along the abutments catch only a muted spill.
        outgoingLight+=night*sh.b*vec3(1.49,.745,.274)*${grass?'(.019+diffuseColor.rgb*.18)':market?'(.089+diffuseColor.rgb*.496)':'(.143+diffuseColor.rgb)'};
        ${grass?'':`
          float ripple=texture2D(noiseMap,uvWorld*.08+clock*.017).r;
          float glint=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);
          outgoingLight+=rain*vec3(.24,.30,.39)*glint*(.3+ripple*.7)*(.1+detail);
        `}
        ${cycles?'outgoingLight*=parkedShade(vCampusPos,(1.-night)*(1.-max(max(twilight,afternoon),max(dawn,golden)))*(1.-clouds));':''}
        ${grass?`
          outgoingLight+=.33*cityGlow(vCampusPos.xz,night);
          // Sun-facing turf by the library, SCU 35780. The normal blends
          // into the flat lawn at the top of the bank.
          if(libraryBank>.5&&afternoon>.5&&autumn<.5){
            vec3 slope=inverseTransformDirection(normalize(vNormal),viewMatrix);
            float facing=dot(slope.xz,sun.xz);
            vec3 turfTone=mix(vec3(.46,.427,.162),vec3(.93,.516,.11),smoothstep(.097,.35,facing));
            outgoingLight*=mix(vec3(1.),turfTone,smoothstep(.004,.088,facing));
          }`:''}
        if(max(afternoon,max(dawn,golden))>.5){
          vec3 cover=mix(vec3(1.),vec3(.287,.432,.652),treeShadow(vCampusPos));
          outgoingLight*=${knowledge?'landingShade(cover,vCampusPos,shadeAxes)':'cover'};
        }
        ${road?'outgoingLight*=underCars(uvWorld,sun,(1.-night)*(1.-clouds)*(1.-rain));':''}
        ${yard?'outgoingLight*=westSeatShade(vCampusPos.xz);':''}
        outgoingLight*=groundContact(vCampusPos)*plantFoot(vCampusPos,${grass?'true':'false'},${clearSky});
        #include <opaque_fragment>`)
      if(!grass)this.wet.attach(s,square?'labStone.a':'0.')
    }
    this.items.set(cache,m)
    return m
  }
}
