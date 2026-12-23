import {scooter} from './scooter'
import {seeded} from '../core/geometry'
import {at,type Pass,type Site} from './placeFrame'
import {southGate,southYaw,southLevel as grade,southOpening,southGlass,southPiers,southCenter,southReaders,southScooter} from './southGatePlan'

const grey=0xbdb7ac
const sand=0xd3c9b7
const frame=0xc8bfb0
const stone=[0xc6bfb5,0xb9b3a9,0xc2bbaf,0xbeb9b1,0xc6c1b8]
const reveal=[0x7c736a,0x685c53,0x54493e,0x655950,0x82766a]
const shade=0x3c4140
const trim=0x858883

/** Seven courses on the exterior, a shaded return inside. Leaving joints
 * open to a recessed stone core makes the verticals visible in side light. */
function opening({m,detail}:Pass,{box,p,barrier,volume}:Site,x:number){
  const {half,offset,post}=southOpening
  for(const k of [-1,1]){
    const u=x+k*offset
    barrier(u,0,post,2*half,6.284)
    if(!m)continue
    box(u,3.125,0,.713,6.184,4.276,detail?0x716a60:grey)
    const outer=u+k*.372,inner=u-k*.372
    for(let i=0;i<(detail?7:1);i++){
      const bottom=detail?grade+i*.878:.036,top=detail?bottom+.865:6.207
      const color=detail?stone[(i+(u>0?2:0))%5]:grey
      for(const v of [-half,half]){
        m.quad(p(outer,bottom,v),p(inner,bottom,v),p(inner,top,v),p(outer,top,v),color)
      }
      const count=detail?3:1
      for(let j=0;j<count;j++){
        const a=-half+2*half*j/count,b=-half+2*half*(j+1)/count-.013
        m.quad(p(outer,bottom,a),p(outer,bottom,b),p(outer,top,b),p(outer,top,a),
          detail?stone[(i+j*3+(k<0?1:0))%5]:grey)
      }
    }
    for(let j=0;j<(detail?5:1);j++){
      const a=detail?-half+.862*j:-half,b=detail?a+.86:half
      const color=detail?reveal[j]:reveal[1]
      m.quad(p(inner,.041,a),p(inner,.041,b),p(inner,3.706,b),p(inner,3.706,a),color)
      m.quad(p(inner,3.706,a),p(inner,3.706,b),p(inner,5.457,b),p(inner,5.457,a),0x6c6053)
    }
  }
  volume(x,0,1.61,4.352,3.60,6.284)
  if(!m)return
  // A recess across the stone head. The opening remains open to the other
  // side, including the narrow strip beneath the lamp.
  box(x,4.57,0,1.61,1.74,3.956,0x918678)
  box(x,5.828,0,1.612,.81,4.29,0x746e68)
  box(x,6.24,0,3.139,.088,4.352,0x857d71)
  box(x,3.698,0,1.605,.035,3.964,0x4c4237)
  for(const d of [-1,1]){
    box(x,5.816,d*2.148,1.596,.798,.016,grey)
    if(!detail)continue
    for(let j=0;j<2;j++){
      const y=3.708+.864*j
      m.quad(p(x-.8,y,d*1.993),p(x+.8,y,d*1.993),p(x+.8,y+.843,d*1.993),p(x-.8,y+.843,d*1.993),j?0xb2a99e:0xafa698)
    }
    box(x,5.415,d*2.056,1.596,.043,.186,0x574c43)
    box(x,3.709,d*2.04,1.603,.068,.11,0x66594a)
  }
  if(detail)box(x,3.648,0,.793,.059,.257,shade,'metal')
  box(x,3.612,0,.64,.023,.135,0xf8df9c,'lit')
}

/** Each side has a full-height glazed corner set behind a pale stone
 * frame. The long blades turn the corner instead of ending at a wall. */
