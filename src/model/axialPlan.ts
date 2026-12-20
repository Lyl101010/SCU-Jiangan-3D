import type { Point } from '../core/types'
import { frame } from './api'

// The two axial landmarks are built in metres, directly in the campus frame.
export const gateYaw = Math.PI / 2 + Math.atan(0.7675)
export const eastGateCenter: Point = frame([513.88, -309.9], gateYaw).q(0, 9)
export const gateFrame = frame(eastGateCenter, gateYaw)
export const bridgeYaw = Math.atan(0.25)
export const bridgeFrame = frame([-121.7, 184.3], bridgeYaw)
