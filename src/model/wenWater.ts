import type {Model} from './api'
import type {Point} from '../core/types'
import {span,panes,move,type Plane} from './collegeWall'
import {collegeRoof,lowerEave} from './lawRoofs'
import {pairedBays,ventedTower} from './canalWall'
import {tall,short,side as third} from '../../data/wenxiang.json'

const graphite=0x555459,zinc=0xa3a8a5,pale=0xe2ded3,coping=0x78787c
const stone=0xc8c5b7,mortar=0x9a9286,rail=0x4a535a,dark=0x303943
const sky=0x496375,glass=0x344957
const {tower,ledge}=tall

/** The high end frame faces the canal. Its solid return faces the
 * neighbouring courtyard, where the two letters above the trees appear. */
export function wenHigh(m:Model,detail:boolean,r:Point[]){
  const f=span(m,detail,r[1],r[2]),side=span(m,detail,r[0],r[1])
  const {box,w}=f,h=tall.height
  const top=tower.height
  ventedTower(f,tower.width,h,tower)
  const end=side.w
  side.box(end-tower.depth,end+.17,.02,top,-.074,.437,graphite,'brick')
  side.box(end-tower.depth,end+.04,top-.071,top+.073,-.052,.572,coping,'metal')
  side.box(end-tower.depth,end+.06,0,.837,.011,.503,stone,'ashlar')
  side.box(end-tower.depth-.77,end-tower.depth,.14,h,.041,.107,dark,'darkGlass')
  if(detail){
    // The courtyard rendering supplies the short name. No font or
    // emblem is sampled from the school photograph.
    const x=end-3.27
    side.box(x-1.11,x+1.11,28.18,29.23,.435,.47,0x8c453e,'brick')
    for(let i=0;i<4;i++)side.box(x-.88+.53*i,x-.74+.53*i,28.36,29.09,.457,.504,zinc,'metal')
    m.sign('文\n学\n院',side.p(x,24.65,.506),1.58,5.93,side.yaw,pale)
  }

  // Glazing in the narrow joint to the right of the tall frame.
  panes(f,4.86,6.98,.41,h-.38,.092,2,12,glass,dark)
  box(4.86,7.09,0,.98,-.042,.418,stone,'ashlar')
  pairedBays(f,tall,{rows:4,ledge:ledge.height,seed:14})
  // The opposite end has high slit windows and a masonry wall.
  const lip=tall.last+.46
  box(lip,w,0,h,-.132,.307,mortar,'brick')
  box(lip,w,.036,4.94,.121,.512,pale,'ashlar')
  box(lip,w,4.94,5.267,.13,.664,stone,'plaster')
  box(lip,w,h-.46,h+.029,-.064,.524,coping,'metal')
  for(let j=0;j<5;j++){
    const y=5.68+3.994*j
    for(const x of [lip+1.28,lip+2.19]){
      box(x-.226,x+.226,y,y+2.28,.244,.356,j===1?sky:glass,j===1?'lit':'darkGlass')
      if(detail){
        box(x-.26,x+.26,y-.061,y+.04,.284,.539,stone,'metal')
        box(x-.23,x+.23,y+1.64,y+1.718,.292,.39,dark,'metal')
      }
    }
  }
  if(detail)for(const x of [lip+4.22,w-.833]){
    f.post(x,.477,.06,h-.14,.081,zinc)
    for(let i=0;i<=7;i++)box(x-.144,x+.144,.69+i*3.79,.774+i*3.79,.246,.59,rail,'metal')
  }
  collegeRoof(f,tall,tall)
  lowerEave(f,ledge)
}

