import type {Model} from './api'
import type {Point} from '../core/types'
import {span,panes} from './collegeWall'
import {collegeRoof,lowerEave} from './lawRoofs'
import {sixBays,ventedTower} from './canalWall'
import {tall} from '../../data/wenxiang.json'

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