function glassHouse({detail,m}:Pass,f:Site,s:number){
  const {box,barrier}=f
  const {left:a,right:b,z,depth}=southGlass
  const x=(a+b)/2,w=b-a
  barrier(s*x,z,w,depth,5.71)
  if(!m)return
  box(s*x,5.284,.175,w,.802,5.11,sand)
  box(s*x,5.682,.175,w+.022,.056,5.159,0x89857c,'roof')
  for(const edge of [a+.56,b-.56]){
    for(const side of [-1,1]){
      box(s*edge,2.455,.175+side*2.017,1.12,4.9,1.076,frame)
      if(detail){
        for(let i=1;i<=5;i++)box(s*edge,.062+i*.878,.175+side*2.556,1.111,.015,.026,0x938b7c,'metal')
      }
    }
  }
  box(s*x,.21,.175,w-.162,.335,5.062,0x9f9688)
  box(s*24.864,2.51,.18,15.162,4.767,3.897,0x248852,'glass')
  if(detail){
    box(s*x,4.872,.175,w-.102,.058,4.96,0x7f786c)
    // Stiles along the facade and just inside the turn.
    for(let i=0;i<=12;i++){
      for(const d of [-1,1]){
        box(s*(17.275+1.265*i),2.644,.18+d*1.977,.089,4.515,.145,shade,'metal')
      }
    }
    for(let j=0;j<4;j++)box(s*17.249,2.627,-1.757+1.298*j,.105,4.52,.081,shade,'metal')
    for(const d of [-1,1]){
      for(let j=0;j<6;j++){
        box(s*(17.24+3.037*j),5.279,.175+d*2.558,.019,.793,.022,0x9a9187,'metal')
      }
      for(const h of [.456,2.406,4.777])box(s*24.86,h,.18+d*2.022,15.197,.076,.072,shade,'metal')
    }
  }
  // The blades and their six supports stay put when entering the
  // inexpensive movement pass. Only the thin leading lips disappear.
  for(const d of [-1,1])for(let j=0;j<6;j++)
    box(s*(17.24+3.037*j),2.689,.18+d*2.127,.101,4.551,.168,trim,'metal')
  for(let i=0;i<11;i++){
    const y=.524+i*.409
    for(const d of [-1,1]){
      const z=.175+d*2.213
      box(s*24.47,y,z,15.987,.083,.392,detail?0x868e89:trim,'metal')
      if(detail)box(s*24.47,y+.009,z+d*.2,15.984,.055,.027,0xb5b6af,'metal')
    }
    // Continue the dark blades over the short return behind the piers.
    box(s*16.865,y,.175,.38,.079,4.25,trim,'metal')
  }
}

function outboard(pass:Pass,s:number){
  const {m,detail}=pass
  // The two end spans as a group sit a little east of the stone portals.
  // Use one half-metre adjustment for both instead of fitting every edge.
  const site=at(pass,southGate.q(.5,0),southYaw)
  const {box,barrier,volume}=site
  // One wide and one narrow opening per end, measured from the plaza.
  // Their shared stone pier is wider than either end support.
  for(const [a,b,height] of southPiers){
    const x=s*(a+b)*.5,w=b-a
    box(x,height*.5,.336,w,height,4.51,frame,'stone',true)
    if(!detail)continue
    for(const sign of [-1,1]){
      const z=.336+2.256*sign
      for(let i=1;i<6;i++)box(x,i*height/6,z,w-.006,.016,.026,0x928d82,'metal')
      for(let i=1;i<Math.ceil(w/1.51);i++)
        box(s*(a+w*i/Math.ceil(w/1.51)),height*.5,z,.012,height,.018,0x938b7c,'metal')
    }
  }
  for(const [a,b,first,last,height] of [[35.34,43.225,37.60,42.60,5.23],[43.225,49.05,46.40,48,5.46]]){
    const x=s*(first+last)*.5,w=last-first,u=s*(a+b)*.5
    volume(u,.336,b-a+.03,4.61,height-.791,height+.086)
    box(x,height-.337,.336,w,.68,4.51,sand)
    box(u,height+.026,.336,b-a+.032,.12,4.61,0xada69c,'roof')
    box(x,height-.7,.336,w,.072,4.383,0x807667)
    box(x,height-.766,.336,Math.min(1.289,w*.48),.049,.204,0xf6eac2,'lit')
  }
  const gap=1.84+s*.5,center=s*34.415-.25
  barrier(center,.12,gap,.5,1.337)
  box(center,.401,.12,gap,.762,.5,0x797267)
  box(center,1.052,.12,gap,.569,.48,0x4a6534,'foliage')
  // Keep the planters out of both open spans.
  box(s*44.42,.314,-2.44,3.523,.551,1.116,0x948777,'stone',true)
  volume(s*44.42,-2.44,3.50,1.05,.548,1.29)
  if(m)hedgeLeaves(pass,site,s*44.42,-2.44,3.503,1.05,.566,1.234,true)
}

/** The interior panorama resolves four near faces in front of the pale
 * canopy, and three set farther back below the dark canopy. Use a wider
 * middle passage than a literal fit, preserving the checked walk lines. */