// Street-level glass entry set inside the last bay of pale masonry.
// The path in prepare.py uses the same centre and preserves the court entry.
export function wenDoor(){
  return short.first+(short.last-short.first)*(short.entry.bay+.5)/6
}
function outerDoor(f:Plane){
  const {box,detail}=f,x=wenDoor()
  const a=x-short.entry.width*.5,b=x+short.entry.width*.5
  const frame=0x777d7e,trim=0xb4b7b4
  box(a-.129,b+.129,.007,.099,-.11,.71,stone,'ashlar')
  box(a,b,.097,4.22,.128,.198,0x334650,'darkGlass')
  for(const s of [-1,1]){
    const u=x+s*1.295
    const d=x+s*.444
    box(u-.367,u+.367,.22,2.723,.16,.234,0x425e6b,'glass')
    box(d-.42,d+.42,.185,2.753,.178,.256,s<0?0x516a77:0x475f6c,'glass')
  }
  for(const u of [a,x-.892,x,x+.892,b]){
    const w=u===x?.038:.052
    box(u-w,u+w,.092,2.873,.167,.311,frame,'metal')
  }
  box(a,b,.094,.228,.22,.334,trim,'metal')
  box(a-.062,b+.062,2.74,2.882,.168,.329,trim,'metal')
  box(a-.073,b+.073,2.87,3.39,.149,.276,0x45555c,'metal')
  box(a-.085,b+.085,3.358,3.414,.241,.382,rail,'metal')
  for(const u of [a-.221,b+.221])box(u-.173,u+.173,.04,4.25,.032,.594,stone,'ashlar')
  if(!detail)return
  for(const u of [a,x-.883,x+.883,b])box(u-.034,u+.034,3.389,4.23,.191,.293,rail,'metal')
  for(const s of [-1,1]){
    const u=x+.119*s
    box(u-.019,u+.019,1.026,1.678,.348,.394,trim,'metal')
    for(const h of [1.091,1.612])box(u-.019,u+.019,h-.022,h+.022,.239,.361,frame,'metal')
  }
  box(x-.47,x+.47,3.016,3.243,.265,.297,0x3e464a,'metal')
  box(x-.29,x+.29,3.114,3.147,.268,.304,trim,'metal')
}

// Upper storey glazing. Between the dark transoms the two projecting
// window lights and the central mullion cast their own shadows.
function ribbon(f:Plane,a:number,b:number,v:number,lights:boolean){
  const {box,detail}=f
  const levels=[5.013,9.07,13.07,short.glass.sill]
  const n=lights?7:8,w=(b-a)/n
  for(let j=0;j<levels.length-1;j++){
    const y=levels[j],hi=levels[j+1]
    const lit=lights?j===2:j===0
    box(a,b,y-.038,hi+.017,v-.239,v,lit?0x5a6d79:0x415867,lit?'lit':'glass')
    box(a,b,y-.066,y+.124,v-.072,v+.143,rail,'metal')
    box(a,b,hi-.86,hi-.015,v-.062,v+.021,0x303e47,'darkGlass')
    if(!detail)continue
    box(a,b,hi-.913,hi-.844,v-.04,v+.08,dark,'metal')
    box(a,b,y+.09,y+.16,v+.112,v+.17,zinc,'metal')
    for(let i=0;i<=n;i++){
      const x=a+i*w
      box(x-.032,x+.032,y+.039,hi-.033,v-.039,v+.092,rail,'metal')
      if(i===n||j!==2||!lights)continue
      if(i===0||i===1||i>=5)for(let l=0;l<4;l++){
        const m=x+.13+l*w/4
        box(m-.036,m+.036,y+.16,hi-.96,v-.005,v+.016,0x81929a,'glass')
      }
      if(i<2||i>4)continue
      for(const h of [y+.34,y+1.327]){
        box(x+.035,x+w-.035,h,h+.061,v+.057,v+.163,dark,'metal')
      }
      for(const s of [x+.054,x+w-.054])box(s-.031,s+.031,y+.34,y+1.33,v+.021,v+.149,dark,'metal')
    }
  }
}

/** The top light wraps the stone pier. Two separate horizontal sections
 * are visible on the return, with the darkest band just below the slab. */
function topLight(f:Plane,a:number,b:number,n:number,side:boolean){
  const {box,detail}=f
  const {sill:y,rail:bar,beam:top}=short.glass
  const w=(b-a)/n
  box(a,b,y-.08,top+.035,-.244,0,0x3e5465,'glass')
  box(a,b,top-.552,top+.024,-.06,.016,0x283743,'darkGlass')
  if(side){
    box(a,b,bar+.04,top-.548,-.057,.021,0x394e66,'glass')
    box(a,b,y-.045,bar+.058,-.137,.286,0x445f76,'glass')
  }
  const lip=side?.381:.152
  box(a,b,y-.104,y+.071,-.05,lip,0x898980,'metal')
  box(a,b,bar-.075,bar+.049,-.03,lip,zinc,'metal')
  if(!detail)return
  for(let i=0;i<=n;i++){
    const x=a+w*i
    box(x-.025,x+.025,y+.061,bar-.069,.002,lip-.024,zinc,'metal')
    box(x-.033,x+.033,bar-.054,top+.014,-.05,.089,rail,'metal')
    if(i===n)continue
    if(!side){
      box(x+.023,x+w-.023,bar+.702,bar+.746,-.038,.048,rail,'metal')
    }else{
      box(x+w*.47,x+w*.53,top-.634,top+.046,.012,.135,0x353835,'metal')
    }
  }
  box(a,b,top-.615,top-.542,-.02,.134,0x3a3d44,'metal')
}

