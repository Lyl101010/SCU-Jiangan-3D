import {softPaint} from './roadPaint'
import {labFinish} from './labApron'
import {artLight} from './artLight'
import {artPaving} from './artPaving'
import {islandRoad} from './islandRoad'
import {yardShade} from './westPaving'
import {crownOcclusion} from './crownShade'
import {graniteLight} from './canalLight'
import {hillPaving,hillSandMotion} from './hillLight'
import {districtLight,districtSun} from './district'
import {meadowMotion} from './meadowLight'
import {whiteLight} from './whiteLight'
import { labLight } from './labLight'
import {southGlass,southLight,gateMineral} from './southLight'
import {bridgeSun} from './bridgeSun'
import { deckIllumination,bridgeSteel,bridgeConcrete,entranceLight,libraryFrame } from './twilight'
import { shopVertex,shopWindow,shopSpill,shopFloor } from './marketLight'
import {visitorLight} from './visitorLight'
import { diningAxes,diningSpill } from './diningLight'
import { officeGlass,officeLocal,officeSpill } from './mingyuanLight'
import {entryFinish,researchGlass} from './researchGlass'
import { teachingFrame,teachingGlass,teachingSpill,rearPanels,classroomShade } from './qimingLight'
import {foldVarying,louvreFinish} from './louvreFinish'
import {bridgeFinish,finishVarying} from './linkFinish'
import {serviceGlass,serviceGrille,serviceVarying} from './serviceGlass'
import {westGlass,westVarying} from './westGlass'
import {eastGlass,eastVarying} from './eastGlass'
import {thirdGlass} from './thirdGlass'
import {gallerySpan,galleryLight,galleryBeam,galleryHedge,facadeLight,shadeStart,shadePoint,shadeLight} from './eastFinish'
import {movingBed} from './avenueBed'
import {fixtureLights} from './pathLamp'
import {avenueStone,clearSky} from './avenueLight'
import {landingFinish} from './landingFinish'
import { arenaFrame,arenaGlazing,arenaMetal,arenaGround } from './arenaLight'
import { poolFrame,poolGlazing,poolMaterials,poolApron } from './swimLight'
import { yimingCoverage,yimingLight } from './yimingLight'
import { labVerge, lawnColour, turfColour } from './foliage'
import { contactLight } from './contact'
import {rootLight} from './rootShade'
import { cycleShade,rows } from './cycleShade'
import { quaySun,quayPath } from './quayStone'
import { terraceLight,terraceSprigs,quayMaterials } from './terraceLight'
import { foyerSpill } from './foyerLight'
import { gateLight,laneWalls,laneFloor } from './westLight'
import { portalFrame } from './gateMasonry'
import {libraryCourseLines,libraryMotionBars} from './libraryMotion'
import { libraryGlazing,libraryBays,rimLight } from './libraryLight'
import * as T from 'three'
import {movingTrack} from './trackSurface'
import {porchLight} from './entryShade'
import {archGround} from './archPaving'
import {gateTreeLight} from './archCanopy'
import type { Materials } from './materials'

/** An in-motion path for software rasterizers. It uses the same camera,
 * geometry, vertex colours, foliage and map coordinates as the regular path.
 * Compute the light direction once per vertex. Keep the precomputed shade
 * and light pools even when a full shadow pass would be too expensive. */
