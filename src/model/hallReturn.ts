import {classroomEnd,hallBay,hallFrame,returnWall} from './auditoriumPlan'
import type {Point} from '../core/types'
import type {Site} from './teaching'

const {inner,outer,head,side,face,rail,join,tower}=returnWall
const gold=0xf1cc6a, trim=0xb7aa88, shade=0x735635
const at=(s:number,d:number):Point=>hallFrame.local(hallBay.q(s,d))

/** The upper strip spans the shadowed curtain. The four tall windows
 * face the B court, around the corner from the lake (SCU 35321, 35708).
 * Preserve the old doorway plane behind the white stair enclosure. */
export function hallReturn(s:Site,detail:boolean){
  const {box,prism}=s
  const y0=.018
  box(classroomEnd,outer,rail,head,-2.63,face,gold,'facingPanel')
  box(inner,outer,y0,rail,-2.63,face,gold,'facingPanel')
  // Keep a backing inside the jambs. No glass drawn on the gold wall.
  const x=outer-.41, l=-5.34, r=-4.4
  box(inner,x,y0,head,side,-2.63,shade,'facingPanel')
  box(x,outer,y0,head,side,l,gold,'facingPanel')
  box(x,outer,y0,head,r,-2.63,gold,'facingPanel')
  let bottom=y0
  for(let i=0;i<4;i++){
    const lo=3.16+3.85*i, hi=lo+1.68
    box(x,outer,bottom,lo,l,r,gold,'facingPanel')
    box(x,x+.112,lo,hi,l,r,i===1?0x796349:0x403f36,i===1?'lit':'darkGlass')
    if(detail){
      box(x+.086,x+.147,lo,hi,l+.39,l+.454,trim,'metal')
      box(x+.102,x+.165,hi-.36,hi-.3,l,r,trim,'metal')
      box(x+.06,outer+.073,lo-.062,lo+.015,l-.034,r+.034,0xe9c06d,'metal')
      box(x+.127,outer+.014,hi-.043,hi,l,r,0x81683a,'metal')
    }
    bottom=hi
  }
  box(x,outer,bottom,head,l,r,gold,'facingPanel')
  // Chamfer back to the measured glass jamb before the first railing.
  const towerFace:Point[]=[[168.08,side],[outer,side],at(join,.126),
    at(hallBay.windowStart,.126),at(hallBay.windowStart,-4.84),[168.08,-14.65]]
  prism(towerFace,.021,tower-.22,0xe3e0d6,'facingPanel')
  prism(towerFace,tower-.22,tower,0xd5d3c7,'roof')
  box(168.06,171.03,tower-.62,tower,side-.16,side+.52,0xddd7c8)
  box(168.92,169.91,19.36,21.12,side-.08,side+.026,0x535554,'darkGlass')
  if(!detail)return
  box(169.34,169.41,19.36,21.12,side,side+.088,trim,'metal')
  box(168.91,169.92,20.68,20.75,side,side+.109,trim,'metal')
  box(168.85,169.96,19.29,19.38,side-.03,side+.22,0xc2bcb2)
  box(classroomEnd,inner,rail-.081,rail,-1.45,face-.036,0x594f36,'metal')
  box(classroomEnd,outer,head,head+.075,-.034,face+.026,0xf7dd96,'metal')
  box(outer-.314,outer+.026,head,head+.075,side,-.034,0xf7dd96,'metal')
  box(inner,outer,.02,.209,face,face+.033,0xe7b85b,'metal')
  box(outer,outer+.033,.02,.209,side,face,0xe7b85b,'metal')
}
