import {fixtures} from '../../data/east-court.json'
import {courtWall} from './eastCourtPlan'
import type {Point} from '../core/types'

// The export table snaps metres to centimetres. Match by position so an
// edit to another district cannot silently reassign an East fixture.
const id=([x,z]:Point)=>Math.round(100*x)*1e6+Math.round(100*z)
const row=(pts:number[][])=>pts.map(([u,v])=>id(courtWall.q(u,v)))
const bench=new Set([...row(fixtures.seats),id(fixtures.returnSeat as Point)])
const poles=new Set(row(fixtures.lamps))
export const isEastSeat=([x,z]:[number,number,number])=>bench.has(id([x,z]))
export const isEastPole=([x,z]:[number,number,number])=>poles.has(id([x,z]))
export const [eastReach,eastHead]=fixtures.bulb
export const eastSeatHeight=fixtures.seatTop
