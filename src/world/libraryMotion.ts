import * as T from 'three'
import {sashMasks} from '../model/librarySashes'

/** One linear, mipmapped texture generated on the first software gesture.
 * R stores shared rails, G and B the two opening patterns. A contains
 * staggered granite courses sampled at a different scale. A texel stores
 * area coverage even where a metal strip is narrower than one sample. */
export function makeLibraryLines(){
  const w=384,h=256
  const pixels=new Uint8Array(w*h*4)
  const line=(x:number,thickness:number,period:number)=>{
    const d=Math.abs(x-Math.round(x/period)*period)
    return Math.max(0,Math.min(1,thickness,(1+thickness)*.5-d))
  }
  for(let y=0;y<h;y++){
    const t=y+.5,level=t%64
    const rail=Math.max(...[.38,2.36,4.04].map(v=>line(t-v*64/4.75,1.12,64)))
    const sill=line(t-.159*64,1.57,64)
    const opening=level>=10&&level<32
    const row=Math.floor(y/64)
    const stoneRow=Math.floor(y/32)
    const bed=line(t,1.4,32)
    const left=sashMasks[0][row]||0,right=sashMasks[1][row]||0
    for(let x=0;x<w;x++){
      const p=x+.5,k=4*(y*w+x)
      const bit=1<<(x>>4)
      const light=Math.min(1,(opening?.28:0)+sill*.76)
      pixels[k]=Math.round(255*Math.max(line(p,1.06,16),rail))
      pixels[k+1]=(bit&left)?Math.round(255*light):0
      pixels[k+2]=(bit&right)?Math.round(255*light):0
      const s=p+(stoneRow%2)*16
      const tone=((Math.floor(s/32)*5+stoneRow*7)%13-6)/13
      const joint=Math.max(line(s,.72,32),bed)
      pixels[k+3]=Math.round(236*(1.+tone*.093-.56*joint))
    }
  }
  const tex=new T.DataTexture(pixels,w,h)
  tex.name='江安图书馆 · 窗格和石缝'
  tex.wrapS=tex.wrapT=T.RepeatWrapping
  tex.generateMipmaps=true
  tex.magFilter=T.LinearFilter
  tex.minFilter=T.LinearMipmapLinearFilter
  tex.needsUpdate=true
  return tex
}

export const libraryCourseLines=/* glsl */`
uniform sampler2D libraryLines;
varying vec2 courses;
vec3 entryStone(vec3 rgb,vec3 p,float twilight,float night){
  vec2 q=entranceUV(p);
  if(q.y< -19.34&&q.x< -34.5){
    vec3 cool=rgb*vec3(.69,1.03,1.43)+vec3(.018,.055,.105);
    rgb=mix(rgb,cool,twilight);
  }
  if(courses.y>=0.)return mix(rgb,rgb*vec3(1.26,1.05,1.41)+vec3(.004,.0,.007),night);
  float layer=-courses.y;
  float soldier=q.x>25.45?6.:5.;
  float pitch=(floor(layer)==soldier&&(q.x< -6.33||q.x>8.61))?1.02:2.08;
  vec2 uv=vec2(courses.x/(pitch*12.),layer*.125);
  float stone=texture2D(libraryLines,uv).a*(255./236.);
  rgb*=mix(vec3(1.31,1.25,1.23),vec3(1.13,1.22,1.41),night);
  rgb*=mix(stone,1.,smoothstep(95.,195.,distance(p,cameraPosition)));
  if(abs(q.x)<6.87&&p.y<6.65)rgb*=.74;
  return rgb;
}`

export const libraryMotionBars=/* glsl */`
uniform sampler2D libraryLines;
vec3 wingBars(vec3 rgb,float u,float layer,float side,bool central,float night,vec3 gaze){
  // Twenty-four columns and four storeys fit; the last row is closed.
  float fade=1.-smoothstep(.17,.6,fwidth(u));
  float x=central?u*2.:u;
  vec3 lines=texture2D(libraryLines,vec2(x/24.,(layer-2.)*.25)).rgb;
  float light=central?0.:mix(lines.g,lines.b,side);
  float shade=max(lines.r,max(0.,light-.28)*1.32);
  float up=smoothstep(.012,.18,gaze.y);
  vec3 blue=mix(vec3(.024,.093,.218),vec3(.135,.233,.286),up);
  float panel=min(1.,light*3.57);
  rgb=mix(rgb,blue*(1.-.79*night),fade*panel*(.735-.59*up+.12*night));
  return mix(rgb,vec3(.039,.046,.052)*(1.-.74*night),fade*min(1.,shade*1.21));
}`