function glazedReturn(f:ReturnType<typeof span>){
  const {box,detail,w}=f
  const {left:a,right:b,height:cap,lip,depth,sill,rail:bar,beam,clad}=short.glass
  const trim=0x938d84,edge=0x78726b
  const back=lip-depth,skin=lip-.757
  // Warm-coloured facing at the foot, visible between the door and the trees.
  box(a-.18,w+.258,0,5.073,-.036,short.base+.176,glass,'darkGlass')
  box(a-.16,a+1.24,0,5.03,.01,short.base+.584,mortar,'brick')
  box(a+2.975,w+.29,.051,5.061,.076,short.base+.338,0x955941,'wood')
  box(a+3.004,w+.31,.015,.42,.165,short.base+.462,graphite,'ashlar')
  box(a+1.93,a+2.05,.046,4.91,.66,short.base+.442,zinc,'metal')
  if(detail)for(let i=1;i<=6;i++){
    const y=.46+i*.671
    box(a+2.99,w+.29,y,y+.028,short.base+.329,short.base+.371,0x603d35,'metal')
  }
  // The outer stone pier narrows towards the base. Leave the top glass
  // band exposed on the right underneath the overhanging flat coping.
  box(w-.524,w+.331,0,5.03,-5.04,1.19,edge,'brick')
  box(a-.183,b,4.728,5.148,back,lip-.072,trim,'brick')
  box(a,b-.73,sill-.18,sill-.058,back,skin-.13,rail,'metal')
  box(a,b,beam,cap,back,lip,trim,'brick')
  box(a-.025,b+.051,cap-.109,cap+.036,back-.083,lip+.039,coping,'metal')
  box(a,a+1.36,5.02,cap-.72,1.,lip,trim,'brick')
  const end=b-.691
  const panelBack=back+1.06
  box(b-1.18,b,5.02,sill-.053,-clad,lip,trim,'brick')
  box(a,b-1.16,5.085,cap-.81,-.07,skin-.16,graphite,'brick')
  box(w-.26,b-1.163,5.03,cap-.82,back,1.24,graphite,'brick')
  ribbon(f,a+1.35,b-1.157,skin,true)
  box(a+3.165,a+3.32,5.059,sill-.112,skin-.094,lip-.075,zinc,'metal')
  // Continue the lower curtain wall behind a wide area of blank masonry.
  // The lintel remains continuous, the pillar stops at the window sill.
  const below=move(f,b-1.08,-clad,Math.PI/2)
  ribbon(below,0,-clad-panelBack,.004,false)
  box(b-1.26,b,5.03,sill-.047,back,panelBack+.023,trim,'brick')
  box(end-.47,b,sill-.098,beam+.067,back,panelBack+.12,trim,'brick')
  box(b-1.24,b-.131,sill-.096,sill+.042,panelBack,-clad,edge,'metal')
  topLight(move(f,0,skin),a+1.35,end,7,false)
  const side=move(f,end,skin,Math.PI/2)
  topLight(side,.012,skin-panelBack,17,true)
  // A slim strip of metal covers the actual corner of the two panes.
  box(end-.047,end+.405,sill-.028,bar+.067,skin-.018,skin+.095,rail,'metal')
  box(end-.053,end+.091,bar,beam+.067,skin-.143,skin+.105,rail,'metal')
  if(detail){
    box(a+.09,b-.051,beam-.095,beam+.022,skin+.047,lip-.06,rail,'metal')
    box(a+.08,b+.023,cap-.132,cap-.065,lip-.089,lip+.069,zinc,'metal')
    side.box(-.691,skin-back+.062,cap-.132,cap-.065,.63,.758,zinc,'metal')
    for(const y of [5.08,sill-.042])box(a+.045,b-.03,y-.073,y+.061,skin,lip+.019,zinc,'metal')
  }
}


