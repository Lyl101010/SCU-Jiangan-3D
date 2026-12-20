import {whiteOrigin,whiteYaw,whitePlan as plan,whiteLength,whiteSpan} from '../model/whitePlan'

/** Match the lamp pools to the pavement, the foot of each post and the
 * two rails. Run the same small function on the motion path. */
export const whiteLight=/* glsl */`
vec2 whiteCoordinates(vec3 p){
  vec2 t=p.xz-vec2(${whiteOrigin.join(',')});
  vec2 axis=vec2(${Math.cos(whiteYaw).toFixed(8)},-${Math.sin(whiteYaw).toFixed(8)});
  return vec2(dot(t,axis),dot(t,vec2(-axis.y,axis.x)));
}

float whitePost(float u){
  return abs(fract((u-${plan.inset})/${whiteSpan.toFixed(8)}+.5)-.5)*${whiteSpan.toFixed(8)};
}

vec3 whiteFinish(vec3 rgb,vec3 colour,vec3 p,float lamps,float evening){
  vec2 uv=whiteCoordinates(p);
  float rail=uv.y>0.?${plan.rail[1]}:${plan.rail[0]};
  float side=abs(uv.y-rail);
  float foot=1.-smoothstep(.282,.62,side);
  float post=1.-smoothstep(.08,.23,whitePost(uv.x));
  float shadow=.0;
  if(p.y<.24){
    shadow=.23*foot+.24*post*foot;
  }else{
    // Dark seam beneath the handrail and above the plinth.
    shadow=.22*exp(-abs(p.y-.47)*16.)+.14*exp(-abs(p.y-1.083)*21.);
    shadow+=.171*post*(1.-smoothstep(.082,.124,side));
  }
  rgb*=1.-shadow;
  if(evening>.001){
    float kerb=uv.y>0.?${plan.kerb[1]}:${plan.kerb[0]};
    float along=abs(fract((uv.x-5.43)/${((whiteLength-10.86)/10).toFixed(8)}+.5)-.5);
    float edge=max(0.,abs(uv.y-kerb)-.07);
    float spill=(1.-smoothstep(.012,.12,along))*(1.-smoothstep(.0,.71,edge));
    spill*=step(4.8,uv.x)*step(uv.x,${(whiteLength-4.8).toFixed(5)});
    vec3 beam=vec3(1.31,.83,.42)*(.74*lamps+.16*spill);
    rgb+=evening*(.095+colour)*beam*(1.-shadow);
  }
  return rgb;
}`

/** Grain and stone joints use local metres, independent of the UVs on
 * the instanced posts. Keep paint continuous across the split quads. */
export const pavingPattern=/* glsl */`
float pavingJoints(vec2 st,vec2 width){
  vec2 d=abs(fract(st+.5)-.5);
  vec2 px=clamp(fwidth(st)*.5,.001,.4);
  vec2 joint=(1.-smoothstep(width-px,width+px,d))*min(vec2(1.),width/px);
  return max(joint.x,joint.y);
}
// Compare a small neighbourhood of jittered, differently tilted stones.
// Keep mortar and aggregate close in brightness. Below a few pixels they
// merge into the dark strip rather than drawing a distant dotted line.
float kerbPebbles(vec2 metres){
  vec2 st=metres/vec2(.041,.036),base=floor(st);
  vec2 px=fwidth(st);
  float visible=1.-smoothstep(.21,.83,max(px.x,px.y));
  if(visible<.01)return .805;
  vec3 seed=vec3(0.);
  vec2 point=vec2(0.);
  float r=4.;
  for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
    vec2 ij=base+vec2(float(i),float(j));
    vec3 q=fract(vec3(ij.xyx)*vec3(.1133,.1079,.1577));
    q+=dot(q,q.zyx+27.31);
    vec3 h=fract((q.xxy+q.yzz)*q.zyx);
    vec2 d=st-ij-.5-.73*(h.xy-.5);
    d.x+=.96*(h.b-.5)*d.y;
    d*=vec2(2.4,2.13)+.963*(h.yx-.5);
    float ds=dot(d,d);
    if(ds<r){r=ds;point=d;seed=h;}
  }
  float edge=clamp((px.x+px.y)*1.62,.09,.82);
  float rock=1.-smoothstep(.88-edge,.88+edge,r);
  vec2 bias=point+vec2(.28,.31);
  float shine=exp(-8.*dot(bias,bias));
  float value=.439+rock*(.47+seed.z*.94-.497*r-.39*point.x-.31*point.y+shine*.53);
  return mix(.805,value,visible);
}
`

