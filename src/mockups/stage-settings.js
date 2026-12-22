// The settings a vehicle can be photographed in: a sky or a wall, the ground it stands on, and
// the light that goes with them. Everything is described here in numbers and colours and drawn
// by stage-scene.js, so there are no pictures to download or license. The plain backgrounds
// (Studio, Dark, Brand…) are `backdrop()` in vehicle-artwork.js.
//
// Colours on the vehicle have to stay the brand's: both sides are lit alike or nearly so, and
// light is tinted only slightly (test/stage-settings.test.js holds every setting to that).

const light = (colour, intensity, position) => ({ colour, intensity, position })

/** The light of every plain background. */
export const PLAIN_LIGHT = Object.freeze({
  sun: light('#fffaf2', 3.4, [-4, 9, 6]),
  fill: light('#fffaf2', 3.4, [-4, 9, -6]),
  hemisphere: { sky: '#ffffff', ground: '#8a929c' }
})

/**
 * - `top`, `bottom`: the gradient that stands in for it: 2D views, Clothing, and while loading.
 * - `sky`: colours by degrees above the horizon. `horizon`: what is drawn along it.
 * - `floor`: the ground beside the vehicle; it fades to `haze` at the horizon.
 * - `surface`: what is on the ground.
 * - `shadow`, `light`: as for a plain background. `lights`: sun, fill and hemisphere.
 */
export const SETTINGS = Object.freeze({
  cyclorama: {
    label: 'Photo studio', top: '#e3e6e9', bottom: '#f4f5f6', shadow: 0.26, light: 1.1,
    sky: [[0, '#e9ebed'], [12, '#e3e6e9'], [35, '#d3d8dd'], [70, '#c3c9d0']], horizon: null,
    floor: '#f6f7f8', haze: '#e9ebed', surface: null,
    lights: { sun: light('#ffffff', 3.4, [-3, 10, 5]), fill: light('#ffffff', 3.4, [-3, 10, -5]), hemisphere: { sky: '#ffffff', ground: '#c9ced3' } }
  },
  showroom: {
    label: 'Showroom', top: '#d5d4d1', bottom: '#b9b7b3', shadow: 0.34, light: 1.05,
    sky: [[0, '#d9d7d3'], [16, '#e2e0dc'], [24, '#c9c7c3'], [45, '#a9a8a6']], horizon: 'windows',
    floor: '#c4c2be', haze: '#c9c6c1', surface: 'tiles',
    lights: { sun: light('#fffaf3', 3.4, [-2, 11, 5]), fill: light('#fffaf3', 3.4, [-2, 11, -5]), hemisphere: { sky: '#ffffff', ground: '#a7a39c' } }
  },
  road: {
    label: 'Road', top: '#8fb5d8', bottom: '#8b8f92', shadow: 0.46, light: 1.1,
    sky: [[0, '#e6edf1'], [6, '#d3e2ee'], [22, '#a6c6e2'], [70, '#6d9ccb']], horizon: 'hills',
    floor: '#7c8a62', haze: '#a3b198', surface: 'road',
    lights: { sun: light('#fff6e8', 3.7, [-5, 8, 6]), fill: light('#f4f7fc', 3.1, [-4, 9, -6]), hemisphere: { sky: '#eef5ff', ground: '#8f9488' } }
  },
  yard: {
    label: 'Depot yard', top: '#c4ccd3', bottom: '#aeadaa', shadow: 0.34, light: 1.1,
    sky: [[0, '#e8ebec'], [10, '#dde2e5'], [30, '#c9d0d6'], [70, '#b2bbc4']], horizon: 'depot',
    floor: '#b1b0ab', haze: '#bbbbb7', surface: 'slabs',
    lights: { sun: light('#fffdf8', 3.3, [-3, 11, 5]), fill: light('#f6f9fd', 3.2, [-3, 11, -5]), hemisphere: { sky: '#ffffff', ground: '#9b9b97' } }
  },
  evening: {
    label: 'Evening', top: '#46536f', bottom: '#555860', shadow: 0.5, light: 0.9,
    sky: [[0, '#f0c3a0'], [4, '#e2b09c'], [13, '#a99aab'], [30, '#66738f'], [70, '#36435f']], horizon: 'dusk',
    floor: '#5c5e65', haze: '#7f757c', surface: 'asphalt',
    lights: { sun: light('#fff0e2', 3.3, [-7, 5, 6]), fill: light('#eff2fa', 2.9, [-4, 8, -6]), hemisphere: { sky: '#e9eefa', ground: '#8a8078' } }
  }
})