function readers({detail}:Pass,{box,beam,barrier}:Site,s:number){
  const side=s>0
  const posts=side?southReaders.east:southReaders.west
  const steel=side?0xb8b6a9:0x8e9795
  for(const [x,front] of posts){
    const u=Math.abs(x),v=front+.568
    box(x,.52,v,.18,.9,1.136,steel,'metal',true)
    box(x,.978,v,.196,.062,1.144,side?0xd1cabc:0x777e7c,'metal')
    box(x,.873,front-.008,.118,.09,.019,0x264a59,'metal')
    const end=x===posts[0][0]||x===posts[posts.length-1][0]
    const sign=u<12?-s:s,a=x+sign*.094,b=x+sign*.356
    if(end)barrier((a+b)/2,v,.262,.029,.93)
    if(!detail)continue
    box(x,.113,v,.202,.086,1.146,shade,'metal')
    box(x,.584,front-.008,.133,.288,.019,side?0x989587:0x68706f,'metal')
    box(x,.874,front-.02,.081,.041,.009,0x70d1de,'lit')
    if(side)box(x,1.019,front+.194,.128,.025,.221,0x31485a,'glass')
    else{
      box(x,1.139,front+.23,.046,.265,.042,shade,'metal')
      box(x,1.324,front+.23,.181,.223,.058,0x242c30,'metal')
      box(x,1.326,front+.195,.146,.183,.014,0x70839b,'glass')
    }
    // Leave short railings around the end cabinets, well outside
    // the path through the centre. The photographed panels are small.
    if(!end)continue
    for(const h of [.279,.914])beam([a,h,v],[b,h,v],.029,trim)
    for(let i=1;i<=2;i++)beam([a+(b-a)*i/2,.28,v],[a+(b-a)*i/2,.915,v],.023,trim)
    box((a+b)/2,.605,v,.217,.386,.012,side?0x345476:0x4d6a77,'metal')
  }
}

/** Temporary fabric cover over one side of the gate. A corner post is
 * set behind a cabinet. Allow 52 cm above the orbit camera. */
function canopy({m,detail}:Pass,{p,box,volume}:Site){
  const x=14.65,z=-.96
  box(x,1.465,z,.058,2.79,.058,0x64584a,'metal',true)
  box(x,.115,z,.283,.09,.272,shade,'metal',true)
  volume(13.82,-.941,2.994,2.844,2.301,2.918)
  if(!m)return
  const cloth=(i:number,f:number,y:number)=>{
    const a=i%4
    return p(x+((a===0||a===3?12.323:15.317)-x)*f,y,z+((a<=1?-2.363:.481)-z)*f)
  }
  for(let i=0;i<4;i++){
    const a=cloth(i,1,2.41),b=cloth(i+1,1,2.41)
    const c=cloth(i+1,.031,2.874),d=cloth(i,.031,2.874)
    m.quad(a,b,c,d,i%2?0xb99983:0xc69e89,'plaster')
    m.quad(a,cloth(i,1,2.301),cloth(i+1,1,2.301),b,0xa52647,'plaster')
    if(detail){
      m.beam(a,d,.012,.015,0x684836)
      m.beam(p(x,2.516,z),cloth(i,.65,2.705),.017,.017,0x65574c)
    }
  }
  box(x,2.864,z,.161,.09,.166,0x744d42,'metal')
}

function sideFurniture(pass:Pass,f:Site,s:number){
  const {m,detail}=pass
  if(s>0){
    canopy(pass,f)
    const bike=at(pass,f.q(southScooter.u,southScooter.v),southScooter.yaw)
    bike.barrier(0,0,.728,1.756,grade+1.27)
    if(m)scooter(m,bike,grade,0xb7276b,detail)
    return
  }
  // Small pale containers in the near view. Their use is unconfirmed.
  for(const [u,tint] of [[-13.61,0xcc9994],[-14.42,0xd9d9ce]]){
    f.barrier(u,-2.04,.33,.33,grade+.314)
    if(!m)continue
    m.cylinder(f.p(u,grade+.149,-2.04),.126,.298,tint,'plaster',.159,detail?12:7)
    if(!detail)continue
    m.cylinder(f.p(u,grade+.29,-2.04),.171,.039,0xede4d5,'plaster',.174,12)
    m.cylinder(f.p(u,grade+.311,-2.04),.147,.006,0x4b4135,'stone',.147,12)
  }
}