export const whiteStone=pavingPattern+/* glsl */`
uniform sampler2D whiteNoise,whiteGround;
// Shallow stylized foliage in the centre of each large field. A dark
// bevel and a narrower highlight meet along each cut. No photo textures.
float whiteCarving(vec2 st,float noise){
  float line=.022+.04*sin(st.x*9.32-.61);
  float width=st.y-line;
  float edge=abs(width)-.0048;
  vec2 pair=vec2(fract(st.x*5.8)-.5,width*10.);
  float slope=sign(pair.y);
  pair=vec2(pair.x+pair.y*slope*.29,abs(pair.y)-.382);
  float leaf=abs(length(pair*vec2(1.03,.61))-.236)/6.1-.0043;
  float d=min(edge,leaf)+(noise-.5)*.006;
  return (smoothstep(-.012,-.001,d)-1.)*.13+
         (1.-smoothstep(.001,.008,abs(d-.0024)))*.084;
}
vec3 whiteSurface(vec3 rgb,vec3 colour,vec3 p,float wet){
  vec2 uv=whiteCoordinates(p);
  float z=uv.y;
  float v=abs(z-(z>0.?${plan.rail[1]}:${plan.rail[0]}));
  float distanceToEye=length(cameraPosition-p);
  float detail=1.-smoothstep(9.,42.,distanceToEye);
  vec2 plane=vec2(uv.x+p.y*.624,uv.y+p.y*1.123);
  vec3 fine=texture2D(whiteNoise,plane*.547).rgb;
  vec3 grit=texture2D(whiteNoise,plane*.119+vec2(.081,.06)).rgb;
  vec3 smoke=texture2D(whiteNoise,plane*.012).rgb;
  if(p.y<.24&&v>.281){
    float strip=abs(z-${plan.lane});
    float walk=1.-smoothstep(1.,2.,abs(uv.x-${(whiteLength*.5).toFixed(5)})-${(whiteLength*.5-2).toFixed(5)});
    if(colour.r>colour.g*1.85){
      if(strip>.838&&walk>.5){
        float joint=pavingJoints((uv-vec2(26.89,${plan.lane}))/vec2(.218,.18),vec2(.019,.013));
        rgb*=(1.+(grit.g-.5)*.25-.68*joint*detail);
      }else{
        // Pale flakes embedded in the red aggregate. Avoid bright specks
        // once a pixel covers multiple grains.
        rgb*=1.+(grit.r-.5)*.244+(fine.g-.5)*.67;
        float bounce=clamp(dot(rgb,vec3(1.8,1.6,.65)),.018,1.);
        rgb+=vec3(.104,.088,.071)*smoothstep(.69,.938,fine.r)*detail*bounce;
      }
    }else if(colour.g<.72){
      float curb=abs(z-(z>0.?${plan.kerb[1]}:${plan.kerb[0]}));
      if(curb<.218&&walk>.5){
        rgb*=kerbPebbles(uv)*(1.06+(grit.g-.49)*.443+(fine.b-.51)*.3);
      }else{
        vec2 cell=(uv.yx-vec2(9.946,26.89))/vec2(.436,.218);
        float red=z>0.&&walk>.5&&mod(floor(cell.y),28.)<.5?1.:0.;
        cell.x*=1.+red;
        cell.x+=.5*mod(floor(cell.y),2.);
        float joint=pavingJoints(cell,vec2(.009,.018));
        float tile=fract(dot(floor(cell),vec2(.413,.721)));
        rgb*=mix(vec3(1.),vec3(1.04,.294,.236),red*detail);
        rgb*=1.+detail*((tile-.5)*.209-.704*joint)+.137*(grit.b-.5);
      }
    }
    rgb*=1.-wet*.156;
  }else{
    rgb*=1.163+.127*(smoke.g-.5)+.074*(grit.b-.5)+.14*(fine.b-.5);
    float gap=whitePost(uv.x);
    if(detail>.0&&abs(p.y-.778)<.2&&abs(v-.095)<.003){
      vec2 st=vec2(.5*${whiteSpan.toFixed(8)}-gap,p.y-.778);
      float mask=(1.-smoothstep(.54,.678,st.x))*(1.-smoothstep(.11,.171,abs(st.y)));
      rgb*=1.+detail*mask*whiteCarving(st,grit.g);
    }
    if(p.y<.436&&p.y>.22){
      float gapU=abs(fract((uv.x-${plan.inset})*2./${whiteSpan.toFixed(8)}+.5)-.5);
      rgb*=1.-detail*.23*(1.-smoothstep(.002,.013,gapU));
    }
    // Shallow paired loops around the round stone caps. The ornament
    // is an approximation rather than a traced inscription.
    if(detail>.001&&p.y>1.448&&p.y<1.708){
      vec2 a=vec2(whitePost(uv.x),v);
      float turn=atan(a.x,max(.0001,a.y))/1.5707963;
      vec2 loop=vec2((turn-.5)*1.14,fract((p.y-1.445)/.089)-.5);
      float ring=length(loop);
      float shade=exp(-76.*abs(ring-.305))-exp(-63.*abs(ring-.246));
      rgb*=1.+detail*.24*shade;
    }
  }
  return rgb;
}
`
