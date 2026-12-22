import {libraryLandscape} from './libraryLandscape'
import {lakeRows} from '../model/libraryBack'

// Two UV channels already exist on each glass quad. Use the actual bay
// coordinate and the tagged reveal rather than an assumed panel width.
// The open window has its own normal, but sees the same reading bay.
export const lakeReadingRoom=libraryLandscape+/* glsl */`
varying vec2 lakePane;
vec3 lakeWindows(vec3 p,vec3 ray,vec3 n,vec3 reflected,float facing,
                 float cloud,float night,float dusk,float band,PanePixel px,float afternoon){
  float wall=-lakePane.y;
  bool high=abs(wall-4.)<.3;
  bool middle=abs(wall-3.)<.3;
  bool low=abs(wall-2.)<.3||wall>5.5;
  bool folded=abs(wall-5.)<.3;
  float head=high?${lakeRows.right[0]}:low?${lakeRows.lower[0]}:${lakeRows.upper[0]};
  float pitch=high?${lakeRows.right[1]}:low?${lakeRows.lower[1]}:${lakeRows.upper[1]};
  float level=(p.y-head)/pitch;
  float h=fract(level),s=lakePane.x;
  vec2 key=vec2(floor(s)+wall*29.,floor(level)+187.);
  vec3 state=textureLod(skyNoise,(key+.5)/256.,0.).rgb;
  // Inward ray in a tangent frame. Vary the distance to the inner
  // shelves with the floor, but keep posts continuous from bay to bay.
  float incidence=max(.22,-dot(ray,n));
  vec2 slope=vec2(dot(ray.xz,vec2(n.z,-n.x)),ray.y)/incidence;
  float down=max(0.,(h-.104)*pitch)/max(.015,-slope.y);
  float up=max(0.,(.956-h)*pitch)/max(.015,slope.y);
  float travel=min(min(down,up),6.95);
  float u=s+travel*slope.x*.87;
  float y=h+travel*slope.y/pitch;
  float ceiling=smoothstep(.83,.954,y);
  float lower=1.-smoothstep(.127,.22,y);
  float dz=travel<6.95?px.span.y/max(.015,abs(slope.y)):0.;
  float du=px.bay+dz*abs(slope.x)*.87;
  float df=px.span.y/pitch;
  float upright=repeatedRail(.221*u+.26,.037,.221*du);
  float fins=repeatedRail(u+.38,.062,du);
  float pipes=repeatedRail(travel*.451+.43,.061,dz*.451)*(1.-repeatedRail(u*.274,.096,du*.274))*ceiling;
  float desk=(1.-smoothstep(.012,.045,abs(y-.312)))*(1.-repeatedRail(u*.6,.175,du*.6));
  float blind=smoothstep(.756,.847,state.z)*smoothstep(.46,.52,h);
  float edge=1.-.16*repeatedRail(s,.025,px.bay)-.067*repeatedRail(level,.023,df);
  float slab=max(band,1.-smoothstep(.087,.11,h));
  float side=1.-.44*upright-.13*fins-.15*blind;
  float inside=side*(.168+.42*ceiling+.776*pipes+.094*desk+.14*lower+.219*blind);
  // The lake horizon and the bright high bay give a broad silver
  // reflection. Keep the indented bay in the shade of its two returns.
  vec2 a=normalize(reflected.xz+vec2(.0001));
  vec3 field=textureLod(skyNoise,.32*a+.5+reflected.y*vec2(.18,-.23),px.skyLod).rgb;
  float sky=smoothstep(-.074,.076,reflected.y+.064*(field.g-.48));
  float lobe=pow(clamp(facing,0.,1.),19.)*(1.-cloud);
  float rim=pow(1.-min(incidence,1.),2.);
  float west=high?.5+.5*smoothstep(0.,.67,-n.x):0.;
  float ripple=smoothstep(.04,.73,reflected.y);
  vec3 air=mix(vec3(.449,.559,.631),vec3(.056,.187,.405),ripple);
  air=mix(air,vec3(.368,.44,.482),cloud*.82);
  air+=vec3(.55,.469,.36)*(lobe+west*.49)*(.56+.51*field.x);
  float golden=autumn*(1.-smoothstep(.03,.62,cloud))*(1.-smoothstep(.05,.4,night));
  // The exposed upper bend catches more of the pale sky. Keep the
  // recessed return cool and let the tree rings shade its lower panes.
  vec3 pearl=air*vec3(1.43,1.09,.949)+vec3(.465,.243,.137)*(.6+.78*field.g);
  float skyWindow=(high?1.:folded?.82:middle?.27:.39)*(1.-.73*ripple);
  air=mix(air,pearl,golden*skyWindow);
  if(afternoon>.5){
    // Broad reflection of the sunlit western sky. The upper bend
    // reflects a near-white cloud bank. The inset stays cooler. Leave
    // the lower storeys, tilted vents and foreground trees in shade.
    float horizon=1.-smoothstep(.115,.53,abs(reflected.y));
    float aspect=.64+.36*facing*facing;
    float height=smoothstep(3.5,14.,p.y);
    float light=horizon*aspect*height*(1.-.56*autumn)*(.62+.79*field.g);
    vec3 tint=high?vec3(1.37,2.89,2.36):vec3(.84,1.97,1.84);
    air+=light*tint*(high?1.:middle?.96:folded?.82:low?.46:.67);
  }
  vec3 ground=mix(vec3(.029,.067,.067),vec3(.154,.245,.263),field.g);
  vec3 image=mix(ground,air,sky);
  image*=.778+.47*field.r;
  // Follow the curved facade normal for each bay. The reflection is
  // projected from the observer, while the bands stay on the pane.
  image=hallLandscape(image,p,toHall(reflected),px);
  image*=1.-golden*(.12+.18*float(middle))*(1.-smoothstep(6.,20.,p.y));
  float brightness=high?1.12:middle?.671:folded?1.06:.81;
  vec3 day=(image*(.74+rim*.31+.16*ceiling)+vec3(.076,.073,.065)*inside)*brightness;
  day*=.84+.26*state.y+.07*blind;
  day*=1.-.415*slab-.105*upright;
  // A shelf across the upper level of the low wing is dark; the
  // transparent band below catches warmer artificial light at dusk.
  float cutoff=high?25.08:middle?23.48:low?17.88:22.23;
  float lit=1.-smoothstep(cutoff-.17,cutoff+.12,p.y);
  float shade=high?.48:middle?.64:low?1.25:1.22;
  float on=.23+.77*smoothstep(.07,.35,state.r);
  vec3 lamp=mix(vec3(1.28,.582,.152),vec3(1.19,.876,.456),state.b);
  if(low||folded||abs(wall-1.)<.3){
    float edgeLight=smoothstep(.08,.5,n.x);
    lamp*=mix(vec3(1.),vec3(1.62,1.03,.48),dusk*(.56+.4*edgeLight));
    inside+=dusk*edgeLight*(.146+.12*state.b)*(1.-.51*upright);
  }
  float power=inside*lit*shade*on*(1.-.93*slab);
  vec3 after=mix(vec3(.009,.018,.035),image*vec3(.275,.244,.189)+vec3(.014,.027,.043),dusk);
  vec3 evening=after*(.78+.38*state.g)+lamp*power;
  vec3 color=mix(day,evening,clamp(night+.51*dusk,0.,1.))*edge;
  #ifdef READING_ROOM
    // Geometric reveals are reduced during software motion. Keep only
    // their pixel coverage at the true boundaries, including the fold.
    float line=max(libraryJoint(level-.093,.019,df),libraryJoint(level-.398,.022,df));
    line=max(line,max(libraryJoint(level-.639,.021,df),libraryJoint(level,.018,df)));
    if(!high&&p.y>head+2.13){
      float topRail=1.-smoothstep(.025,.079,abs(p.y-25.22));
      line=low||middle?0.:topRail;
    }
    float frame=max(libraryJoint(s,.066,px.bay),line);
    color=mix(color,vec3(.049,.066,.073)*(1.-night*.74),frame*.92);
  #endif
  return color;
}
`
