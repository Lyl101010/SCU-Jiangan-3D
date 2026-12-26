import type { Building } from '../core/types'
import { isNorthOffice } from './northOffice'
import { isNorthwestLab } from './northwestLabs'
import { isNorthwestRow } from './northwestRows'
import { isEastService } from './eastServices'
import { isLowRoof } from './lowRoofs'
import { isResearch } from './research'
import { isWorkshop } from './workshops'
import { isMechanics } from './mechanics'
import { isEnergy } from './energy'
import { isMailSite } from './mail'
import { isWestCourt, westCourtGroup } from './westCourts'
import { isNorthHall } from './northHalls'
import { isRecreation } from './recreation'
import { isEastSite } from './eastSites'
import { isHydraulics } from './hydraulics'
import { isWestHall } from './westHalls'
import { isEastResidence } from './eastResidences'
import { isSouthLiving } from './southLiving'
import { isWenxiang } from './wenxiang'
import { isServiceBlock } from './services'
import { isResidence } from './residence'
import { isSouthBlock } from './south'

/** Shared by model construction, click identification and the project
 * inventory. A building footprint must belong to exactly one family. */
export function family(b:Building){
  if(/^w59958911[4567]$/.test(b.id))return 'market'
  if(b.id==='w681334496')return 'shuiming-arc'
  if(isNorthOffice(b))return 'north-office'
  if(isNorthwestLab(b))return 'northwest-labs'
  if(isNorthwestRow(b))return 'northwest-rows'
  if(isEastService(b))return 'east-services'
  if(isLowRoof(b))return 'low-roofs'
  if(isResearch(b))return 'research'
  if(isWorkshop(b))return 'workshops'
  if(b.id==='e-art-center')return 'arts-center'
  if(isMechanics(b))return 'mechanics'
  if(isEnergy(b))return 'energy'
  if(isMailSite(b))return 'mail'
  if(isWestCourt(b))return 'west-courts'
  if(isNorthHall(b))return 'north-halls'
  if(isRecreation(b))return 'recreation'
  if(isEastSite(b))return 'east-sites'
  if(isHydraulics(b))return 'hydraulics'
  if(isWestHall(b))return 'west-halls'
  if(isEastResidence(b))return 'east-residences'
  if(isSouthLiving(b))return 'south-living'
  if(isWenxiang(b))return 'wenxiang'
  if(isServiceBlock(b))return b.kind==='tennis'?'tennis':'clinic'
  if(isResidence(b))return b.kind==='east'?'homes-east':'homes-west'
  if(isSouthBlock(b))return b.id.startsWith('e-pitt-')?'scupi':'idmr'
  if(b.id==='w604434193')return 'hanya'
  if(['r12537516','w604433535','w604461377'].includes(b.id))return 'colleges'
  if(['w599571305','w599579626','w914373394'].includes(b.id))return 'commons'
  switch(b.kind){
    case 'library':return 'library'
    case 'qiming':return 'qiming'
    case 'wing':return 'wings'
    case 'tower':return 'mingyuan'
    case 'arena':return 'arena'
    case 'aquatic':return 'aquatic'
    case 'qizhi':return 'qizhi'
    case 'shuiming':return 'shuiming'
    default:return 'facade'
  }
}
export type Family=ReturnType<typeof family>

/** A single visible object may contain several named or unnamed wings. */
export function batchId(b:Building){
  const kind=family(b)
  if(kind==='west-courts')return westCourtGroup(b.id)
  if(['homes-east','homes-west','market','scupi','idmr'].includes(kind))return kind
  return ''
}