const vertex=/* glsl */`
#include <fog_pars_vertex>
${shadeStart}
varying vec3 tint;
varying vec2 coord;
varying float facing;
varying vec3 surfacePos;
#ifdef PAVING_COORDS
  varying vec2 pavingUV;
#endif
#ifdef YIMING_FINS
  ${yimingCoverage}
#endif
#ifdef CAUSEWAY
  varying vec2 canalUV;
#endif
#ifdef LIBRARY_STONE
  varying vec2 courses;
#endif
#ifdef READING_ROOM
  varying vec2 lakePane;
#endif
uniform vec3 sunDirection;
#if defined(SURFACE_NORMAL) || defined(READING_ROOM) || defined(OFFICE_GLASS) || defined(RESEARCH_GLASS) || defined(TEACHING_GLASS) || defined(POOL_GLASS) || defined(ARENA_GLASS) || defined(SHOP_GLASS)
  varying vec3 paneNormal;
#endif
#ifdef DISTANT_BUILDINGS
  attribute float kind;
  varying float surface;
#endif
void main(){
  vec4 p=vec4(position,1.);
  vec3 n=normal;
  tint=color.rgb;
  #ifdef DISTANT_BUILDINGS
    tint*=tint;
    surface=kind>3.5?-1.:kind;
  #endif
  #if defined(USE_INSTANCING_COLOR) && (defined(READING_ROOM) || defined(TEACHING_GLASS) || defined(PAIRED_INPUT))
    // A negative red channel marks the original, already transformed mesh.
    // Leave its position, normal and colour exactly as on the plain path.
    if(instanceColor.r>=0.){
  #endif
  #ifdef USE_INSTANCING
    p=instanceMatrix*p;
    n=normalize(mat3(instanceMatrix)*n);
  #endif
  #ifdef USE_INSTANCING_COLOR
    tint*=instanceColor;
  #endif
  #if defined(USE_INSTANCING_COLOR) && (defined(READING_ROOM) || defined(TEACHING_GLASS) || defined(PAIRED_INPUT))
    }
  #endif
  #ifdef PAVING_COORDS
    pavingUV=uv;
  #endif
  vec4 world=modelMatrix*p;
  surfacePos=world.xyz;
  #ifdef YIMING_FINS
    vYimingFace=world.xz;
  #endif
  vec3 normalWorld=normalize(mat3(modelMatrix)*n);
  facing=dot(normalWorld,sunDirection);
  ${shadePoint}
  #if defined(SURFACE_NORMAL) || defined(READING_ROOM) || defined(OFFICE_GLASS) || defined(RESEARCH_GLASS) || defined(TEACHING_GLASS) || defined(POOL_GLASS) || defined(ARENA_GLASS) || defined(SHOP_GLASS)
    paneNormal=normalWorld;
  #endif
  #ifdef LIBRARY_STONE
    courses=uv;
  #endif
  #ifdef READING_ROOM
    lakePane=uv;
  #endif
  #ifdef CAUSEWAY
    canalUV=uv;
  #endif
  coord=world.xz/vec2(3072.,-2048.)+.5;
  vec4 mvPosition=viewMatrix*world;
  gl_Position=projectionMatrix*mvPosition;
  #include <fog_vertex>
}`
const fragment=/* glsl */`
#include <fog_pars_fragment>
${shadeLight}
#if (defined(ACES_RESPONSE) || defined(TEACHING_GLASS) || defined(DECK_TILES)) && !defined(TONE_MAPPING)
  #include <tonemapping_pars_fragment>
#endif
varying vec3 tint;
varying vec2 coord;
varying float facing;
varying vec3 surfacePos;
#ifdef PAVING_COORDS
  varying vec2 pavingUV;
#endif
uniform float night,clouds,rain,twilight,dawn,afternoon,golden;
#if defined(DECK_TILES) || defined(ARCH_PAVING) || defined(ROAD_PAVING) || defined(MAPPED_LAWN) || defined(PLAZA_COURSES) || defined(OFFICE_PAVING)
  uniform vec3 sunDirection;
#endif
  #if defined(DECK_TILES) || defined(ARCH_PAVING) || defined(ROAD_PAVING) || defined(MAPPED_LAWN) || defined(PLAZA_COURSES) || defined(OFFICE_PAVING)
    // Flat dielectric GGX term. At very low sun the diffuse term alone
    // loses the sky-facing edge of every stone when the camera moves.
    float groundGlare(vec3 eye,vec3 light,float roughness,vec3 n){
      vec3 halfDir=normalize(light+eye);
      float l=max(dot(light,n),0.),v=max(dot(eye,n),0.);
      float a=roughness*roughness,k=a*a;
      float nh=max(dot(halfDir,n),0.);
      float d=1.-nh*nh*(1.-k);
      float masking=l*sqrt(k+(1.-k)*v*v)+v*sqrt(k+(1.-k)*l*l);
      float f=1.-clamp(dot(eye,halfDir),0.,1.);
      return (.04+.96*f*f*f*f*f)*.159155*k*l/max(.000001,d*d*masking);
    }
    float groundGlare(vec3 eye,vec3 light,float roughness){
      return groundGlare(eye,light,roughness,vec3(0.,1.,0.));
    }
  #endif
#ifdef ROAD_PAVING
  uniform sampler2D roadNormal;
  uniform vec3 roadRelief;
  vec3 asphaltNormal(vec2 p){
    vec2 dx=dFdx(p),dy=dFdy(p);
    float amount=roadRelief.z*(1.-smoothstep(.029,.19,max(length(dx),length(dy))));
    if(amount<=.001)return vec3(0.,1.,0.);
    // Road UVs are world XZ. On the flat surface, the normal map's
    // green channel follows +Z and its blue channel points upwards.
    vec2 r=roadRelief.xy;
    vec3 n=textureGrad(roadNormal,p*r,dx*r,dy*r).xzy*2.-1.;
    return normalize(vec3(amount*n.x,n.y,amount*n.z));
  }
#endif
#ifndef READING_ROOM
  ${turfColour}
  #ifdef MAPPED_LAWN
    ${lawnColour}
  #endif
#endif
#ifdef DISTANT_BUILDINGS
  varying float surface;
#elif defined(GROUND_SURFACE)
  const float surface=float(GROUND_SURFACE);
#elif defined(TEACHING_SOLID)
  const float surface=1.;
#else
  uniform float surface;
#endif
#if defined(DECK_TILES) || defined(AVENUE_LIGHTS) || defined(EAST_PAVING) || defined(ROAD_PAVING) || defined(MAPPED_LAWN) || defined(PLAZA_COURSES) || defined(OFFICE_PAVING)
  uniform vec3 groundSky,groundBeam;
#endif
uniform sampler2D ground;
#if defined(EAST_PAVING) || defined(ARCH_PAVING) || defined(ROAD_PAVING) || defined(MAPPED_LAWN) || defined(PLAZA_COURSES) || defined(OFFICE_PAVING)
  uniform sampler2D groundNoise;
  uniform float clock;
#endif
#ifdef TEACHING_SOLID
  uniform bool schoolWall;
#elif defined(TEACHING_GLASS)
  const bool schoolWall=false;
#endif
#if defined(ENTRY_PAVING) || defined(TEACHING_GLASS)
  uniform sampler2D entryMap;
  uniform mat3 entryUV;
#endif
#ifdef DECK_TILES
  uniform sampler2D mosaicTiles,courseNoise;
  // Same 118 columns by three rows per deck, including the granite bands.
  // Filter the edge at screen scale before individual fields disappear.
  vec3 deckPattern(vec3 p){
    vec2 q=bridgeUV(p);
    float pitch=379./118.;
    vec2 field=vec2(q.x+379.,abs(q.y)-8.5);
    vec2 st=vec2(field.x,field.y+.5*pitch);
    vec2 tile=abs(fract(st/pitch)-.5)*pitch;
    vec2 pixel=fwidth(st);
    vec2 width=clamp(pixel,vec2(.015),vec2(1.1));
    vec2 cover=1.-smoothstep(vec2(1.241)-.5*width,vec2(1.241)+.5*width,tile);
    float inset=cover.x*cover.y;
    float blur=smoothstep(.6,3.5,max(pixel.x,pixel.y));
    float inside=step(abs(p.y-.18),.002)*step(-379.,q.x)*step(q.x,0.)*step(abs(field.y),pitch*1.5);
    vec3 tiles=texture2D(mosaicTiles,st/2.482).rgb;
    return mix(vec3(1.),(.905*tiles+.018),inside*mix(inset,.59,blur));
  }
#endif
void main(){
  float sun=max(gl_FrontFacing?facing:-facing,0.);
  // GATE_TREES
  #ifdef FACADE_SHADOW
    if(rain<.5)sun=facadeSun(sun);
    #if defined(SHOP_PAVING) && defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
      if(!receiveShadow&&night+rain+dawn+twilight+afternoon+golden<.01)sun*=arcadeSun(surfacePos.xz);
    #elif defined(WEST_APRON) && defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
      // Before the first shadow render, the two wings block the entire
      // apron at the default sun angle. Keep the sky and reflected light.
      if(!facadeDepth()&&night+rain+dawn+twilight+afternoon+golden<.01)sun=0.;
    #endif
  #endif
  vec3 rgb=tint*(vec3(.329,.366,.404)+sun*vec3(.856,.747,.569)*(1.-clouds*.70));
  rgb*=mix(vec3(1.),vec3(.10,.149,.25),night)*(1.-rain*.25);
  if(golden>.5)rgb=tint*(vec3(.248,.263,.303)+sun*vec3(1.539,.894,.33));
  if(dawn>.5)rgb=tint*(vec3(.201,.229,.286)+sun*vec3(1.257,.579,.162));
  if(twilight>.5)rgb=tint*(vec3(.145,.159,.222)+sun*vec3(.437,.168,.058));
  // Distant meshes can contain both grass and glass. A regular local
  // draw already has a fixed role, even if its phase or texture changes.
  #if defined(DISTANT_BUILDINGS) || defined(GROUND_SURFACE)
  #if !defined(READING_ROOM) && !defined(MAPPED_LAWN)
    if(surface<-.5)rgb=turf(rgb,.5);
  #endif
  if(surface<.5){
    vec3 sh=texture2D(ground,coord).rgb;
    #ifdef LANE_FLOOR
      if(night>.001)sh.b=courtyardPool(surfacePos,sh.b,surface<-.5);
    #endif
    #if defined(EAST_PAVING) || defined(ARCH_PAVING) || defined(ROAD_PAVING) || defined(MAPPED_LAWN) || defined(PLAZA_COURSES) || defined(OFFICE_PAVING)
      float detail=texture2D(groundNoise,surfacePos.xz*.000165).r*.66+
        texture2D(groundNoise,surfacePos.xz*.00078).g*.34;
    #endif
    #ifdef ARCH_PAVING
      vec3 apron=plazaShade(surfacePos);
      sh.rg=archContact(sh.rg,apron.rg);
    #endif
    float direct=(1.-sh.g)*(1.-night)*(1.-clouds*.69)*(1.-max(max(twilight,afternoon),max(dawn,golden)));
    #ifdef AVENUE_LIGHTS
      // Match the hemispheric term, sun and lamp falloff at rest.
      // Paving changes the colour reflected from the lamp as well.
      #ifdef PLAZA_COURSES
        vec3 groundTint=tint*texture2D(entryMap,(entryUV*vec3(pavingUV,1.)).xy).rgb;
        groundTint=landingSlabs(groundTint,surfacePos,golden,${clearSky},groundNoise);
        groundTint*=(.94+.12*detail)*(1.-rain*.24);
        float rough=mix(.85,.12+.19*detail,rain);
        rgb=groundTint*(groundSky+groundBeam*sun)*.31831;
        rgb+=groundBeam*groundGlare(normalize(cameraPosition-surfacePos),sunDirection,rough);
      #else
        vec3 groundTint=tint*texture2D(entryMap,(entryUV*vec3(surfacePos.xz,1.)).xy).rgb*(1.-rain*.24);
        rgb=groundTint*(groundSky+groundBeam*sun)*.31831;
      #endif
      #ifdef KNOWLEDGE_PAVING
        rgb*=(.484+.516*sh.r)*mix(vec3(1.),vec3(.552,.634,.751),direct*.91);
      #else
        rgb*=(.25+.75*sh.r*sh.r)*mix(vec3(1.),vec3(.159,.24,.359),direct*.91);
      #endif
    #elif defined(EAST_PAVING) || defined(OFFICE_PAVING)
      vec3 groundTint=tint*texture2D(entryMap,(entryUV*vec3(pavingUV,1.)).xy).rgb;
      #ifdef SHOP_PAVING
        groundTint=marketStone(groundTint,surfacePos.xz);
      #endif
      #ifdef OFFICE_PAVING
        groundTint*=labPavers(groundTint,surfacePos,groundNoise,sunDirection,(1.-night)*(1.-clouds),rain).rgb;
      #endif
      groundTint*=(1.-rain*.24)*(.94+.12*detail);
      rgb=groundTint*(groundSky+groundBeam*sun)*.31354;
      #ifdef OFFICE_PAVING
        rgb+=groundBeam*groundGlare(normalize(cameraPosition-surfacePos),sunDirection,mix(.85,.12+.19*detail,rain));
        rgb*=(.25+.75*sh.r*sh.r)*mix(vec3(1.),vec3(.421,.48,.613),direct*.91);
      #else
        rgb*=(.25+.75*sh.r*sh.r)*mix(vec3(1.),vec3(.159,.24,.359),direct*.91);
      #endif
    #elif defined(ARCH_PAVING) || defined(ROAD_PAVING)
      vec3 eye=normalize(cameraPosition-surfacePos);
      vec3 groundTint=tint*texture2D(entryMap,(entryUV*vec3(surfacePos.xz,1.)).xy).rgb;
      float rough=.85;
      vec3 slope=vec3(0.,1.,0.);
      #ifdef ARCH_PAVING
        float strip=archPolish(surfacePos);
        float moss=smoothstep(.27,.77,detail+.27*(texture2D(groundNoise,surfacePos.xz*.007).r-.54))*(1.-apron.b);
        groundTint*=mix(vec3(1.),vec3(.69,.91,.32),moss);
        rough=mix(.85,.65+.10*detail,strip);
      #else
        groundTint*=ringTone(surfacePos,groundNoise);
        slope=asphaltNormal(surfacePos.xz);
        sun=max(0.,sun+dot(slope-vec3(0.,1.,0.),sunDirection));
      #endif
      groundTint*=(.94+.12*detail)*(1.-rain*.24);
      rough=mix(rough,.12+.19*detail,rain);
      rgb=groundTint*(groundSky+groundBeam*sun)*.31831;
      rgb+=groundBeam*groundGlare(eye,sunDirection,rough,slope);
      #ifdef ARCH_PAVING
        rgb+=archHaze(eye,sunDirection,strip,rain,clouds);
      #endif
      rgb*=(.25+.75*sh.r*sh.r)*mix(vec3(1.),vec3(.159,.24,.359),direct*.91);
    #elif defined(MAPPED_LAWN)
      vec3 patchTint=tint*texture2D(entryMap,(entryUV*vec3(surfacePos.xz,1.)).xy).rgb;
      vec3 groundTint=lawnPaint(patchTint,surfacePos,groundNoise,detail);
      float rough=mix(.99,.12+.19*detail,.35*rain);
      rgb=groundTint*(groundSky+groundBeam*sun)*.31831;
      rgb+=groundBeam*groundGlare(normalize(cameraPosition-surfacePos),sunDirection,rough);
      float mottling=texture2D(groundNoise,surfacePos.xz*.017).r;
      float edge=smoothstep(.12,.53,1.-sh.g)*(1.-smoothstep(.79,.99,1.-sh.g));
      direct=(1.-sh.g-edge*(mottling-.43)*.225)*(1.-night)*(1.-.75*clouds)*(1.-max(max(twilight,afternoon),max(dawn,golden)));
      rgb*=(.25+.75*sh.r*sh.r)*mix(vec3(1.),vec3(.159,.24,.359),direct*.91);
    #elif defined(ARENA_PAVING)
      rgb*=(.484+.516*sh.r)*mix(vec3(1.),vec3(.291,.409,.585),direct);
    #else
      rgb*=(.26+.74*sh.r*sh.r)*(.99-.72*direct);
    #endif
    // ENTRY_REFLECTION
    #ifdef ARCH_PAVING
      if(night>.001)rgb+=night*(.08+groundTint)*entryLight(archLocal(surfacePos),surfacePos.y);
    #endif
    #ifdef AVENUE_LIGHTS
      if(night>.001)sh.b=avenueNight(teachingPoint(surfacePos),sh.b);
    #endif
    #if defined(AVENUE_LIGHTS) && !defined(PLAZA_COURSES)
      if(night>.001)rgb+=night*sh.b*(.143+groundTint)*vec3(1.49,.745,.274);
    #elif defined(EAST_PAVING) || defined(ARCH_PAVING) || defined(ROAD_PAVING) || defined(PLAZA_COURSES) || defined(OFFICE_PAVING)
      #ifdef SHOP_PAVING
        rgb+=night*sh.b*(.089+groundTint*.496)*vec3(1.49,.745,.274);
      #else
        rgb+=night*sh.b*(.143+groundTint)*vec3(1.49,.745,.274);
      #endif
      if(rain>.001){
        float ripple=texture2D(groundNoise,surfacePos.xz*.08+clock*.017).r;
        #ifdef ROAD_PAVING
          float incidence=dot(eye,slope);
        #else
          float incidence=normalize(cameraPosition-surfacePos).y;
        #endif
        float glint=pow(1.-clamp(incidence,0.,1.),3.);
        rgb+=rain*vec3(.24,.30,.39)*glint*(.3+ripple*.7)*(.1+detail);
      }
    #ifdef ROAD_PAVING
      rgb*=underCars(surfacePos.xz,sunDirection,(1.-night)*(1.-clouds)*(1.-rain));
    #endif
    #elif defined(MAPPED_LAWN)
      rgb+=night*sh.b*(.019+groundTint*.18)*vec3(1.49,.745,.274);
    #else
      rgb+=night*sh.b*(.143+tint)*vec3(1.49,.745,.274)*(surface<-.5?.114:1.);
    #endif
  }
  #endif
  #if defined(ENTRY_PAVING) && !defined(AVENUE_LIGHTS) && !defined(EAST_PAVING) && !defined(OFFICE_PAVING) && !defined(ARCH_PAVING) && !defined(ROAD_PAVING) && !defined(MAPPED_LAWN)
    #ifdef PAVING_COORDS
      vec2 surfaceUV=pavingUV;
    #else
      vec2 surfaceUV=surfacePos.xz;
    #endif
    vec3 pavingTint=texture2D(entryMap,(entryUV*vec3(surfaceUV,1.)).xy).rgb;
    rgb*=pavingTint;
  #endif
  #ifdef DECK_TILES
    rgb*=deckPattern(surfacePos);
    float treeBed=treeCourse(surfacePos,courseNoise,golden);
    if(treeBed>=0.){
      // Match the stationary MeshStandardMaterial only on the tree walk.
      rgb=tint*treeBed*(groundSky+groundBeam*sun)*.31354;
      rgb+=groundBeam*groundGlare(normalize(cameraPosition-surfacePos),sunDirection,.85)*mix(1.,.29,golden);
    }
    rgb=deckDay(rgb,surfacePos,${clearSky},true);
    float shade=deckShade(surfacePos,1.-smoothstep(.0,.8,max(clouds,max(night,twilight))),dawn,golden,afternoon);
    if(surfacePos.y<.17&&max(afternoon,max(dawn,golden))>.5)shade=max(shade,treeShadow(surfacePos));
    rgb*=mix(vec3(1.),vec3(.403,.452,.541),shade);
    if(golden>.5){
      // Balance the motion pass against the stationary bridge at
      // sunset before adding its directional highlight.
      float angle=clamp(normalize(cameraPosition-surfacePos).y,0.,1.);
      float shallow=1.-smoothstep(.13,.34,angle);
      if(surfacePos.y>=.17&&surfacePos.y<=.2)
        rgb*=mix(vec3(1.09,1.14,1.17),vec3(1.29,1.30,1.24),shallow);
      rgb+=pavedGlint(surfacePos,sunDirection,1.-shade,tint);
    }
  #endif
  #ifndef GROUND_SURFACE
  #ifndef TEACHING_SOLID
  if(surface>1.5){
    // Closely match the darker ground and blue sky bands on angled glazing.
    vec3 view=cameraPosition-surfacePos;
    float distanceToEye=max(1.,length(view));
    float sky=smoothstep(-.04,.12,-view.y/distanceToEye);
    vec2 windowUV=vec2((surfacePos.x-surfacePos.z*.83)*.53,(surfacePos.y-.4)*.236);
    vec2 cell=fract(windowUV);
    float variation=fract(dot(floor(windowUV),vec2(.431,.657)));
    float silver=smoothstep(.11,.48,tint.g);
    float high=clamp(-view.y/distanceToEye*1.65,0.,1.);
    vec3 blue=mix(vec3(.239,.396,.538),vec3(.032,.109,.242),high);
    vec3 reflected=mix(vec3(.024,.043,.041),mix(blue,vec3(.22,.27,.32),clouds*.72),sky);
    float edge=smoothstep(.75,.97,cell.y);
    float fading=1.-smoothstep(32.,130.,distanceToEye);
    float frame=fading*smoothstep(.934,.987,cell.x);
    float warm=step(2.5,surface)*(.47+.48*variation);
    vec3 light=night*vec3(.81,.467,.15)*warm;
    #ifdef READING_ROOM
      if(night>.001){
        float rnd=textureLod(skyNoise,(floor(windowUV)+.5)/256.,0.).r;
        float strength=step(.825,rnd)*.15;
        float lamps=smoothstep(.965,.998,cos(windowUV.y*6.283185+1.97))*step(.23,rnd);
        vec3 bulb=mix(vec3(1.22,.578,.179),vec3(.88,.782,.558),rnd);
        if(surface>2.5){
          strength=.35+smoothstep(.12,.45,rnd)*.54;
          readingLights(surfacePos,rnd,strength,bulb,lamps);
        }
        light=night*bulb*strength*(1.+lamps*1.37)*(1.-.34*smoothstep(.73,.97,cell.y));
      }
    #endif
    rgb=rgb*(.18+.15*variation)+light+reflected*(.16+.72*silver)*(.83+.17*variation)*(1.-night*.96);
    rgb*=1.-(.24*edge+.33*frame)*fading;
    #if defined(READING_ROOM) || defined(OFFICE_GLASS) || defined(RESEARCH_GLASS) || defined(TEACHING_GLASS) || defined(POOL_GLASS) || defined(ARENA_GLASS) || defined(SHOP_GLASS)
      vec3 normalWorld=normalize(paneNormal);
      vec3 gaze=-view/distanceToEye;
      vec3 reflectedRay=reflect(gaze,normalWorld);
      #ifdef SHOP_GLASS
        rgb=marketWindow(rgb,surfacePos,normalWorld,gaze,night,twilight);
      #elif defined(ARENA_GLASS)
        rgb=arenaPane(rgb,surfacePos,gaze,reflectedRay,night,clouds,twilight);
      #elif defined(POOL_GLASS)
        rgb=poolPane(rgb,surfacePos,gaze,reflectedRay,night,clouds,twilight);
      #elif defined(TEACHING_GLASS)
        rgb=teachingPane(rgb,surfacePos,gaze,reflectedRay,sunDirection,night,clouds,twilight,dawn,afternoon,golden);
      #elif defined(RESEARCH_GLASS)
        rgb=researchWindow(rgb,surfacePos,normalWorld,gaze,reflectedRay,vec3(clouds,rain,night),vec4(dawn,afternoon,golden,twilight));
      #elif defined(OFFICE_GLASS)
        rgb=officeWindows(rgb,surfacePos,normalWorld,gaze,reflectedRay,night,clouds,twilight,sunDirection,dawn,golden);
      #else
      float toward=max(0.,dot(normalize(reflectedRay.xz+vec2(.0001)),normalize(sunDirection.xz)));
      rgb=libraryWindows(rgb,surfacePos,gaze,reflectedRay,normalWorld,toward,.55,night,clouds,twilight,step(2.11,surface)*(1.-step(2.5,surface)),sunDirection*golden,afternoon,sunDirection.y);
      // Compensate for the lightweight film curve and single-sample
      // texture on the moving pass. The foyer has a cooler lamp source.
      vec2 hall=entranceUV(surfacePos);
      bool foyer=abs(hall.x)<6.6&&hall.y>-7.1&&surfacePos.y<6.61;
      vec3 balance=foyer?vec3(1.26,1.27,1.45):vec3(.96,1.08,1.34);
      rgb=mix(rgb,rgb*balance+vec3(.004,.006,.014),night);
      #endif
    #endif
  }
  #endif
  #endif
  // LANDMARK_SPILL
  // GROUND_CONTACT
  // A light-weight fit of the same filmic response used while at rest.
  #ifdef ACES_RESPONSE
    rgb=ACESFilmicToneMapping(rgb);
  #else
    #ifdef DECK_TILES
      if(treeBed>=0.)rgb=ACESFilmicToneMapping(rgb);
      else
    #endif
    #ifdef TEACHING_GLASS
      if(schoolWall)rgb=ACESFilmicToneMapping(rgb);
      else
    #endif
    {
      rgb*=.62;
      rgb=clamp((rgb*(2.51*rgb+.03))/(rgb*(2.43*rgb+.59)+.14),0.,1.);
    }
  #endif
  gl_FragColor=vec4(rgb,1.);
  #include <colorspace_fragment>
  #include <fog_fragment>
}`

