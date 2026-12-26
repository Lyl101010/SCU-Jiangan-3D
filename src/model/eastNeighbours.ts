// Street-facing window reflections for No. 6. Only the five visible
// wall segments of the taller neighbours are retained. Test each
// endpoint against public/data/layout.json in tests/eastTowers.ts.
export const sixNeighbours=[
  [0,4,195.63,-546.83,186.29,-540.63],
  [0,5,186.29,-540.63,200.13,-522.71],
  [0,6,200.13,-522.71,175.55,-505.15],
  [0,7,175.55,-505.15,185.94,-494.81],
  [1,3,214.57,-566.90,251.61,-526.68]
] as const

// The outer panes of No. 8 face southwest. Only three segments of No. 7
// are first hits from this side within the same 204 metre cutoff.
export const eightNeighbours=[
  [6,51.11,-505.02,27.9,-490.12],
  [7,27.9,-490.12,20.42,-497.57],
  [0,20.42,-497.57,8.06,-487.89]
] as const
