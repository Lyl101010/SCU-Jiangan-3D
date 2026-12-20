import type {Vec} from './types'

type Triangle = [Vec, Vec, Vec]
export type Grades = Map<number, Triangle[]>
const cellWidth = 12
const tile = (x: number, z: number) => Math.floor(x / cellWidth) + 4096 * Math.floor(z / cellWidth)
export const slopeArea = (a: Vec, b: Vec, c: Vec) => (b[0] - a[0]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[0] - a[0])
/** Use exactly the diagonal used in Batch.quad. Save each face in a small
 * spatial grid so the walking camera follows the visible, gently graded bank. */
export function addGrade(cells: Grades, [a,b,c,d]: [Vec,Vec,Vec,Vec]) {
  const triangles: Triangle[] = [[a,b,c], [a,c,d]]
  for (const tri of triangles) {
    const xs = tri.map(v => v[0]), zs = tri.map(v => v[2])
    const left = Math.floor(Math.min(...xs) / cellWidth), right = Math.floor(Math.max(...xs) / cellWidth)
    const top = Math.floor(Math.min(...zs) / cellWidth), bottom = Math.floor(Math.max(...zs) / cellWidth)
    for (let i = left; i <= right; i++) for (let j = top; j <= bottom; j++) {
      const key = i + j * 4096
      if (!cells.has(key)) cells.set(key, [])
      cells.get(key)!.push(tri)
    }
  }
}

/** Heights are independent of LOD. Off the added banks, leave Ground in charge. */
export function gradeAt(cells: Grades | undefined, x: number, z: number): number | undefined {
  const list = cells?.get(tile(x,z))
  if (!list) return undefined
  let height: number | undefined
  for (const [a,b,c] of list) {
    const px = x - a[0], pz = z - a[2], determinant = slopeArea(a,b,c)
    if(Math.abs(determinant)<1e-10)continue
    const u = (px * (c[2] - a[2]) - pz * (c[0] - a[0])) / determinant
    if (u < -1e-6 || u > 1.000001) continue
    const v = ((b[0] - a[0]) * pz - (b[2] - a[2]) * px) / determinant
    if (v < -1e-6 || u + v > 1.000001) continue
    height = Math.max(height ?? -Infinity, a[1] + (b[1] - a[1]) * u + (c[1] - a[1]) * v)
  }
  return height
}
