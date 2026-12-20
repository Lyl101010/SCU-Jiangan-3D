import * as T from 'three'
import type { Adjacent } from './neighbor'
import { campusShader,type Materials } from './materials'

/** The side quads just appended by Triangles.sides are consecutive.
 * Fit whole storeys above y=0 and whole bays between mapped corners.
 * A short return stays blank. No image atlas or extra wall meshes. */
export function fitWindows(uv:number[],meta:number[],data:Adjacent,index:number){
  const [top,ring]=data.buildings[index]
  const slope=data.roofs?.[index]
  const eave=top-(slope?.[0]??0)
  const floors=data.levels?.[index]??Math.max(1,Math.round((eave-.52)/3.1))
  const first=uv.length-8*ring.length
  while(meta.length<first)meta.push(0,0) // skip the cap and roof pitches
  const pitch=slope?3.25:3+index*23%9*.13
  for(let i=first;i<uv.length;i+=8){
    const w=uv[i+2]
    const bays=w<2.06?0:Math.max(1,Math.round(w/pitch))
    uv[i+2]=uv[i+4]=bays
    uv[i+1]=uv[i+3]=-.24*floors/eave
    uv[i+5]=uv[i+7]=floors
    const style=slope?252+index%4:(index*37+(i-first)/8*17)%251
    for(let j=0;j<4;j++)meta.push(bays?floors:0,style)
  }
}

/** Ground-level windows retain the public storey count where known.
 * Glazing, loggias, stair bays and patterns of light are illustrations. */
export function cityMaterial(m:Materials){
  const city=new T.MeshLambertMaterial({vertexColors:true,side:T.FrontSide})
  city.onBeforeCompile=s=>{
    campusShader(s,m.env)
    s.vertexShader='attribute vec2 cityStyle;varying vec4 facade;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      facade=vec4(uv,cityStyle);`)
    s.fragmentShader=`
      varying vec4 facade;
      float bayHash(vec2 p,float seed){
        vec3 q=fract(vec3(p,seed)*vec3(.1031,.1030,.0973));
        q+=dot(q,q.yzx+33.33);
        return fract((q.x+q.y)*q.z);
      }
      float bayBox(vec2 p,vec2 halfSize,vec2 aa){
        vec2 mask=1.-smoothstep(halfSize-aa,halfSize+aa,abs(p));
        return mask.x*mask.y;
      }
    `+s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      float cityLight=0.;
      vec2 grid=facade.xy;
      vec2 pixel=max(.015*vec2(1.),fwidth(grid)*.54);
      float detail=1.-smoothstep(.097,.46,length(pixel));
      if(facade.z>.5){
        vec3 plaster=diffuseColor.rgb;
        // Keep the same mean light and albedo when bays become sub-pixel.
        vec3 tone=plaster*vec3(.755,.79,.816);
        cityLight=.048;
        if(detail>.001){
          float id=floor(facade.w+.5);
          vec2 room=floor(grid);
          float h=bayHash(room,id);
          float type=fract(id*.413);
          float pitched=step(251.5,id);
          float stair=1.-step(1.,mod(room.x+id,6.));
          float balcony=(1.-stair)*step(1.,room.y)*step(1.99,facade.z)
            *step(mod(room.x+id,5.),1.+pitched+step(.6,type));
          vec2 p=fract(grid)-.5;
          p.y-=.035-.041*balcony;
          vec2 span=vec2(.26+.044*type+.12*balcony-.122*stair,.274+.05*balcony+.064*stair);
          float recess=bayBox(p,span+.046,pixel);
          float pane=bayBox(p,span,pixel);
          float frame=max(bayBox(p,vec2(.02,span.y),pixel),
            bayBox(p-vec2(0.,.135),vec2(span.x,.016),pixel));
          float sill=bayBox(p+vec2(0.,span.y+.039),vec2(span.x+.056,.028),pixel);
          float shadow=bayBox(p+vec2(0.,span.y+.091),vec2(span.x+.043,.027),pixel);
          float rail=balcony*bayBox(p+vec2(0.,.153),vec2(span.x,.024),pixel);
          float fascia=1.-smoothstep(.009,.038+pixel.y,abs(p.y+.404));
          float underEave=smoothstep(.80,.99,grid.y+1.-facade.z);
          vec3 wall=plaster*(1.-.31*stair-.15*shadow+.095*fascia-.23*balcony);
          float openSky=smoothstep(.0,.92,grid.y/facade.z);
          vec3 glass=mix(vec3(.043,.055,.065),vec3(.135,.23,.30),openSky);
          glass*=.35+.91*h;
          glass*=1.-.50*smoothstep(.055,.30,p.y);
          vec3 rim=vec3(.72,.705,.663);
          wall=mix(wall,rim*.8,recess);
          wall=mix(wall,glass,pane);
          wall=mix(wall,rim,max(max(.83*frame,sill),.9*rail));
          wall*=1.-.36*underEave;
          float lit=pane*step(.746,h)*(1.-frame)*(1.-.74*stair);
          cityLight=mix(cityLight,lit*(.60+.4*fract(h*12.)),detail);
          tone=mix(tone,wall,detail);
        }
        diffuseColor.rgb=tone;
      }`)
    s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
      outgoingLight+=cityLight*night*vec3(.44,.285,.124);
      float aerial=.06+.08*smoothstep(80.,460.,length(vViewPosition));
      outgoingLight=mix(outgoingLight,vec3(.46,.53,.58)*(1.-night*.89),aerial);
      #include <opaque_fragment>`)
  }
  return city
}