function passage(pass:Pass,site:Site,s:number){
  const {detail}=pass
  const {box,volume}=site
  const tint=0x999c94
  readers(pass,site,s)
  sideFurniture(pass,site,s)
  // The dark, thin shelter is on the right in the campus panorama.
  if(s<0){
    volume(s*13,-.702,4.894,3.87,3.438,3.748)
    box(s*12.997,3.671,-.709,4.87,.154,3.72,0x353d41,'metal')
    for(const d of [-1,1])box(s*13,3.578,-.702+1.864*d,4.894,.178,.135,0x343638,'metal')
    for(const u of [10.688,15.286])box(s*u,1.85,-1.993,.16,3.618,.158,shade,'metal',true)
    if(detail){
      for(let i=0;i<5;i++)box(s*(11.11+i*.91),3.514,-.698,.066,.152,3.591,shade,'metal')
    }
    box(s*12.77,3.485,-.497,1.657,.066,.182,0xc8dcea,'lit')
  }else{
    // Two small bins beside the planter, kept out of the aperture.
    box(7.123,.503,-2.481,.825,.869,.501,0x284641,'metal',true)
    if(!detail)return
    for(const u of [6.924,7.321]){
      box(u,.83,-2.533,.392,.184,.46,0x252e32,'metal')
      box(u,.959,-2.478,.39,.046,.557,tint,'metal')
      box(u,.636,-2.741,.158,.095,.018,0x447e75,'metal')
    }
    box(7.12,.492,-2.51,.028,.868,.514,tint,'metal')
  }
}

/** A clipped hedge with a slightly uneven crown. Model the margins in
 * silhouette rather than scattering detached cards over the pavement. */
export function hedgeLeaves(pass:Pass,{box,p}:Site,u:number,v:number,w:number,d:number,base:number,top:number,broad:boolean){
  const seed=seeded(1130+Math.round(Math.abs(w*231+v*571)))
  const palette=broad?[0x385228,0x476330,0x596a33,0x395526,0x717e3f]:
    [0x697636,0x606933,0x7d8841,0x8c9646,0x546632]
  const height=top-base
  box(u,base+height*.47,v,w,height*.94,d,palette[0],'foliage')
  if(!pass.detail||!pass.m)return
  const m=pass.m
  const n=Math.ceil(w/.138),step=w/n
  for(let i=0;i<n;i++){
    const x=u-w*.5+(i+.5)*step
    const y=top+.034*Math.cos(x*2.43)+.045*(seed()-.5)
    const tint=palette[Math.floor(seed()*palette.length)]
    const bottom=Math.min(y-.116,base+height*.9)
    box(x,(bottom+y)*.5,v,step+.015,y-bottom,d-.022,tint,'foliage')
    for(const sign of [-1,1]){
      const z=v+d*.5*sign
      // Small interlocking planes wrap the front and upper corners.
      const stages=broad?9:6
      for(let j=0;j<stages;j++){
        const t=Math.min(1,(j+seed())/(stages-2))
        const a=x+step*(seed()-.5),b=base+.032+(y-base-.044)*t
        const r=.029+.069*seed(),f=seed()*.12
        const c=t>=1?z-sign*seed()*.31:z-sign*.025
        const tone=palette[Math.floor(seed()*(t>.48?5:3))]
        m.quad(p(a-r,b-r,c),p(a+.74*r,b-.65*r,c),p(a+r,b+f,c+sign*.053),
          p(a-r*.48,b+r*.96,c+sign*.067),tone,'foliage')
      }
    }
  }
}

export function southFront(pass:Pass,site:Site){
  for(const s of [-1,1]){
    opening(pass,site,southOpening.x*s)
    glassHouse(pass,site,s)
    passage(pass,site,s)
    outboard(pass,s)
  }
  const {box}=site
  box(0,.153,0,southCenter.w,.238,southCenter.d,0x867d73,'stone',true)
  box(0,.285,0,14.8,.147,4.22,0x657c3d,'foliage')
  site.volume(0,-1.715,14.665,.757,.264,.895)
  site.volume(0,1.413,14.72,1.115,.302,1.846)
  if(!pass.m)return
  hedgeLeaves(pass,site,0,-1.715,14.665,.757,.264,.847,false)
  hedgeLeaves(pass,site,0,1.413,14.72,1.115,.302,1.788,true)
  if(pass.detail)for(const s of [-1,1]){
    box(0,.253,2.13*s,14.88,.081,.163,grey)
    for(let i=-6;i<=6;i++)box(i*1.097,.152,2.182*s,.012,.181,.029,shade,'metal')
  }
}
