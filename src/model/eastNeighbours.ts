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
