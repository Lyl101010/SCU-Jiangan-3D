import * as T from 'three'
import { seeded } from '../core/geometry'
import type { Surface } from '../model/api'

export interface Conditions {
  night: {value:number}
  clouds: {value:number}
  rain: {value:number}
  clock: {value:number}
}
export function conditions():Conditions {
  return {night:{value:0},clouds:{value:0},rain:{value:0},clock:{value:0}}
}
export function repeatTexture(size:number, repeat:number, draw:(ctx:CanvasRenderingContext2D,n:number)=>void, color=true) {
  const c=document.createElement('canvas')
  c.width=c.height=size
  const ctx=c.getContext('2d',{willReadFrequently:true})!
  draw(ctx,size)
  const tex=new T.CanvasTexture(c)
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
type Fabric = 'stone'|'paving'|'mosaic'|'brick'|'road'|'grass'|'plaster'|'roof'|'asphalt'|'wood'
function surfaceMap(fabric:Fabric):T.Texture {
  const rng=seeded(9432+fabric.length)
  const grass=fabric==='grass',road=fabric==='road'||fabric==='asphalt',wood=fabric==='wood'
  const sizes:Record<Fabric,number>={grass:7,mosaic:2.482,road:4,asphalt:5,stone:4,plaster:3,roof:7,wood:3,paving:5,brick:2.24}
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
const varying='varying vec3 vCampusPos;\n'
export function campusShader(shader:T.WebGLProgramParametersWithUniforms,env:Conditions) {
  Object.assign(shader.uniforms,env)
  shader.vertexShader=varying+shader.vertexShader.replace('#include <project_vertex>',`
    #include <project_vertex>
    vec4 wc = vec4(transformed,1.);
    #ifdef USE_INSTANCING
      wc=instanceMatrix*wc;
    #endif
    vCampusPos=(modelMatrix*wc).xyz;`)
  shader.fragmentShader=varying+'uniform float night, clouds, rain, clock;\n'+shader.fragmentShader
}
export class Materials {
  readonly noise=noiseTexture()
  private maps=new Map<string,T.Texture>()
  private items=new Map<string,T.Material>()
  constructor(readonly env:Conditions,readonly groundMap:T.Texture){}
  texture(kind:Fabric) {
    let map=this.maps.get(kind)
    if(!map){map=surfaceMap(kind);this.maps.set(kind,map)}
    return map
  }
  use(key:Surface) {
    const cached=this.items.get(key)
    if(cached)return cached
    const gl=key==='glass'||key==='darkGlass'||key==='lit'
    const textured=!gl&&key!=='metal'
    const m=new T.MeshStandardMaterial({
      vertexColors:true,side:T.DoubleSide,roughness:gl?.18:key==='metal'?.48:.85,
      metalness:gl?.23:key==='metal'?.32:.015,
      map:textured?this.texture(key as Fabric):null
    })
    m.name=key
    m.customProgramCacheKey=()=>key==='lit'?'luminous':gl?'pane':'solid'
    if(gl)m.onBeforeCompile=shader=>{
      campusShader(shader,this.env)
      // The reflection gradient follows the observer. Warm interior panes
      // stay sparse to avoid turning the whole city into a light source.
      shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
        vec3 N = inverseTransformDirection(normal,viewMatrix);
        vec3 gaze=normalize(vCampusPos-cameraPosition);
        vec3 R=reflect(gaze,N);
        float sky=smoothstep(-0.16,0.30,R.y+0.034*sin(R.x*31.0)+.02*sin(R.z*24.));
        float rim=pow(1.-max(dot(-gaze,N),0.),2.);
        vec3 reflected=mix(vec3(.045,.094,.108),mix(vec3(.42,.69,.88),vec3(.89,.92,.91),clouds*.68),sky);
        vec2 id=floor(vec2((vCampusPos.x+vCampusPos.z*.72)*.39,vCampusPos.y*.31));
        float randomLight=fract(sin(dot(id,vec2(3.7,97.37)))*1276.14);
        float light=${key==='lit'?'.87+randomLight*.25':'step(.72,randomLight)*.53'};
        outgoingLight=mix(outgoingLight,reflected*(1.-night*.9),.28+.5*rim);
        outgoingLight+=night*vec3(1.35,.84,.37)*light;
        #include <opaque_fragment>`)
    }
    this.items.set(key,m)
    return m
  }
  floor(kind:Fabric,offset=0) {
    const cache='floor-'+kind+offset
    const existing=this.items.get(cache)
    if(existing)return existing
    const grass=kind==='grass'
    const m=new T.MeshStandardMaterial({
      vertexColors:true,side:T.FrontSide,map:this.texture(kind),roughness:grass?.99:.85,
      polygonOffset:offset!==0,polygonOffsetFactor:offset*.18,polygonOffsetUnits:offset
    })
    m.name=cache
    m.customProgramCacheKey=()=>grass?'lawn-ground':'hard-ground'
    m.onBeforeCompile=s=>{
      campusShader(s,this.env)
      s.uniforms.groundMap={value:this.groundMap}
      s.uniforms.noiseMap={value:this.noise}
      s.fragmentShader='uniform sampler2D groundMap, noiseMap;\n'+s.fragmentShader
      s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>',`
        #include <color_fragment>
        vec2 uvWorld = vCampusPos.xz;
        vec2 groundUV = uvWorld / vec2(3072.,-2048.) + .5;
        vec3 sh = texture2D(groundMap,clamp(groundUV,.0001,.9999)).rgb;
        sh=mix(sh,vec3(1.,1.,0.),smoothstep(.457,.498,max(abs(groundUV.x-.5),abs(groundUV.y-.5))));
        float detail = texture2D(noiseMap,uvWorld*.000165).r*.66+texture2D(noiseMap,uvWorld*.00078).g*.34;
        ${grass?`
        diffuseColor.rgb *= mix(vec3(.52,.72,.62),vec3(1.44,1.21,.96),detail);
        diffuseColor.rgb *= .96+.08*sin(uvWorld.x*.91-uvWorld.y*.22);`:`
        diffuseColor.rgb *= (1.-rain*.24)*(.94+.12*detail);`}
      `)
      s.fragmentShader=s.fragmentShader.replace('#include <roughnessmap_fragment>',`
        #include <roughnessmap_fragment>
        roughnessFactor=mix(roughnessFactor,.12+.19*detail,rain*${grass?'.35':'1.'});`)
      s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
        float ao=mix(.3,1.,sh.r);
        float directShade=1.-(1.-sh.g)*.7*(1.-night)*(1.-.75*clouds);
        outgoingLight*=ao*mix(vec3(.12,.21,.29),vec3(1.),directShade);
        outgoingLight+=night*sh.b*vec3(.62,.35,.15)*(.2+diffuseColor.rgb);
        ${grass?'':`
          float ripple=texture2D(noiseMap,uvWorld*.08+clock*.017).r;
          float glint=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);
          outgoingLight+=rain*vec3(.24,.30,.39)*glint*(.3+ripple*.7)*(.1+detail);
        `}
        #include <opaque_fragment>`)
    }
    this.items.set(cache,m)
    return m
  }
}
