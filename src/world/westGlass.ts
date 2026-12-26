// Reference view, measured front walls and limits in docs/RESIDENCE.md.
// A narrow strip of the facing block is sufficient at this scale.
// Its upper edge and taller roof move across panes with the observer.
export const westVarying='varying vec2 westUV;\n'
export const westGlass=westVarying+/* glsl */`
vec3 residenceWindow(vec3 p,vec3 n,vec3 eye,vec3 tint,float cloud,float wet,float lowSun,float nights){
  vec2 tags=floor(.5*westUV+.25);
  vec2 uv=westUV-2.*tags;
  bool lower=tags.y>=4.;
  float lit=mod(tags.y,2.),narrow=step(2.,tags.y);
  float left=mod(tags.x,2.),right=mod(floor(tags.x*.5),2.);
  float sheer=mod(floor(tags.x*.25),2.);
  float high=mod(floor(tags.x*.125),2.);
  float linen=step(16.,tags.x);
  float facing=abs(dot(n,eye));
  float graze=pow(max(0.,1.-facing),2.);
  vec3 ray=reflect(eye,n);
  bool across=n.x>.65, six=p.x< -844.;
  vec2 a=across?vec2(-835.55,568.11):six?vec2(-848.92,590.41):vec2(-831.25,583.26);
  vec2 b=across?vec2(-844.83,529.71):six?vec2(-913.96,606.02):vec2(-784.63,570.93);
  if(lower){
    if(across){a=vec2(-831.25,583.26);b=vec2(-828.87,592.14);}
    else if(n.x< -.65){a=vec2(-844.29,601.85);b=vec2(-847.14,589.98);}
    else if(n.z>.5){a=vec2(-837.64,634.58);b=vec2(-777.43,619.42);}
    else if(six){a=vec2(-861.06,581.32);b=vec2(-850.85,578.73);}
    else{a=vec2(-835.55,568.11);b=vec2(-826.15,565.86);}
  }
  vec2 axis=normalize(b-a),side=vec2(-axis.y,axis.x);
  float denom=dot(side,ray.xz);
  float dist=dot(a-p.xz,side)/(abs(denom)>.001?denom:.001);
  float x=dot(p.xz-a+dist*ray.xz,axis),y=p.y+dist*ray.y;
  float end=across?0.:six?11.65:10.64;
  float roof=mix(six?4.36:7.28,20.1,smoothstep(end-.08,end+.08,x));
  if(lower)roof=across?7.49:n.x< -.65?4.08:20.1;
  float block=step(.01,dist)*smoothstep(-.08,.08,min(x,length(b-a)-x))
             *(1.-smoothstep(roof-.12,roof+.12,y));
  vec2 bays=vec2((x-end)/3.51,(y-.28)/3.14);
  vec2 opening=abs(fract(bays)-.5);
  float resolve=1.-smoothstep(.095,.5,max(fwidth(bays.x),fwidth(bays.y)));
  float dark=(1.-smoothstep(.13,.22,opening.x))*(1.-smoothstep(.20,.33,opening.y));
  float horizon=smoothstep(-.17,.21,ray.y);
  vec3 sky=mix(vec3(.077,.111,.159),vec3(.092,.108,.127),cloud)*(.56+.66*horizon);
  vec3 wall=mix(vec3(.046,.059,.062),vec3(.087,.097,.103),smoothstep(roof-1.32,roof-1.16,y));
  wall*=1.-.47*mix(.19,dark,resolve);
  vec3 reflected=mix(sky,wall,block);
  reflected=mix(vec3(.041,.051,.043),reflected,smoothstep(-.19,-.02,ray.y));
  // Sliding panels, fabric behind the sash, and the shadow of the lintel.
  vec3 along=vec3(n.z,0.,-n.x);
  vec2 cloth=uv+vec2(dot(eye,along),eye.y)*mix(vec2(.092,.071),vec2(.138,.098),narrow)/max(.32,facing);
  float seed=tint.g*11.3;
  float wave=cloth.x*mix(9.8,6.5,narrow)+.082*sin(4.21*cloth.y+seed)+seed+.94*linen;
  float cut=.51+.021*sin(seed*5.2+3.7*cloth.y)+.045*(1.-cloth.y);
  float aa=clamp(fwidth(cloth.x)*.68,.004,.27);
  float width=clamp(fwidth(cloth.y)*.68,.003,.24);
  float fold=1.-smoothstep(.26,.94,fwidth(wave));
  float phase=wave*6.283185;
  float pleat=1.+fold*(.184*cos(phase)-.063*sin(phase*2.)+.032*sin(phase*3.));
  float draw=max(left*(1.-smoothstep(cut-aa,cut+aa,cloth.x)),
                 right*smoothstep(1.-cut-aa,1.-cut+aa,cloth.x));
  float head=mix(.737,.986,high);
  draw*=1.-smoothstep(head-width,head+width,cloth.y);
  float reveal=min(min(uv.x,1.-uv.x),min(uv.y,1.-uv.y));
  float rim=.76+.24*smoothstep(.0,.073,reveal);
  float base=.73+.32*smoothstep(3.,18.,p.y);
  float transom=smoothstep(.73-width,.73+width,uv.y);
  vec3 glass=reflected*(.18+.91*graze+.19*transom+.056*wet);
  vec3 room=(vec3(.014,.015,.017)+.054*tint)*base;
  vec3 curtain=mix(vec3(.096,.136,.151),vec3(.121,.136,.133),linen);
  curtain*=pleat*base*(.888+.64*tint.g)*(.77+.23*smoothstep(.0,.19,head-cloth.y));
  room=mix(room,curtain,draw*(1.-.62*sheer)*(1.-.76*graze));
  vec3 rgb=(glass+room)*mix(1.04,1.,cloud)*mix(vec3(1.),vec3(.79,.65,.57),lowSun);
  vec3 lamp=mix(vec3(.93,.535,.206),vec3(.68,.605,.397),linen);
  vec3 evening=lamp*lit*(.61+.27*uv.y)*mix(1.,(.22+.39*sheer)*pleat,draw);
  vec3 ambient=reflected*vec3(.066,.098,.163)*(.82+.67*graze)+.038*room;
  if(lower){
    // Frosted service panes and two barred upper windows. The low
    // wing has neither tall bedroom lights nor a full view of the sky.
    float privacy=step(2.5,tags.x);
    float barred=step(1.5,tags.x)*(1.-privacy);
    float top=smoothstep(.704,.763,uv.y);
    vec3 inside=mix(vec3(.014,.016,.021),vec3(.033,.033,.04),privacy);
    inside+=barred*mix(vec3(.0,.005,.011),vec3(.034,.027,.024),top);
    if(tags.x>3.5)inside=vec3(.043,.055,.061)*pleat;
    vec3 sheet=inside+reflected*(.375+.43*graze+.064*wet);
    sheet*=.9+.1*smoothstep(.02,.20,1.-uv.y);
    return rim*mix(sheet*mix(1.,.72,lowSun),ambient+.012*sheet,nights);
  }
  return rim*mix(rgb,ambient+evening,nights);
}
`