// Both programs use the same classroom lighting. Only the opaque one
// can sample brick or plaster. Glass keeps its original surface number
// for dark spandrels and lit classrooms. Dawn and lit fixtures retain
// their extra entrance lights and reflection under the hall.
function schoolLight(source:string){
  return classroomShade+source.replace('// GATE_TREES',
    `if(dawn>.5&&sun>.0&&surface<1.5&&shelteredSupport(teachingPoint(surfacePos)))sun=0.;
     if(sun>0.&&rain<.5&&!facadeDepth())sun*=bayExposure(teachingPoint(surfacePos),teachingAxis(sunDirection));`
  ).replace('// GROUND_CONTACT',
    `if(schoolWall){
      vec3 base=tint*texture2D(entryMap,(entryUV*vec3(pavingUV,1.)).xy).rgb;
      rgb=roughFace(surfacePos,base,sun);
    }
    rgb=classroomLight(rgb,teachingPoint(surfacePos),${clearSky},1.-max(max(dawn,night),twilight),dawn,-teachingAxis(sunDirection).xz,step(1.5,surface),!schoolWall);`)
}

// These additions have no effect in daytime. Keep the other treatments
// (glass, wet stone, paving, rails and piers) on their own programs.
const lampsOnly=new Set(['west-tower','east-shelter','foyer-frame','shop-walk','cafe-entry','lab-court',
  'bridge-lamp','globe','knowledge-entry','office-entry','quay'])

