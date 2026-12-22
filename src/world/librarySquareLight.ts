import {forecourt} from './libraryView'
import {oppositeSchool} from './librarySchool'
import {radii} from './libraryLandscape'

// Four rows per station. At the height of each fragment compare the
// reflected line of sight with the top and base of the hit. Distance is
// encoded in the green channel, with larger values for nearer objects.
export const squareView=oppositeSchool+/* glsl */`
uniform sampler2D libraryView;
float windowMask(vec4 hit,float slope,float y,float blur){
  float invD=hit.g/(110.*max(.006,1.-hit.g));
  float a=.5+atan(4.*(slope+(y-${forecourt.height.toFixed(2)})*invD))*.318309886;
  float top=hit.r+hit.a/256.;
  float above=smoothstep(-.007,.006,slope+y*invD);
  return smoothstep(.018,.064,hit.g)*smoothstep(-blur,blur,top-a)*above;
}
vec3 squareWindows(vec3 daylight,vec3 p,vec3 r,vec3 room,float recessed,float interior,PanePixel px){
  float weight=smoothstep(.025,.206,r.z)*(1.-smoothstep(.12,.31,abs(r.y)));
  if(weight<.001)return daylight;
  float az=.5+atan(r.x,r.z)*.318309886;
  float slope=r.y/max(length(r.xz),.001);
  float station=clamp((p.x-(${forecourt.a.toFixed(2)}))/${(forecourt.b-forecourt.a).toFixed(4)},0.,1.);
  vec2 uv=vec2(az,(.5+station*${forecourt.samples-1}.)/${4*forecourt.samples}.);
  vec4 high=textureLod(libraryView,uv,0.);
  vec4 wall=textureLod(libraryView,uv+vec2(0.,.25),0.);
  vec4 grove=textureLod(libraryView,uv+vec2(0.,.5),0.);
  vec4 trees=textureLod(libraryView,uv+vec2(0.,.75),0.);
  float found=max(max(high.g,wall.g),max(grove.g,trees.g));
  // When streaming or outside the useful viewing distance, keep the
  // ordinary reflection. A missing profile samples as transparent black.
  weight*=smoothstep(.008,.08,found);
  float limit=min(.031,.003+.62*(abs(px.rx.y)+abs(px.ry.y)));
  float nearWall=windowMask(wall,slope,p.y,limit);
  float built=max(nearWall,windowMask(high,slope,p.y,limit));
  float light=mix(high.b,wall.b,nearWall);
  float depth=mix(high.g,wall.g,nearWall)*built;
  float farLeaves=windowMask(trees,slope,p.y,limit+.007)*smoothstep(-.008,.014,trees.g-depth);
  float nearLeaves=windowMask(grove,slope,p.y,limit+.009)*smoothstep(-.008,.014,grove.g-depth);
  float leaves=max(nearLeaves,farLeaves);
  float crown=mix(trees.b,grove.b,nearLeaves);
  // The silver-lit floors are divided by dark recessed window bands.
  // Filter the repeating lines by the actual angular pixel height.
  float range=110.*(1./max(.085,depth)-1.);
  float storey=(p.y+slope*range)*.232;
  float pixel=.232*(px.span.y+range*(abs(px.rx.y)+abs(px.ry.y)));
  float belt=.5+.5*cos(6.283185*storey)*(1.-smoothstep(.14,.72,pixel));
  float lit=light*smoothstep(.09,.49,depth);
  vec3 facade=vec3(.079,.066,.056)+vec3(.254,.209,.15)*lit*(.31+1.07*belt);
  if(nearWall>.01)facade=mix(facade,oppositeLight(facade,p,r,px,range,light),nearWall);
  vec3 foliage=vec3(.018,.022,.012)+vec3(.064,.053,.027)*crown*(.35+room.g);
  vec3 ground=vec3(.09,.066,.044)*(.67+.64*room.g);
  vec3 sky=vec3(.291,.288,.237)*(.59+.58*room.r);
  vec3 exterior=mix(ground,sky,smoothstep(-.016,.012,slope));
  exterior=mix(exterior,facade,built);
  exterior=mix(exterior,foliage,leaves);
  // Only the two larger rings surround the entire entrance. Reuse the
  // lake-side geometry for the closest resolved crowns in front of it.
  vec4 outerTree=hallRing(p,r,${radii[2]}.,0.,px);
  vec4 middleTree=hallRing(p,r,${radii[1]}.,1.,px);
  exterior=mix(exterior,outerTree.rgb*vec3(.83,.76,.57),outerTree.a*.86);
  exterior=mix(exterior,middleTree.rgb*vec3(.79,.71,.52),middleTree.a*.87);
  // At the horizon the warmer western light reaches the panes that
  // face back towards Qiming. Recesses retain some interior colour.
  exterior*=.72+.55*room.r+.12*room.b;
  float west=1.-smoothstep(-.18,.87,r.x);
  exterior*=mix(vec3(.83,.79,.765),vec3(1.074,1.01,.975),west);
  exterior+=vec3(.036,.022,.011)*interior;
  exterior*=1.-recessed*.42;
  return mix(daylight,exterior,.755*weight);
}
`