export const SETTING_IDS = Object.freeze(Object.keys(SETTINGS))
export const isSetting = (id) => Object.hasOwn(SETTINGS, id)

/** A setting as a backdrop, with the fields `backdrop()` gives for the plain ones. */
export const settingLook = (id) => {
  const { top, bottom, shadow, light: brightness, lights } = SETTINGS[id]
  return { top, bottom, shadow, ground: null, light: brightness, lights, setting: id }
}

const part = (hex, index) => parseInt(hex.slice(index, index + 2), 16)
/** One colour part of the way to another. */
export const blend = (from, to, amount) => '#' + [1, 3, 5].map((index) => Math.round(part(from, index) + (part(to, index) - part(from, index)) * amount).toString(16).padStart(2, '0')).join('')

/** The stage's radius in metres: the ground ends, and the sky begins, this far away. */
export const STAGE_RADIUS = 320
/** How far the ground has faded into the haze at a distance from the vehicle: 0 to 1. */
export const hazeAt = (distance) => {
  const gone = (metres) => 1 - Math.exp(-Math.max(0, metres - 12) / 80)
  return Math.min(1, gone(distance) / gone(STAGE_RADIUS))
}

/** The same sequence of numbers from 0 to 1 every time, so a setting always looks the same. */
export const sequence = (seed) => () => {
  seed = (seed + 0x6d2b79f5) | 0
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

const ROAD = { left: 5.6, right: -2.5, line: 0.12 }
/**
 * What is painted or laid on the ground, in metres, in the order it is drawn: rectangles
 * `[x0, x1, z0, z1, colour]`. The vehicle stands at 0, 0 facing -x, so a road runs along x with
 * the oncoming lane on the vehicle's left (+z) and the shoulder on its right.
 *
 * `coarse` is for a renderer without smoothing: thin lines stop where they would be narrower
 * than a pixel and break into dots.
 */
export const groundPieces = (surface, floor, coarse = false) => {
  const pieces = []
  if (surface === 'road') {
    const far = STAGE_RADIUS
    pieces.push([-far, far, ROAD.right - 1.6, ROAD.left + 1.6, '#a19d92'])
    pieces.push([-far, far, ROAD.right, ROAD.left, '#6f7276'])
    for (const z of [ROAD.right + 0.35, ROAD.left - 0.35]) pieces.push([-far, far, z - ROAD.line / 2, z + ROAD.line / 2, '#eceae3'])
    for (let x = -148.5; x < 150; x += 9) pieces.push([x, x + 3, 1.75 - ROAD.line / 2, 1.75 + ROAD.line / 2, '#eceae3'])
  }
  if (surface === 'slabs' || surface === 'tiles') {
    const next = sequence(11)
    const [wide, deep, reach, gap, vary] = surface === 'slabs' ? [6, 5, 42, 0.03, 0.05] : [2.4, 2.4, 24, 0.016, 0.03]
    for (let x = -reach + wide / 2; x < reach; x += wide) for (let z = -reach + deep / 2; z < reach; z += deep) {
      const shade = next()
      pieces.push([x, x + wide, z, z + deep, blend(floor, shade < 0.5 ? '#000000' : '#ffffff', Math.abs(shade - 0.5) * 2 * vary)])
    }
    const joint = blend(floor, '#000000', surface === 'slabs' ? 0.3 : 0.16)
    const [across, along] = coarse ? [wide * 1.5, deep * 1.5] : [reach - wide / 2, reach - deep / 2]
    for (let x = -reach + wide / 2; x <= reach; x += wide) if (Math.abs(x) <= across) pieces.push([x - gap / 2, x + gap / 2, -along, along, joint])
    for (let z = -reach + deep / 2; z <= reach; z += deep) if (Math.abs(z) <= along) pieces.push([-across, across, z - gap / 2, z + gap / 2, joint])
  }
  if (surface === 'asphalt') {
    // Parking bays beside the vehicle, clear of the longest one.
    const [reach, half, paint] = coarse ? [18, 0.12, '#85868a'] : [36, 0.05, '#a5a4a3']
    for (let x = -reach; x <= reach; x += 6) pieces.push([x - half, x + half, -13, -7, paint])
    pieces.push([-reach, reach, -13 - half, -13 + half, paint])
  }
  return pieces
}