export class Motion {
  private readonly regular=new WeakMap<T.Mesh,T.Material>()
  // Also covers the opaque panels that share this input convention.
  private readonly panes=new WeakMap<T.Mesh,T.InstancedMesh>()
  private readonly materials=new Map<T.MeshStandardMaterial,T.ShaderMaterial>()
  private readonly lamps=new Map<T.ShaderMaterial,{off:string,on:string}>()
  private lit=false
  constructor(private m:Materials,private sun:T.Vector3){}
  // Dusk and night light the entrances. The bridge lamps and Qiming
  // overhang also respond to dawn. Update even during a continuous drag.
  lighting(){
    const {night,dawn}=this.m.env
    const lit=night.value>0||dawn.value>0
    if(lit===this.lit)return
    this.lit=lit
    for(const [mat,source] of this.lamps){
      mat.fragmentShader=lit?source.on:source.off
      mat.needsUpdate=true
    }
  }
  distant(){
    return new T.ShaderMaterial({
      vertexShader:vertex,fragmentShader:fragment,vertexColors:true,side:T.DoubleSide,fog:true,
      defines:{DISTANT_BUILDINGS:1},
      uniforms:{...T.UniformsUtils.clone(T.UniformsLib.fog),...this.m.env,
        ground:{value:this.m.groundMap},sunDirection:{value:this.sun}}
    })
  }
  private material(original:T.MeshStandardMaterial){
    let item=this.materials.get(original)
    if(!item){
      const name=original.name
      const local=original.userData.physicalArea
      if(local==='avenue-lawn'){
        item=new T.ShaderMaterial({
          vertexShader:vertex,fragmentShader:movingBed,vertexColors:true,fog:true,toneMapped:false,
          uniforms:{...T.UniformsUtils.clone(T.UniformsLib.fog),...this.m.env,
            ...this.m.bedMaps,sunDirection:{value:this.sun}}
        })
        this.materials.set(original,item)
        return item
      }
      const dressed=local==='south-stone'&&name==='stone'
      const running=local==='running-track'
      const causeway=local==='causeway'
      const rail=local==='deck'&&name==='metal'
      const pier=local==='deck'&&name==='stone'
      const knowledge=local==='arena-entry'||local==='knowledge-entry'||local==='swim-entry'
      const fixture=local==='knowledge-entry'&&(name==='stone'||name==='metal')
      // One program for the stone face, hedge, paving, posts and rail.
      // The untextured rail binds the existing map without sampling it.
      const bank=local==='quay'
      const quayPart=bank?(name==='metal'?2:name==='paving'||name==='stone'?1:0):0
      const lampTint=bank?'(quayMasonry||quayPart!=0?.063+tint*pavingTint:.026+1.16*tint*pavingTint)':local==='deck'&&name==='paving'?'(.063+tint*(treeBed<0.?1.:treeBed))':'(.063+tint)'
      const spill=local==='quay'?this.m.quayLight:knowledge?(fixture?'':teachingFrame)+teachingSpill+(fixture?fixtureLights:''):local==='office-entry'?officeLocal+officeSpill:local==='deck'?deckIllumination+(name==='paving'?bridgeSun:rail?'uniform vec3 sunDirection; varying vec3 paneNormal;\n'+bridgeSteel:pier?'varying vec3 paneNormal;\n'+bridgeConcrete:''):local==='entrance'?libraryFrame+entranceLight:''
      const stone=local==='hill-sand',grass=local==='hill-lawn'
      const granite=local==='entrance'&&name==='stone'
      const risers=local==='entrance'&&name==='paving'
      const reading=local==='reading-room'
      const portico=local==='research-entry'?this.m.research?.tower:undefined
      const study=local==='e-nw-research'?this.m.research?.tower:local==='w914372357'?this.m.research?.west:undefined
      const tower=local==='office-glass'
      const teaching=local==='teaching-glass'||local==='teaching-wall'||fixture
      const arena=local==='arena-glass'
      const pool=local==='pool-glass'
      const shop=local==='shop-glass'
      const glass=shop||reading||tower||study||teaching||pool||arena?`
        uniform sampler2D skyNoise;
        ${teaching?facadeLight:'uniform vec3 sunDirection; varying vec3 paneNormal;'}
      `+(shop?shopWindow:arena?arenaFrame+arenaGlazing:pool?poolFrame+poolGlazing:teaching?teachingFrame+'\n#ifndef TEACHING_SOLID\n'+teachingGlass+'\n#endif\n':tower?officeLocal+officeGlass:study?researchGlass:libraryFrame+libraryGlazing+libraryMotionBars+libraryBays):''
      const rear=local==='knowledge-entry'&&name==='facingPanel'
      const courses=local==='knowledge-entry'&&name.startsWith('floor-')
      const aisle=local==='avenue'||courses
      const gallery=local==='gallery-wall',bed=local==='gallery-bed'
      const street=name==='thirdGlass',west=name==='westGlass',east=street||name==='eastGlass',plate=name==='eastPanel'
      const service=name==='courtGlass',vent=name==='courtVent',link=name==='linkFinish',fold=name==='metalLouvre'
      const plazaStone=local==='plaza-stone'
      const casing=(local==='foyer-frame'||plazaStone)&&name==='stone'
      const shopWalk=local==='market-entry'
      const receiver=gallery||casing||bank||teaching||shopWalk||local==='west-entry-8'
      // Keep the stone courses and their glancing highlights in daylight
      // too. Only the spill from the paired ceiling lights is conditional.
      const block=casing?facadeLight+serviceVarying+'uniform sampler2D facingStone;\n'+fragment.replace('// LANDMARK_SPILL',`
        vec3 panel=tint*texture2D(facingStone,serviceUV*.25).rgb;
        rgb=roughFace(surfacePos,panel,sun);
        // LANDMARK_SPILL`):fragment
      // Keep the Arts hedge and stone coursing during a walk.
      // The existing UV path uses the same single colour texture.
      const arts=original.userData.artFinish===true
      let shader=running?movingTrack:
        arts?fragment.replace('// LANDMARK_SPILL',name==='artTile'?
          `vec3 exposed=mix(vec3(2.61,2.69,2.74),vec3(1.07,1.095,1.14),clouds);
          vec3 shaded=mix(vec3(.697,.758,.81),vec3(3.29,3.15,2.98),clouds);
          vec3 tileLight=surfacePos.x < -555.74?(abs(surfacePos.x+584.439)<.003?shaded:exposed):vec3(1.41,1.436,1.43);
          rgb*=mix(tileLight,vec3(1.),max(afternoon,max(golden,max(dawn,night))));`:
          name==='paving'?
          `rgb*=mix(vec3(1.32,1.28,1.22),vec3(1.),night);
          float path=(1.-smoothstep(-561.,-554.3,surfacePos.x))*smoothstep(177.5,178.5,surfacePos.z)*(1.-smoothstep(186.8,187.2,surfacePos.z));
          rgb*=1.+path*clouds*(1.-rain)*(1.-night)*1.55;`:
          name==='artPrint'?
          'rgb*=mix(vec3(1.81,1.85,1.93),vec3(1.),night);':
          name==='artStone'?
          'rgb*=mix(vec3(1.36,1.30,1.24),vec3(1.),night);':
          `rgb*=mix(vec3(1.36,1.14,1.77),vec3(1.),night);
          float bed=(1.-smoothstep(1.1,1.41,surfacePos.y))*step(178.,surfacePos.z)*(1.-step(182.44,surfacePos.z))*(1.-step(-556.,surfacePos.x));
          rgb+=bed*clouds*(1.-rain)*(1.-night)*vec3(.109,.125,.094);`):
        west||east?(street?thirdGlass:east?eastGlass:westGlass)+'varying vec3 paneNormal;\n'+fragment.replace('// LANDMARK_SPILL',`
          rgb=${street?'streetWindow':east?'galleryPane':'residenceWindow'}(surfacePos,normalize(paneNormal),normalize(surfacePos-cameraPosition),tint,
            clouds,rain,max(max(golden,dawn),twilight),night);`):
        fold?louvreFinish+'uniform vec3 sunDirection;\nvarying vec3 paneNormal;\n'+fragment.replace('// LANDMARK_SPILL',
          'rgb=foldedEnamel(surfacePos,normalize(paneNormal),tint,sunDirection,'+clearSky+',clouds,rain,night);'):
        link?bridgeFinish+'varying vec3 paneNormal;\n'+fragment.replace('// LANDMARK_SPILL',
          'rgb=linkCoating(surfacePos,normalize(paneNormal),rgb,tint,clouds,max(max(golden,dawn),twilight),night);'):
        service?serviceGlass+'varying vec3 paneNormal;\n'+fragment.replace('// LANDMARK_SPILL',`
          rgb=classroomScreen(surfacePos,normalize(paneNormal),normalize(surfacePos-cameraPosition),tint,
            clouds,rain,max(max(golden,dawn),twilight),night);`):
        bed?galleryHedge+facadeLight+serviceVarying+'uniform sampler2D leafMap;\n'+fragment.replace('// LANDMARK_SPILL',`
          vec3 leaf=tint*texture2D(leafMap,serviceUV*1.09).rgb;
          float lamp=night>.001?texture2D(ground,coord).b:0.;
          vec3 radiance=roughFace(surfacePos,leaf,sun);
          rgb=bedLight(radiance,leaf,surfacePos,rain,clouds,night,lamp);`):
        gallery?galleryLight+galleryBeam+facadeLight+serviceVarying+'uniform sampler2D ceramic;\n'+fragment.replace('// LANDMARK_SPILL',`
          vec3 tile=tint*texture2D(ceramic,serviceUV/${gallerySpan}).rgb;
          float lamp=night>.001?texture2D(ground,coord).b:0.;
          float direct=sun*canopyVisibility(surfacePos,paneNormal,sunDirection,sun);
          rgb=galleryFinish(roughFace(surfacePos,tile,direct),surfacePos,tile,clouds,rain,night,lamp);`):
        plate?galleryBeam+serviceVarying+'uniform sampler2D grating; uniform vec3 wallSky,groundBeam,sunDirection; varying vec3 paneNormal;\n'+fragment.replace('// LANDMARK_SPILL',`
          float direct=sun*canopyVisibility(surfacePos,paneNormal,sunDirection,sun);
          rgb=tint*texture2D(grating,serviceUV).rgb*(wallSky+groundBeam*direct)*.31354;`):
        vent?serviceGrille+'uniform sampler2D grating;\n'+fragment.replace('// LANDMARK_SPILL',
          'rgb=grilleTone(rgb*texture2D(grating,serviceUV).rgb,surfacePos.y,clouds,night,max(max(dawn,golden),twilight));'):
        rear?'uniform vec3 sunDirection;\n'+teachingFrame+teachingSpill+rearPanels+fragment.replace('// GATE_TREES',
          'if(dawn>.5&&sun>.0){vec3 p=teachingPoint(surfacePos);if(isHallCheek(p))sun*=hallExposure(p,sunDirection);}'
        ).replace('// LANDMARK_SPILL',
          'if(dawn>.5)rgb=hallBounce(rgb,surfacePos);rgb=rearCladding(rgb,surfacePos,tint,0.,'+clearSky+',true,sunDirection);'+
          'if(night>.001)rgb+=night*(.063+tint)*teachingLights(surfacePos);'):
        local==='terrace'?terraceLight+fragment.replace('// LANDMARK_SPILL',
        (name==='grass'?'rgb=turf(rgb,.5);':'')+'rgb=terraceFinish(rgb,tint,surfacePos,texture2D(ground,terraceUV(surfacePos)).rg,night,clouds,max(max(dawn,golden),max(afternoon,twilight)));'):
        local==='east-shelter'?portalFrame+porchLight+fragment.replace('// LANDMARK_SPILL',
          'if(night>.001)rgb+=night*(.15+tint)*entryLight(portalCoordinates(surfacePos).xz,surfacePos.y);'):
        local==='east-portal'?portalFrame+gateTreeLight+fragment.replace('// GATE_TREES',
          'sun*=gateTransmission(portalCoordinates(surfacePos),'+clearSky+',dawn);').replace('// LANDMARK_SPILL',`
          vec3 opening=portalCoordinates(surfacePos);
          if(abs(opening.x)<10.71&&abs(opening.z)<2.39){
            // The untextured motion model uses a simpler filmic response.
            rgb+=tint*1.295*portalBounce(opening,night);
            rgb*=.889*portalShade(opening);
          }`):
        stone?hillSandMotion+fragment.replace('// LANDMARK_SPILL',
          'rgb=hillMoving(rgb,surfacePos,tint,rain,night);'):
        local==='palm-leaf'?fragment.replace('// LANDMARK_SPILL',
          'rgb+=tint*(.16+.098*abs(facing))*(1.-.9*night-.58*twilight);'):
        causeway?graniteLight+fragment.replace('// LANDMARK_SPILL',
          'rgb=graniteFinish(rgb,tint,surfacePos,night,rain,clouds,max(max(dawn,golden),max(afternoon,twilight)));'):
        local==='hill-paving'?hillPaving+fragment.replace('// LANDMARK_SPILL',
          'rgb=hillFinish(rgb,tint,surfacePos,tint,night,rain,clouds,max(max(dawn,golden),max(afternoon,twilight)));'):
        local==='white-stone'?whiteLight+fragment.replace('// LANDMARK_SPILL',
          'rgb=whiteFinish(rgb,tint,surfacePos,texture2D(ground,coord).b,night);'):
        local==='south-stone'?southLight+(dressed?gateMineral:'')+fragment.replace('// LANDMARK_SPILL',
          (dressed?'rgb=dressedStone(rgb,surfacePos,clouds,night,rain);':
           name.startsWith('floor-southPaving')?'rgb=southApron(rgb,clouds,rain,night);':'')+
          'rgb=southFinish(rgb,surfacePos,tint,night);'):
        local==='south-pane'?southGlass+fragment.replace('// LANDMARK_SPILL',
        'rgb=gatePane(rgb,surfacePos,night);'):
        local==='west-entry-8'?gateLight+fragment.replace('// ENTRY_REFLECTION',`
          rgb+=apronSky(clouds,rain,${clearSky})*eightSky(eighthPoint(surfacePos))*groundTint;
          if(night>.001)rgb+=night*gateLights(surfacePos)*(.027+groundTint);`):
        local==='courtyard'?gateLight+fragment.replace('// LANDMARK_SPILL',
        `rgb+=gateBounce(surfacePos,clouds,rain,${clearSky})*tint;
          if(night>.001)rgb+=night*gateLights(surfacePos)*(.027+tint);`):
        portico?entryFinish+fragment.replace('// LANDMARK_SPILL',
        'rgb=researchFinish(rgb,tint,surfacePos,night,twilight,rain);'):
        local==='west-tower'?laneWalls+fragment.replace('// LANDMARK_SPILL',
        'if(night>.001)rgb+=night*laneBounce(surfacePos,tint);'):
        plazaStone?block:
        local==='foyer-frame'?foyerSpill+block.replace('// LANDMARK_SPILL',
        'if(night>.001)rgb+=night*entranceSpill('+(casing?'panel':'tint')+',surfacePos,texture2D(ground,coord).b);'):
        local==='pedestrian'?'varying vec3 paneNormal;\n'+visitorLight+fragment.replace('// LANDMARK_SPILL',
        'if(night>.001)rgb+=night*walkLight(ground,coord,normalize(paneNormal),tint);'):
        local==='shop-walk'?shopSpill+fragment.replace('// LANDMARK_SPILL',
        'if(night>.001)rgb+=night*marketSpill(tint,surfacePos,texture2D(ground,coord).b);'):
        local==='cafe-entry'?diningAxes+diningSpill+fragment.replace('// LANDMARK_SPILL',
        'if(night>.001)rgb+=night*cafeLight(surfacePos)*(.069+tint);'):
        local==='arena-shell'?arenaFrame+arenaMetal+fragment.replace('// LANDMARK_SPILL',
        'rgb=arenaPanel(rgb,surfacePos,tint,night,clouds,twilight);'):
        local==='arena-entry'?arenaFrame+arenaGround+fragment.replace('// LANDMARK_SPILL',
        'rgb=arenaTiles(rgb,surfacePos,night);'):
        local==='swim-entry'?poolFrame+poolApron+fragment.replace('// LANDMARK_SPILL',
        'rgb=poolGround(rgb,surfacePos,night);'):
        local==='pool'||local==='pool-bed'?poolFrame+poolMaterials+fragment.replace('// LANDMARK_SPILL',
        'rgb=poolFinish(rgb,surfacePos,tint,night,clouds,twilight,'+(local==='pool-bed'?'1.':'0.')+');'):
        local==='yiming'?'uniform vec3 sunDirection;\n'+yimingLight+fragment.replace('// LANDMARK_SPILL',
        'rgb=yimingFinish(rgb,surfacePos,sunDirection,night,clouds,twilight);'):
        local==='lab-court'?labLight+fragment.replace('// LANDMARK_SPILL',
          'if(night>.001)rgb+=night*labLights(surfacePos)*(.024+tint);'):
        local==='bridge-lamp'?fragment.replace('// LANDMARK_SPILL','rgb+=dawn*vec3(.94,.216,.014);'):
        local==='globe'?fragment.replace('// LANDMARK_SPILL','rgb+=night*vec3(2.35,1.6,.85);'):
        granite?spill+libraryCourseLines+rimLight+fragment.replace('// LANDMARK_SPILL',
          'rgb=hallSun(entryStone(rgb,surfacePos,twilight,night),surfacePos,autumn,clouds,max(max(dawn,golden),night),afternoon,true);if(night>.001)rgb+=night*(.083+tint)*doorSpill(surfacePos)*vec3(1.16,1.31,1.38);'):
        spill?spill+fragment.replace('// LANDMARK_SPILL',
        (local==='knowledge-entry'?'if(dawn>.5)rgb=hallBounce(rgb,surfacePos);':
         pier?'rgb=pierLight(rgb,tint,surfacePos,normalize(paneNormal),clouds,night,dawn,golden);':
         rail?'rgb=silverRail(rgb,tint,surfacePos,normalize(paneNormal),normalize(cameraPosition-surfacePos),sunDirection,clouds,night,twilight,dawn,golden);':'')+
        'if(night>.001)rgb+=night*'+lampTint+'*'+(local==='quay'?'quayLights':fixture?'teachingFixture':knowledge?'teachingLights':local==='deck'?'bridgeLights':local==='office-entry'?'officeLights':'doorSpill')+'(surfacePos);'):glass+fragment
      if(teaching)shader=schoolLight(fixture?glass+shader:shader)
      const artWalk=arts&&name==='paving'
      if(artWalk)shader=artPaving+shader.replace('rgb*=pavingTint;',
        'pavingTint=artPath(surfacePos,pavingTint,clouds*(1.-rain)*(1.-night),true);rgb*=pavingTint;')
      if((arts&&name!=='artTile')||original.userData.artSolid){
        shader=artLight+shader.replace('// GROUND_CONTACT',
          `if(night>.001){
            vec3 base=tint;
            #ifdef ENTRY_PAVING
              base*=pavingTint;
            #endif
            rgb+=night*vec3(1.22,1.31,1.49)*artSpill(surfacePos,base);
          }`)
      }
      // A separate value below 2.5 marks non-emissive spandrels.
      const vegetation=name.startsWith('floor-grass')
      const surface=reading&&name==='darkGlass'?2.25:vegetation?-1:name.startsWith('floor-')?0:name==='lit'?3:name.toLowerCase().endsWith('glass')?2:1
      const tiles=local==='deck'&&name==='paving'
      const arch=name.startsWith('floor-archPaving'),road=local==='road',lawn=local==='mapped-lawn'
      // Shared sidewalks, kerbs and plazas use the same mapped stone
      // pass as the East Garden court. Keep the avenue and building
      // entry floors on their own light models.
      const path=!local&&(name==='floor-paving-5'||name==='floor-paving-3'||name==='floor-paving-2')
      const retreat=name.startsWith('floor-residencePaving')
      const yard=name.startsWith('floor-westYard')
      const court=path||local==='west-entry-8'||name.startsWith('floor-eastPaving')||name.startsWith('floor-westBlock')||yard||shopWalk
      const lakeSurface=bank||local==='terrace'&&name==='foliage'
      // Fittings and walls use the same program in daylight.
      // Only brick and plaster sample the original surface and its UV scale.
      const schoolWall=local==='teaching-wall'&&!!original.map
      const entry=teaching?(schoolWall?original.map:this.m.groundMap):quayPart===2?this.m.groundMap:(risers||lakeSurface||arts||court||road||lawn||name==='floor-paving0'||aisle||arch||name.startsWith('floor-labPaving')||name.startsWith('floor-southPaving')||retreat||name.startsWith('floor-youthPaving')||name.startsWith('floor-arenaPaving')||name.startsWith('floor-swimPaving')||name.startsWith('floor-officePaving'))&&original.map
      if(entry&&entry.matrixAutoUpdate)entry.updateMatrix()
      const withBank=(body:string)=>{
        const choice=bank?'quayPart!=0?quayWalk(surfacePos,tint*pavingTint,sun,rain):':''
        // The path queries the shadow coordinates declared by shadeLight.
        const source=bank?body.replace(shadeLight,shadeLight+quayPath)
          .replace('vec3 pavingTint=texture2D','vec3 pavingTint=quayPart==2?vec3(1.):texture2D'):body
        return (bank?quaySun+facadeLight+quayMaterials:terraceSprigs)+source.replace('rgb*=pavingTint;',
          'rgb='+choice+'tint*pavingTint*bankLight(surfacePos,sun,rain,night,twilight,afternoon,golden);')
      }
      if(lakeSurface)shader=withBank(shader)
      const cycles=surface<=0&&rows[local]
      const office=surface===0&&local==='office-entry'
      const ground=(vegetation?labVerge:'')+(office?labFinish:'')+(courses?landingFinish:'')+(road?islandRoad:'')+(yard?yardShade:'')+(aisle?(local==='avenue'?teachingFrame:'')+avenueStone:'')+(arch?archGround+contactLight:cycles?cycleShade(local)+(vegetation?districtLight:local==='market-entry'?shopFloor:'')+contactLight:
        (vegetation?districtLight:'')+(grass?meadowMotion:'')+contactLight)
      const district=vegetation?`rgb*=labGrass(surfacePos,autumn,clouds)*districtScale(surfacePos.xz,${districtSun},1.);rgb+=${lawn?'.33':'.74'}*cityGlow(surfacePos.xz,night);`:''
      const shade=yard?'rgb*=westSeatShade(surfacePos.xz);':cycles?'rgb*=parkedShade(surfacePos,(1.-night)*(1.-max(max(twilight,afternoon),max(dawn,golden)))*(1.-clouds));':grass?`
        rgb*=movingLawn(surfacePos.xz,(1.-night)*(1.-max(max(twilight,afternoon),max(dawn,golden)))*(1.-.88*clouds));
      `:''
      item=new T.ShaderMaterial({
        defines:west||east||service||link||fold||plate||gallery||bed||casing||portico?{ACES_RESPONSE:1,SURFACE_NORMAL:1}:vent?{ACES_RESPONSE:1}:local==='yiming'?{YIMING_FINS:1}:rail||pier||local==='pedestrian'?{SURFACE_NORMAL:1}:causeway?{CAUSEWAY:1}:tiles?{DECK_TILES:1}:granite?{LIBRARY_STONE:1}:reading?{READING_ROOM:1}:tower?{OFFICE_GLASS:1}:study?{RESEARCH_GLASS:1,ACES_RESPONSE:1}:teaching?{TEACHING_GLASS:1,PAVING_COORDS:1}:arena?{ARENA_GLASS:1}:pool?{POOL_GLASS:1}:shop?{SHOP_GLASS:1}:entry?{ENTRY_PAVING:1,...(court?{PAVING_COORDS:1,EAST_PAVING:1,ACES_RESPONSE:1,...(shopWalk?{SHOP_PAVING:1}:{})}:arts||retreat||risers?{PAVING_COORDS:1}:arch?{ARCH_PAVING:1,ACES_RESPONSE:1}:road?{ROAD_PAVING:1,ACES_RESPONSE:1}:lawn?{MAPPED_LAWN:1,ACES_RESPONSE:1}:local==='arena-entry'?{ARENA_PAVING:1}:knowledge?{KNOWLEDGE_PAVING:1}:office?{OFFICE_PAVING:1,PAVING_COORDS:1,ACES_RESPONSE:1}:{})}:{},
        vertexShader:shop?shopVertex(vertex):east?
          eastVarying+vertex.replace('surfacePos=world.xyz;','surfacePos=world.xyz;roomUV=uv;'):west?
          westVarying+vertex.replace('surfacePos=world.xyz;','surfacePos=world.xyz;westUV=uv;'):fold?
          foldVarying+vertex.replace('surfacePos=world.xyz;','surfacePos=world.xyz;foldUV=uv;'):link?
          finishVarying+vertex.replace('surfacePos=world.xyz;','surfacePos=world.xyz;linkUV=uv;'):service||vent||plate||gallery||bed||casing?
          serviceVarying+vertex.replace('surfacePos=world.xyz;','surfacePos=world.xyz;serviceUV=uv;'):vertex,
        vertexColors:true,side:original.side,lights:receiver,
        fragmentShader:surface<.5?crownOcclusion+rootLight+ground+laneFloor+shader.replace('// GROUND_CONTACT',district+shade+
          (aisle?'rgb=avenueTiles(rgb,teachingPoint(surfacePos),'+clearSky+');':'')+`
          if(max(afternoon,max(dawn,golden))>.5){
            vec3 cover=mix(vec3(1.),vec3(.36,.481,.677),treeShadow(surfacePos));
            rgb*=${courses?'landingShade(cover,surfacePos,shadeAxes)':'cover'};
          }
          rgb*=groundContact(surfacePos)*plantFoot(surfacePos,${vegetation?'true':'false'},${clearSky});`):tiles?crownOcclusion+shader:shader,
        toneMapped:!running,fog:true,polygonOffset:original.polygonOffset,polygonOffsetUnits:original.polygonOffsetUnits,
        polygonOffsetFactor:original.polygonOffsetFactor,
        uniforms:{...T.UniformsUtils.clone(T.UniformsLib.fog),...this.m.env,ground:{value:this.m.groundMap},
          ...(receiver?T.UniformsUtils.clone(T.UniformsLib.lights):{}),
          ...(surface<.5||tiles?this.m.crowns.field:{}),
          ...(surface<.5?this.m.roots.field:{}),
          ...(cycles?this.m.parking(local):{}),
          ...(vegetation?{districtMap:this.m.district.field,districtLamps:this.m.district.streets.map}:{}),
          ...(artWalk?{courtNoise:{value:this.m.noise}}:{}),
          ...(running?{trackNoise:{value:this.m.noise},trackMap:{value:original.map}}:{}),
          ...(stone?{outcrop:{value:this.m.noise}}:{}),
          ...(dressed?{gateGrain:{value:this.m.noise}}:{}),
          ...(grass?{knollNoise:{value:this.m.noise},meadow:{value:this.m.meadow}}:{}),
          ...(causeway?{canalNoise:{value:this.m.noise},canalShade:{value:this.m.groundMap},cycadMap:this.m.cycadMap}:{}),
          ...(local==='hill-paving'?{hillNoise:{value:this.m.noise},hillShade:{value:this.m.groundMap}}:{}),
          ...(tiles?{mosaicTiles:{value:this.m.texture('mosaic')},courseNoise:{value:this.m.noise}}:{}),
          ...(shop||reading||tower||study||teaching||pool||arena?{skyNoise:{value:this.m.noise}}:{}),
          ...(reading?{libraryPlanting:{value:this.m.libraryPlanting},libraryView:this.m.libraryView.texture}:{}),
          ...(arena?{arenaGarden:{value:this.m.arenaGarden}}:{}),
          ...(fold?this.m.avenueMaps:{}),
          ...(link?{linkNoise:{value:this.m.noise}}:{}),
          ...(street?this.m.streetMaps:service?this.m.hallMaps:{}),
          ...(bed?{leafMap:{value:original.map}}:{}),
          ...(casing?{facingStone:{value:original.map}}:{}),
          ...(gallery?{ceramic:{value:original.map}}:{}),
          ...(vent||plate?{grating:{value:original.map}}:{}),
          ...(teaching?{schoolWall:{value:schoolWall}}:{}),
          ...(teaching||aisle||rear?this.m.teachingMaps:{}),
          ...(tower?this.m.squareMaps:{}),
          ...study?.uniforms,
          ...(portico?{researchAxis:portico.uniforms.researchAxis}:{}),
          ...(arch||local==='east-portal'?{archMap:{value:this.m.plazaMask}}:{}),
          ...(courses?{sunsetPavingTint:original.userData.sunsetPavingTint,dayPavingTint:original.userData.dayPavingTint,plazaPavers:original.userData.plazaPavers}:{}),
          ...(court||arch||road||lawn||courses||office?{groundNoise:{value:this.m.noise}}:{}),
          ...(road?{lawnCircle:this.m.island,...this.m.drive.uniforms,...this.m.roadMaps}:{}),
          ...(entry?{entryMap:{value:entry},entryUV:{value:entry.matrix}}:{}),
          surface:{value:surface},sunDirection:{value:this.sun}}
      })
      // These families use the same fragment code for filled faces
      // and instanced boxes. Only opt in where both batches actually exist.
      if(granite||rail||local==='white-stone'||local==='terrace'||rear)item.defines.PAIRED_INPUT=1
      // The floor already has a separate program for contact shadows,
      // with a different plantFoot argument for lawns and paving.
      if(surface<.5)item.defines.GROUND_SURFACE=surface
      if(teaching&&surface===1)item.defines.TEACHING_SOLID=1
      if(receiver)item.defines.FACADE_SHADOW=1
      if(local==='west-entry-8')item.defines.WEST_APRON=1
      if(surface>0&&!rear&&(lampsOnly.has(local)||local==='deck'&&(name==='foliage'||name==='mosaic')||
          local==='entrance'&&!granite)){
        const off=fixture?schoolLight(glass+block):lakeSurface?withBank(block):block
        this.lamps.set(item,{off,on:item.fragmentShader})
        if(!this.lit)item.fragmentShader=off
      }
      if(lakeSurface){
        if(bank){
          item.defines.SURFACE_NORMAL=1
          item.uniforms.quayMasonry={value:name==='ashlar'}
          item.uniforms.quayPart={value:quayPart}
          item.uniforms.quayRails=this.m.rails
        }
        item.defines.PAVING_COORDS=1
        item.defines.ACES_RESPONSE=1
      }
      if(courses){
        item.defines.PLAZA_COURSES=1
        item.defines.PAVING_COORDS=1
      }
      if(aisle){
        item.defines.AVENUE_LIGHTS=1
        item.defines.ACES_RESPONSE=1
      }
      this.materials.set(original,item)
    }
    return item
  }
  /** The pan keys translate both eye and focus across the XZ plane.
   * Enclose the frusta for the first few steps, regardless of direction.
   * Only reuse materials already created during the opening. */
  nearbyGround(land:T.Group,camera:T.PerspectiveCamera,renderer:T.WebGLRenderer,distance:number,
               landmarks:readonly {coarse:T.Group}[]){
    const turn=new T.Frustum().setFromProjectionMatrix(
      new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
    // About eight of the controller's longest steps (0.53 * 0.16).
    const reach=T.MathUtils.clamp(distance*.68,12,195)
    for(const plane of turn.planes)plane.constant+=reach*Math.hypot(plane.normal.x,plane.normal.z)
    const meshes:T.Mesh[]=[],seen=new Set<T.Material>()
    const gather=(building:boolean)=>(node:T.Object3D)=>{
      if(!(node instanceof T.Mesh)||node instanceof T.InstancedMesh||node.userData.stationary)return
      const src=node.material
      if(!(src instanceof T.MeshStandardMaterial))return
      // The apron, grass under the avenue and link are attached to
      // landmark groups. Only their existing materials are eligible.
      const area=src.userData.physicalArea
      const glass=building&&src.name==='linkGlass'
      if(building&&!glass&&src.name!=='linkFinish'&&area!=='plaza-stone'&&area!=='avenue-lawn')return
      // Transparent glass keeps its normal material during gestures.
      const m=glass?src:this.materials.get(src)
      if(!m||seen.has(m)||renderer.properties.has(m))return
      if(node.frustumCulled&&!turn.intersectsObject(node))return
      seen.add(m)
      const proxy=new T.Mesh(node.geometry,m)
      proxy.name=building?area||src.name:node.name
      meshes.push(proxy)
    }
    // A culled ground mesh no longer links its material on first paint.
    // On narrow screens reserve the four plaza programs first, before
    // distant ground can exhaust the two batches for the first pan.
    if(camera.aspect<.94){
      const attached=gather(true)
      for(const {coarse} of landmarks)coarse.traverseVisible(attached)
    }
    land.traverseVisible(gather(false))
    return meshes
  }
  set(root:T.Object3D,active:boolean){
    if(active)this.lighting()
    const paired:T.Mesh[]=[]
    root.traverse(el=>{
      if(el.userData.stationary)el.visible=!active
      if(!(el instanceof T.Mesh))return
      if(active&&el.material instanceof T.MeshLambertMaterial&&el.material.name==='roadPaint'&&!el.material.transparent){
        this.regular.set(el,el.material)
        el.material=softPaint(el.material,el.geometry.userData.lateralMargin)
      }else if(active&&el.material instanceof T.MeshStandardMaterial&&!el.material.transparent&&el.material.name!=='hall'&&el.material.name!=='foyerGlass'){
        this.regular.set(el,el.material)
        const shader=el.material=this.material(el.material)
        // The teaching wing's brick faces have no brick boxes of their
        // own. They share the daytime program with the plaster and stone.
        const brick=el.userData.fixedSurface&&el.name==='brick'&&
          shader.defines.TEACHING_GLASS
        if((el.userData.pairedBoxes||brick)&&!el.layers.isEnabled(1)&&
          (shader.defines.READING_ROOM||shader.defines.TEACHING_GLASS||shader.defines.PAIRED_INPUT))paired.push(el)
      }else if(!active&&this.regular.has(el)){
        el.material=this.regular.get(el)!
        this.regular.delete(el)
        if(this.panes.has(el))paired.push(el)
      }
    })
    // Use a single identity instance for the plain surfaces. The original
    // box transforms stay on the GPU. A child inherits visibility and uses
    // the same clipped index buffer. Restore the source for every still.
    for(const source of paired){
      let pane=this.panes.get(source)
      if(active){
        if(!pane){
          pane=new T.InstancedMesh(source.geometry,source.material,1)
          pane.setColorAt(0,new T.Color(-1,0,0))
          pane.name=source.name
          pane.castShadow=source.castShadow
          pane.receiveShadow=source.receiveShadow
          this.panes.set(source,pane)
          // A restored surface no longer has this instance as a child.
          // Drop its per-instance attributes when that surface is released.
          // During motion release() will reach the attached instance itself.
          const held=pane
          const forget=()=>{
            source.geometry.removeEventListener('dispose',forget)
            this.panes.delete(source)
            if(!held.parent)held.dispose()
          }
          source.geometry.addEventListener('dispose',forget)
        }
        pane.layers.mask=source.layers.mask
        source.layers.mask=0
        source.add(pane)
      }else if(pane?.parent===source){
        source.layers.mask=pane.layers.mask
        source.remove(pane)
      }
    }
  }
}

/** During a camera gesture CPU rasterizers need just one sample per pixel.
 * Keep the browser's multisampled canvas and the complete resting pass intact. */
export class MotionTarget {
  // Keep dark gradients at four bytes per pixel. WebGL2 encodes RGB on
  // store and decodes the five texture reads below before edge filtering.
  private buffer=new T.WebGLRenderTarget(1,1,{
    samples:0,colorSpace:T.SRGBColorSpace,minFilter:T.NearestFilter,magFilter:T.NearestFilter
  })
  private screen=new T.Scene()
  private eye=new T.OrthographicCamera(-1,1,1,-1,0,1)
  constructor(){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3))
    const quad=new T.Mesh(g,new T.ShaderMaterial({
      uniforms:{source:{value:this.buffer.texture}},
      vertexShader:`
        varying vec2 tex;
        void main(){tex=position.xy*.5+.5;gl_Position=vec4(position,1.);}
      `,
      fragmentShader:`
        uniform sampler2D source;
        varying vec2 tex;
        void main(){
          vec2 dx=vec2(1.,0.)/vec2(textureSize(source,0));
          vec2 dy=vec2(0.,1.)/vec2(textureSize(source,0));
          vec3 p=texture2D(source,tex).rgb;
          vec3 a=texture2D(source,tex-dx).rgb;
          vec3 b=texture2D(source,tex+dx).rgb;
          vec3 c=texture2D(source,tex-dy).rgb;
          vec3 d=texture2D(source,tex+dy).rgb;
          vec3 avg=(a+b+c+d)*.25;
          // Subtle post-filter only at hard edges, not on lettering/UI.
          vec3 luma=vec3(.23,.69,.08);
          float delta=dot(avg-p,luma);
          // A bright sunlit rim can otherwise flood a dark opening only
          // one or two pixels wide. Keep the filter within local contrast.
          float weight=.52*smoothstep(.015,.125,abs(delta));
          float here=dot(p,luma);
          float budget=.017+.27*here-.010*(1.-smoothstep(.017,.12,here));
          float limit=budget/max(.001,delta);
          gl_FragColor=vec4(mix(p,avg,min(weight,limit)),1.);
          #include <colorspace_fragment>
        }
      `,depthTest:false,depthWrite:false,toneMapped:false
    }))
    quad.frustumCulled=false
    this.screen.add(quad)
  }
  draw(renderer:T.WebGLRenderer,scene:T.Scene,camera:T.PerspectiveCamera,arrival?:T.DirectionalLight){
    const {width,height}=renderer.domElement
    this.buffer.setSize(width,height)
    renderer.setRenderTarget(this.buffer)
    // Compile the same directional-light layout we will need after the
    // first stationary pass. No shadow map exists yet. Keep the arrival
    // unshadowed, and never suppress a real shadow update or receiver.
    const prepare=arrival&&!arrival.castShadow&&!arrival.shadow.map&&
      !renderer.shadowMap.autoUpdate&&!renderer.shadowMap.needsUpdate
    const receivers=prepare?[] as T.Object3D[]:undefined
    try{
      if(arrival&&receivers){
        scene.traverseVisible(node=>{
          if(!node.receiveShadow)return
          receivers.push(node)
          node.receiveShadow=false
        })
        arrival.castShadow=true
      }
      renderer.render(scene,camera)
    }finally{
      if(arrival&&receivers){
        arrival.castShadow=false
        for(const node of receivers)node.receiveShadow=true
      }
      renderer.setRenderTarget(null)
    }
    renderer.render(this.screen,this.eye)
  }
}