// Masonry end set back from the lower curtain wall. The undocumented
// rear is simpler, with slit windows along the stair and a glass strip.
function shortEnd(m:Model,detail:boolean,r:Point[]){
  const f=span(m,detail,r[2],r[3]),{box,w}=f
  const cap=short.glass.height
  const lip=5.02
  box(0,w,0,.73,-.056,.284,stone,'ashlar')
  panes(f,.07,lip,.595,4.769,.374,4,1,glass,dark)
  box(lip,w,.623,cap-.11,-.073,.198,0x776f69,'brick')
  for(const x of [lip+2.57,lip+3.65,lip+4.73,w-1.44])for(let j=0;j<5;j++){
    if(j&&x<short.glass.depth-short.glass.lip)continue
    const y=.984+j*4.03
    box(x-.284,x+.284,y,y+2.45,.153,.253,glass,'darkGlass')
    if(detail){
      box(x-.318,x+.318,y-.06,y+.09,.167,.41,stone,'plaster')
      box(x-.279,x+.279,y+1.77,y+1.851,.218,.342,dark,'metal')
    }
  }
  box(short.glass.depth-short.glass.lip,w,cap-.52,cap+.032,-.022,.295,coping,'metal')
  if(detail){
    for(const x of [lip+.664,w-3.216])f.post(x,.283,.082,cap-.143,.067,zinc)
    box(lip+1.13,w-4.39,cap-1.02,cap-.87,.117,.239,stone,'plaster')
  }
}

export function wenLow(m:Model,detail:boolean,r:Point[]){
  const f=span(m,detail,r[1],r[2]),{box}=f
  const {height:h,base,front,glass:g}=short
  const street=move(f,0,base),upper=move(f,0,front)
  box(.045,g.left,0,4.94,-.081,base,graphite,'brick')
  box(.044,g.left,4.919,h-.095,-.081,front,graphite,'brick')
  box(.15,g.left,4.857,5.153,base+.6,front+.401,pale,'plaster')
  box(.177,g.left,5.124,5.298,front+.21,front+.706,stone,'plaster')
  box(.093,.417,.014,4.922,.01,.982,stone,'ashlar')
  box(.021,.388,4.943,h-.123,-.12,front+.422,mortar,'brick')
  pairedBays(upper,short,{rows:4,seed:26,door:short.entry.bay,baseFace:street})
  outerDoor(street)
  glazedReturn(f)
  shortEnd(m,detail,r)
  collegeRoof(f,short,short)
}

/** The five paired bays of the perpendicular wing face the ring road.
 * Keep the tall face under the near gable mostly solid, as seen above
 * the trees. Low windows below it are inferred from the other wings. */
export function wenSide(m:Model,detail:boolean,r:Point[]){
  const outer=span(m,detail,r[2],r[3])
  const end=span(m,detail,r[1],r[2])
  const {box,w}=end,h=third.height
  pairedBays(outer,third,{rows:3,count:5,seed:31})
  // Wrap the first stone course and the last vertical pier.
  for(const [l,v] of [[-.055,.51],[outer.w-.52,outer.w+.05]]){
    outer.box(l,v,.033,5.23,-.116,.631,pale,'ashlar')
    outer.box(l,v,5.22,h-.03,-.107,.512,mortar,'brick')
  }
  box(.08,w+.31,.02,4.78,-.046,.287,pale,'ashlar')
  box(.06,w+.41,4.73,5.176,-.024,.43,stone,'plaster')
  box(.07,w+.45,5.13,h,-.096,.192,mortar,'brick')
  box(.13,w+.38,h-.76,h-.44,.024,.26,graphite,'brick')
  for(const x of [3.68,5.13]){
    for(const y of [1.1,5.8,10.21,14.62]){
      const top=y+(y<2?2.46:2.8)
      const v=y<2?.327:.226
      box(x-.37,x+.37,y,top,.16,v,glass,'darkGlass')
      if(!detail)continue
      box(x-.41,x+.41,y-.076,y+.063,v-.11,v+.139,stone,'stone')
      box(x-.379,x+.379,top-.731,top-.667,v-.06,v+.06,rail,'metal')
      box(x-.06,x+.06,y,top,v-.076,v+.041,rail,'metal')
    }
  }
  if(detail){
    end.post(1.22,.304,.036,h-.3,.076,zinc)
    for(let i=0;i<6;i++)box(1.08,1.36,1.06+4*i,1.137+4*i,.148,.414,rail,'metal')
  }
  collegeRoof(outer,third,third)
}
