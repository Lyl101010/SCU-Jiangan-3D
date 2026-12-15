import type { Campus, Point, Polygon } from '../core/types'
import { frame, type Model } from './api'

/**
 * Paired street names and virtual walking directions. The road IDs refer to
 * layout.json. The offsets are design choices, see docs/WAYFINDING.md.
 * A pair reads [towards the first vertex, towards the second vertex].
 */
type Site = {
  at: Point
  way: string
  segment: [number, number]
  labels?: [string, string]
  // At the East Garden bend the food hall opens off the side of the street.
  // Use the unobstructed crossing and forecourt instead of extending the bend.
  opening?: [Point, Point]
}

const sites: Site[] = [
  { at: [506.93, -351.34], way: 'w484339152', segment: [4, 3] },
  { at: [-41.36, 171.52], way: 'w484339155', segment: [0, 1] },
  { at: [-454.63, 440.4], way: 'w487495695', segment: [14, 16] },

  { at: [231.54, -165.25], way: 'w484339152', segment: [5, 4], labels: ['江安图书馆', '东门'] },
  { at: [535.15, -59.12], way: 'w484339160', segment: [10, 8], labels: ['未来游泳馆', '一号运动场'] },
  { at: [194.22, -446.57], way: 'w573626553', segment: [5, 4], labels: ['东园6舍', '东园三食堂'],
    opening: [[155, -462.55], [202.54, -441.21]] },
  { at: [91.28, 328.71], way: 'w604463300', segment: [1, 3], labels: ['易明楼', '明远楼'] },
  { at: [-102.07, 168.98], way: 'w604437740', segment: [1, 4], labels: ['启明楼', '江安图书馆'] },
  { at: [-550.15, 285.63], way: 'w484351225', segment: [1, 0], labels: ['西园一餐厅', '长桥'] },
  { at: [-746.27, 433.69], way: 'w484351220', segment: [4, 5], labels: ['西园二餐厅', '青春广场'] },
  { at: [-609.99, 149.06], way: 'w487495695', segment: [4, 6], labels: ['白石桥', '长桥'] },
]

type Pole = { at: Point; yaw: number; names: [string, string]; compass?: [string, string] }
const cells = new WeakMap<Campus, Map<string, Pole[]>>()
const bearings = ['北', '东北', '东', '东南', '南', '西南', '西', '西北']

function grid(data: Campus) {
  const ready = cells.get(data)
  if (ready) return ready
  const groups = new Map<string, Pole[]>()
  for (const { at, way, segment: [i, j], opening, labels } of sites) {
    const route = data.ways.find(w => w.id === way)
    if (!route?.path[i] || !route.path[j] || (!labels && !route.name)) continue
    const [a, b] = opening ?? [route.path[i], route.path[j]]
    const dx = b[0] - a[0], dz = b[1] - a[1]
    if (Math.hypot(dx, dz) < 1) continue
    const pole: Pole = {
      at, yaw: Math.atan2(-dz, dx),
      names: labels ?? [route.name, route.name],
    }
    if (!labels) {
      const bearing = (Math.round(Math.atan2(dx, -dz) * 4 / Math.PI) + 8) % 8
      pole.compass = [bearings[(bearing + 4) % 8], bearings[bearing]]
    }
    const key = Math.floor(at[0] / 320) + '_' + Math.floor(at[1] / 320)
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key)!.push(pole)
  }
  cells.set(data, groups)
  return groups
}

const burgundy = 0x912b38, red = 0xa8343f, silver = 0xb3b5b2
const edge = 0x292f34, graphite = 0x42474d, ivory = 0xfff9e8
const font = '"Noto Sans CJK SC", "Microsoft YaHei", "PingFang SC", sans-serif'
const radius = .176

/** The collision footprint is the cast metal foot. Both arms clear head height. */
export function wayfindingBarriers(data: Campus): Polygon[] {
  const all: Polygon[] = []
  for (const poles of grid(data).values()) for (const { at: [x, z] } of poles) {
    const corners: Point[] = []
    for (let i = 0; i < 8; ++i) {
      const t = i * Math.PI / 4
      corners.push([x + radius * Math.cos(t), z - radius * Math.sin(t)])
    }
    all.push([corners])
  }
  return all
}

function build(m: Model, { at, yaw, names, compass }: Pole) {
  const { p } = frame(at, yaw)
  const col = (base: number, top: number, r: number, color: number, taper = r) =>
    m.cylinder(p(0, (base + top) / 2, 0), r, top - base, color, 'metal', taper, 8)
  // Sink through the highest paving strip, including the tiled shopping street.
  col(-.012, .156, radius, edge)
  col(.156, .221, .139, burgundy, .093)
  col(.221, 1.256, .086, red, .079)
  col(1.256, 2.225, .073, silver)
  col(2.225, 2.735, .103, burgundy)
  col(2.735, 2.767, .112, red, .086)
  col(2.767, 2.808, .079, burgundy, .035)

  const step = .167, y = 2.48
  const box = (u: number, h: number, width: number, height: number, depth: number, color: number) =>
    m.box(p(u, h, 0), [width, height, depth], color, yaw, 'metal')

  for (let i = 0; i < 2; i++) {
    const side = i * 2 - 1
    const mark = compass?.[i].length ?? 1
    const markWidth = step * mark + .032
    const end = (names[i].length + mark + 1) * step + .06
    const center = (end + .067) / 2, width = end - .067
    // A small vertical stagger keeps the projecting tabs distinct at the clamp.
    const h = y - side * .027
    box(side * center, h, width, .365, .068, edge)
    box(side * center, h, width - .022, .34, .076, graphite)
    box(side * (end - .06 - mark * step / 2), h, markWidth, .34, .081, burgundy)
    box(side * center, h - .154, width - .024, .012, .084, silver)
  }

  // One canvas per face for both arms. Full-width spaces reserve the pole.
  // Reorder the two words on the rear face, keeping each on its physical arm.
  const gap = '\u3000\u3000'
  const span = (names[1].length - names[0].length) * step / 2
  for (const side of [1, -1]) {
    const l = side > 0 ? 0 : 1, r = 1 - l
    const row = (compass?.[l] ?? '←') + names[l] + gap + names[r] + (compass?.[r] ?? '→')
    m.sign(row, p(span, y, side * .046), row.length * step, .208,
      yaw + (side < 0 ? Math.PI : 0), ivory, font, 0, .356)
  }
}

/** Add to the existing near-cell furniture batch. No billboarding or far meshes. */
export function wayfinding(m: Model, data: Campus, key: string): void {
  const poles = grid(data).get(key)
  if (poles) for (const pole of poles) build(m, pole)
}
