import type { Point, Polygon } from '../core/types'
import { frame } from './api'

// The two axial landmarks are built in metres, directly in the campus frame.
export const gateYaw = Math.PI / 2 + Math.atan(0.7675)
export const eastGateCenter: Point = frame([513.88, -309.9], gateYaw).q(0, 9)
export const gateFrame = frame(eastGateCenter, gateYaw)
export const bridgeYaw = Math.atan(0.25)
export const bridgeFrame = frame([-121.7, 184.3], bridgeYaw)
export const bridgeLinks = [-376, -288.35, -201.9, -148.65, -118.45, -78.05, -39.2]
export const lakeGate=[-290.8,-287] as const
export const crossingHalfSpan=3,bridgeSill=.18
export const bridgeSlab={start:-379,inner:3.2,outer:13.8,thickness:.4} as const

// Short runs along the library bank. Post counts from SCU 1700 & 35705,
// rod elevations inferred from the three shadows on the southern landing.
export const shoreRuns=[[-34.95,-13.78,5],[13.78,28.17,4]] as const
export const shoreRails={u:-.14,bars:[.37,.662,1.022],width:.062,depth:.053} as const

// Same stone bases in the 2D plan, the 3D gate and walking collisions.
export const piers = [[-10.4, -9.02], [-4.86, -2.08], [2.08, 4.86], [9.02, 10.4]]
export const plinthLip = 0.18
export const plinthDepth = 2.35
export const bookU = 18.64, bookV = -1.24, bookWidth = 10.48, bookDepth = 2.22
export const gatePiers: Polygon[] = piers.map(([l, r]) => [[
  gateFrame.q(l - plinthLip, -plinthDepth), gateFrame.q(r + plinthLip, -plinthDepth),
  gateFrame.q(r + plinthLip, plinthDepth), gateFrame.q(l - plinthLip, plinthDepth),
]])
