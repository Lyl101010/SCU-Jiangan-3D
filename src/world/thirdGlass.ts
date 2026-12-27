import {binStart,binStep,facingEdges,perRow,streetBins,streetRows} from './thirdView'
import {thirdShade} from '../core/eastThirdPlan'
import {seasonUniform} from './foliage'

// A thin sheet in front of the street wing. Keep the reflected landscape
// fixed in the frame of the whole street, including across mullions.
export const thirdGlass=/* glsl */`
varying vec2 roomUV;
uniform highp sampler2D thirdLayout;
uniform sampler2D hallTree;
uniform sampler2D hallNoise;
${seasonUniform}
float streetCross(vec2 a,vec2 b){return a.x*b.y-a.y*b.x;}
vec3 streetOutside(vec3 p,vec2 dir,float rise,float clouds,float night,float gold){
  vec2 start=vec2(roomUV.x,.045);
  float sky=smoothstep(-.018,.057,rise);
  float haze=texture2D(hallNoise,dir*.092+rise*.16).g;
  vec3 grain=mix(vec3(.18,.239,.248),vec3(.49,.636,.733),sky)*(.67+.41*haze);
  grain*=mix(vec3(1.),vec3(.76,.79,.81),clouds);
  grain+=gold*vec3(.38,.179,.048)*sky;
  vec3 outdoors=grain*mix(vec3(1.),vec3(.042,.076,.148),night);
  float nearest=300.;
  // Intersect the front and return edges of the dining hall and halls
  // Four and Five in the reflection plane. Windows are simplified.
  vec4 visible=vec4(0.);
  for(int j=0;j<${facingEdges.length};j++){
    vec4 edge=texelFetch(thirdLayout,ivec2(j,${perRow*streetRows.length}),0);
    float den=streetCross(dir,edge.zw);
    if(abs(den)<.0001)continue;
    float u=streetCross(edge.xy-start,dir)/den;
    float d=streetCross(edge.xy-start,edge.zw)/den;
    if(u<0.||u>1.||d<0.||d>nearest)continue;
    vec4 wall=texelFetch(thirdLayout,ivec2(j,${perRow*streetRows.length+1}),0);
    float y=p.y+rise*d;
    if(y<0.||y>wall.x)continue;
    nearest=d;
    visible=vec4(u*length(edge.zw),y,y*wall.y/wall.x,wall.z);
  }
  if(nearest<299.){
    vec2 col=vec2(visible.x*.327,visible.z);
    vec2 pane=1.-smoothstep(vec2(.18,.21),vec2(.31,.35),abs(fract(col)-.5));
    vec3 tint=mix(vec3(.341,.164,.137),vec3(.407,.414,.418),max(visible.w,step(19.2,visible.y)));
    float lit=step(.79,fract(dot(floor(col),vec2(.711,.137))));
    outdoors=mix(tint*(1.-.63*pane.x*pane.y),tint*.068+vec3(.39,.318,.17)*lit*pane.x*pane.y,night);
  }
  if(rise<-.001){
    float ground=max(0.,(p.y-.06)/-rise);
    if(ground<nearest){
      nearest=ground;
      float v=start.y+ground*dir.y;
      float lawn=smoothstep(9.9,10.6,v)*(1.-smoothstep(24.,25.,v));
      float walk=max(step(6.29,v)*(1.-step(10.28,v)),step(15.45,v)*(1.-step(19.62,v)));
      outdoors=mix(mix(vec3(.139,.146,.152),vec3(.082,.195,.066),lawn),
        vec3(.297,.291,.267),walk)*(.84+.19*haze)*(1.-.919*night);
    }
  }
  // Use the campus crown atlas, reprojecting at the stem rather than
  // flattening a whole row onto one plane. Ray gradients stay continuous
  // as a lookup switches columns.
  vec2 dx=dFdx(dir),dy=dFdy(dir);
  vec2 stepX=dFdx(vec2(roomUV.x,p.y)),stepY=dFdy(vec2(roomUV.x,p.y));
  float riseX=dFdx(rise),riseY=dFdy(rise);
  const float rows[3]=float[](${streetRows.map(n=>n.toFixed(2)).join(',')});
  for(int j=2;j>=0;j--){
    float projected=start.x+(rows[j]-start.y)*dir.x/max(.012,dir.y);
    int bin=int(floor((projected-(${binStart.toFixed(1)}))/${binStep.toFixed(1)}));
    if(bin<0||bin>=${streetBins})continue;
    for(int i=${perRow-1};i>=0;i--){
      vec4 tree=texelFetch(thirdLayout,ivec2(bin,${perRow}*j+i),0);
      vec2 d=tree.xy-start;
      float along=dot(dir,d);
      float y=p.y+rise*along;
      if(along<0.||along>nearest||y<.002||y>=tree.z)continue;
      float wide=tree.z*(tree.w==4.?.78:tree.w==2.?.433:tree.w==3.?1.15:.965);
      float side=streetCross(dir,d);
      if(abs(side)>.497*wide)continue;
      vec2 uv=vec2(.5+side/wide,y/tree.z);
      vec2 cell=vec2(mod(tree.w,4.),1.-floor(tree.w*.25));
      vec2 scale=vec2(.25,.5);
      vec2 grad=scale/vec2(wide,tree.z);
      vec2 cx=vec2(streetCross(dx,d)+dir.y*stepX.x,stepX.y+riseX*along+rise*(dot(dx,d)-dir.x*stepX.x));
      vec2 cy=vec2(streetCross(dy,d)+dir.y*stepY.x,stepY.y+riseY*along+rise*(dot(dy,d)-dir.x*stepY.x));
      vec4 crown=textureGrad(hallTree,(uv+cell)*scale,cx*grad,cy*grad);
      crown.rgb=mix(crown.rgb,vec3(1.54,.93,.19)*crown.g,autumn*.81);
      outdoors=mix(outdoors,crown.rgb*vec3(.43,.64,.58)*(1.-.936*night),.94*crown.a);
    }
  }
  return outdoors;
}

// One shallow recess per structural bay. The old canopy shades the first
// five bays. Avoid lettering, logos and business-specific fittings.
vec3 streetWindow(vec3 p,vec3 n,vec3 eye,vec3 tint,float clouds,float rainHere,float gold,float night){
  vec2 direction=vec2(dot(eye.xz,vec2(-n.z,n.x)),max(.001,abs(dot(eye,n))));
  float planar=max(.012,length(direction));
  vec2 ray=direction/planar;
  vec3 outdoors=streetOutside(p,ray,eye.y/planar,clouds,night,gold);
  vec2 slope=vec2(direction.x,eye.y)/max(.075,direction.y);
  float bayWidth=texelFetch(thirdLayout,ivec2(0,${perRow*streetRows.length+1}),0).w;
  float bay=floor(roomUV.x/max(1.,bayWidth));
  float x=roomUV.x-(bay+.5)*bayWidth;
  vec2 local=vec2(x,p.y);
  vec2 edge=vec2(bayWidth*.5-.22,1.5);
  vec2 reach=(edge-sign(slope)*(local-vec2(0.,1.65)))/max(abs(slope),vec2(.001));
  float depth=clamp(min(reach.x,reach.y),0.,2.69);
  vec2 back=local+depth*slope;
  vec4 swatch=texture2D(hallNoise,(vec2(bay*7.+14.,39.)+.5)/256.);
  float arcade=1.-step(${thirdShade.end.toFixed(1)},roomUV.x);
  float valance=smoothstep(2.38,2.47,p.y);
  float floorHit=1.-smoothstep(.15,.21,back.y);
  float ceiling=smoothstep(3.09,3.145,back.y);
  float side=1.-smoothstep(0.,.055,edge.x-abs(back.x));
  vec3 colour=mix(vec3(.112,.126,.119),vec3(.184,.161,.117),swatch.r);
  vec3 room=colour*(.295+.26*swatch.b)*(.6+.4*back.y*.32);
  float interior=1.-max(ceiling,max(side,floorHit));
  vec2 panel=abs(back-vec2(.49-swatch.r,1.66));
  float aperture=interior*(1.-smoothstep(.888,.916,max(.92*panel.x,panel.y)));
  room=mix(room,vec3(.023,.036,.041),aperture*.84);
  room*=1.-.37*side-.22*floorHit;
  room+=ceiling*vec3(.037,.044,.042);
  // A low return and the bright underside visible in the historical image.
  vec2 counter=local+min(1.38,depth)*slope;
  float ledge=arcade*step(1.38,depth)*(1.-smoothstep(1.03,1.067,counter.y));
  float lip=1.-smoothstep(.023,.043,abs(counter.y-1.02));
  room=mix(room,vec3(.062,.077,.071)+lip*vec3(.18,.213,.22),ledge);
  float lamp=ceiling*(1.-smoothstep(.08,.132,abs(depth-1.66)))*
             (1.-smoothstep(.58,.65,abs(abs(back.x)-.896)));
  float enabled=max(.47*arcade,smoothstep(.428,.74,swatch.g));
  vec3 warm=mix(vec3(.94,.805,.622),vec3(.735,.875,.96),swatch.a);
  room*=mix(vec3(1.),vec3(.63,.57,.49),gold);
  room=mix(room,room*(.144+warm*enabled*3.33),night);
  room+=lamp*warm*enabled*(.52+1.56*night);
  float edgeFade=1.-smoothstep(.0,.22,edge.x-abs(x));
  float rim=pow(clamp(1.-direction.y,0.,1.),3.);
  float reflectance=.288+.445*rim+.11*rainHere;
  vec3 colourGlass=mix(room*vec3(.77,.976,.95),outdoors,reflectance);
  colourGlass*=1.-.264*edgeFade;
  colourGlass*=1.-.38*arcade*smoothstep(1.33,3.06,p.y);
  colourGlass*=1.-.14*smoothstep(2.88,3.05,p.y);
  colourGlass=mix(colourGlass,tint*(1.-.89*night),.163*valance);
  return colourGlass;
}
`
