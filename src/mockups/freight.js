// Estimated proportions from the General Manual G16–17 and Vehicle Manual
// V13–15. Coordinates in mm, +x from the front bumper, +y from the road.
// Both the GLB builder and the flat drawings consume these profiles.
export const FREIGHT = Object.freeze({
  semi: { length: 15180, cab: true, box: 2980, axles: [780, 3530, 4680, 12930, 14080], page: 'G16' },
  tractor: { length: 5350, cab: true, box: null, axles: [780, 3530, 4680], page: 'G16' },
  trailer: { length: 12200, cab: false, box: 0, axles: [9950, 11100], page: 'G16' },
  'box-truck': { length: 8560, cab: true, box: 2260, axles: [780, 6030], page: 'G17' }
})

export const freightSpec = (id) => {
  const f = FREIGHT[id]
  if (!f) return null
  return {
    ...f,
    rigid: id === 'box-truck',
    height: id === 'tractor' ? 3160 : id === 'box-truck' ? 3940 : id === 'semi' ? 4450 : 4110,
    floor: id === 'box-truck' ? 1160 : 1280,
    breadth: f.cab ? 2840 : 2500,
    radius: 515
  }
}

// M, L and Q commands are also the extrusion paths for the cab and glazing.
export const cabProfile = [
  [65, 530],
  [65, 1980],
  [163, 2690],
  [184, 2880, 412, 2880],
  [1680, 2880],
  [1830, 2880, 1830, 2720],
  [1830, 575],
  [1375, 575],
  [1300, 1120, 780, 1120],
  [260, 1120, 184, 530],
  [65, 530]
]
export const doorProfile = [
  [286, 1260],
  [286, 2000],
  [357, 2450],
  [375, 2560, 490, 2560],
  [1180, 2560],
  [1250, 2560, 1250, 2470],
  [1250, 1260],
  [1250, 1200, 1180, 1200],
  [350, 1200],
  [286, 1200, 286, 1260]
]
export const sideGlass = [
  [333, 1990],
  [402, 2440],
  [414, 2510, 490, 2510],
  [1140, 2510],
  [1200, 2510, 1200, 2450],
  [1200, 1990],
  [333, 1990]
]
export const fuel = { x: 1980, y: 350, w: 835, h: 570 }
export const freightColours = { cab: '#56595b', cargo: '#fffdf3' }
