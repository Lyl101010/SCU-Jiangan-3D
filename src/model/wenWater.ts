import type {Model} from './api'
import type {Point} from '../core/types'
import {span,panes,move,type Plane} from './collegeWall'
import {collegeRoof,lowerEave} from './lawRoofs'
import {sixBays,ventedTower} from './canalWall'
import {tall,short} from '../../data/wenxiang.json'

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
  sixBays(f,tall,{rows:4,ledge:ledge.height,seed:14})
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
  const levels=[5.013,9.07,13.07,17.09,20.54]
  const n=lights?7:6,w=(b-a)/n
  for(let j=0;j<4;j++){
    const y=levels[j],hi=levels[j+1]
    const lit=lights?j===2:j===0
    box(a,b,y-.038,hi+.017,v-.239,v,lit?0x5a6d79:j===3?0x374c59:0x415867,lit?'lit':'glass')
    box(a,b,y-.066,y+.124,v-.072,v+.143,rail,'metal')
    box(a,b,hi-.86,hi-.015,v-.062,v+.021,j===3?glass:0x303e47,'darkGlass')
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

function glazedReturn(f:ReturnType<typeof span>){
  const {box,detail,w}=f
  const {left:a,right:b,height:cap,lip}=short.glass
  const trim=0x938d84,edge=0x78726b
  const back=-5.14,skin=lip-.757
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
  box(w-.524,w+.331,0,5.03,back,1.19,edge,'brick')
  box(a-.183,b,4.728,5.148,back,lip-.072,trim,'brick')
  box(a,b,17.01,17.222,back,lip-.263,rail,'metal')
  box(a,b,cap-1.131,cap,back,lip,trim,'brick')
  box(a-.025,b+.051,cap-.109,cap+.036,back-.083,lip+.039,coping,'metal')
  box(a,a+1.36,5.02,cap-.72,1.,lip,trim,'brick')
  box(b-1.18,b,5.02,17.097,1.,lip,trim,'brick')
  box(a,b-1.16,5.085,cap-.81,-.07,skin-.16,graphite,'brick')
  box(w-.26,b-1.163,5.03,cap-.82,back,1.24,graphite,'brick')
  ribbon(f,a+1.35,b-1.157,skin,true)
  box(a+3.165,a+3.32,5.059,17.02,skin-.094,lip-.075,zinc,'metal')
  const side=move(f,b-1.08,skin,Math.PI/2)
  ribbon(side,.014,skin-back,.004,false)
  side.box(skin-back-.21,skin-back+.071,5.033,cap-.711,-.514,.42,trim,'brick')
  side.box(-.16,1.58,5.089,17.04,-.32,1.081,trim,'brick')
  if(detail){
    box(a+.09,b-.051,cap-1.289,cap-1.121,skin+.047,lip-.06,rail,'metal')
    box(a+.08,b+.023,cap-.132,cap-.065,lip-.089,lip+.069,zinc,'metal')
    for(const y of [5.08,17.14])box(a+.045,b-.03,y-.073,y+.061,skin,lip+.019,zinc,'metal')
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
    const y=.984+j*4.03
    box(x-.284,x+.284,y,y+2.45,.153,.253,glass,'darkGlass')
    if(detail){
      box(x-.318,x+.318,y-.06,y+.09,.167,.41,stone,'plaster')
      box(x-.279,x+.279,y+1.77,y+1.851,.218,.342,dark,'metal')
    }
  }
  box(lip,w,cap-.52,cap+.032,-.022,.295,coping,'metal')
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
  sixBays(upper,short,{rows:4,seed:26,door:short.entry.bay,baseFace:street})
  outerDoor(street)
  glazedReturn(f)
  shortEnd(m,detail,r)
  collegeRoof(f,short,short)
}
