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

/** The upper part of the skyline is visible through clearer air than
 * the canopy. The stock near-ground fog loses even the roof silhouette
 * in the low evening sun. Use the same distance and elevation weighting
 * on the full mesh and the unlit motion proxy. The blend is in display
 * colours, matching Three's fog chunk and the photograph samples. */
export function cityAir(s:T.WebGLProgramParametersWithUniforms,m:Materials,moving=false){
  campusShader(s,m.env)
  s.vertexShader='attribute vec2 cityStyle;varying vec4 facade;\n'+s.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    facade=vec4(uv,cityStyle);`)
  s.fragmentShader=`
    uniform float autumn;
    varying vec4 facade;
    float bayHash(vec2 p,float seed){
      vec3 q=fract(vec3(p,seed)*vec3(.1031,.1030,.0973));
      q+=dot(q,q.yzx+33.33);
      return fract((q.x+q.y)*q.z);
    }
  `+s.fragmentShader.replace('#include <fog_fragment>',`
    vec3 unfiltered=gl_FragColor.rgb;
    #include <fog_fragment>
    #ifdef USE_FOG
      float veil=max(max(max(night,clouds),max(autumn,dawn)),afternoon);
      vec2 footprint=fwidth(facade.xy);
      if(veil<.01&&cameraPosition.y<280.){
        float range=length(vCampusPos.xz-cameraPosition.xz);
        float top=max(vCampusPos.y,facade.z*3.1);
        float layer=smoothstep(8.,34.,top)*(1.-smoothstep(88.,280.,cameraPosition.y));
        layer*=.61+.39*smoothstep(-4.,20.,vCampusPos.y);
        layer*=smoothstep(380.,980.,range)*(1.-smoothstep(1720.,3000.,range));
        // Haze looks brighter towards the sun. Reduce the blue cast on
        // backlit blocks as the viewing direction approaches the sun.
        vec2 sight=(vCampusPos.xz-cameraPosition.xz)/max(1.,range);
        float forward=smoothstep(-.82,.76,dot(sight,normalize(sun.xz)));
        layer*=1.-.82*forward*(1.-golden);
        // Vertical glass and recessed walls in skylight. At sunset more
        // warm haze lies along the line of sight. A basic colour mesh has
        // no hemisphere or direct light, so correct its average separately.
        vec3 shade=mix(vec3(.406,.693,1.117),vec3(1.),golden);
        vec3 wall=unfiltered*shade${moving?'*mix(.90,.60,golden)':''};
        // Above the tree line the bay groups remain readable after the
        // windows themselves are narrower than a pixel. Integrate them
        // into wider strips and fade each frequency at its own scale.
        if(facade.z>1.&&layer>.001){
          float period=7.+mod(floor(facade.w+.5),4.);
          float bay=abs(fract((facade.x+facade.w)/period)-.5);
          float aa=clamp(footprint.x*.52/period,.01,.21);
          float rib=1.-smoothstep(.074-aa,.074+aa,bay);
          float width=max(footprint.x,footprint.y);
          float band=(1.-smoothstep(.24,.61,footprint.x/period))*(1.-golden*.65);
          // At high optical zoom the existing near-field window shader
          // resolves recesses, frames and balconies on its own.
          float coarse=smoothstep(.09,.245,width);
          band*=coarse;
          vec2 chamber=facade.xy*vec2(.653,.50);
          float glass=bayHash(floor(chamber),floor(facade.w+.5))-.5;
          float slats=cos(3.14159265*facade.x+.79);
          float wells=(.52*glass+.28*slats)*(1.-smoothstep(.45,1.09,width));
          wall*=1.+band*(wells-.083);
          wall=mix(wall,unfiltered*vec3(1.04,1.04,1.06),band*.81*rib);
          float slab=cos(6.2831853*facade.y);
          wall*=1.+.128*slab*coarse*(1.-smoothstep(.31,.70,footprint.y));
        }
        vec3 air=mix(vec3(.50,.66,.83),fogColor*vec3(.972,1.007,.962),golden);
        float transmission=exp(-range*mix(.00025,.00059,golden));
        gl_FragColor.rgb=mix(gl_FragColor.rgb,mix(air,wall,transmission),layer);
      }
    #endif`)
}

/** Ground-level windows retain the public storey count where known.
 * Glazing, loggias, stair bays and patterns of light are illustrations. */
export function cityMaterial(m:Materials){
  const city=new T.MeshLambertMaterial({vertexColors:true,side:T.FrontSide})
  city.onBeforeCompile=s=>{
    cityAir(s,m)
    s.fragmentShader=`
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
