import { pickupPanels } from './c10.js'
// Views are attached to the individual drawings, including distinct rear
// and side illustrations on a single sheet. The aiming point is expressed
// in metres in the centred studio frame.
const parallel = (view) => ({ projection: 'orthographic', view })
const perspective = (azimuth, elevation, distance, x, y, z, fov, aspect, hitch = 0) => ({
  projection: 'perspective',
  view: 'angle',
  azimuth,
  elevation,
  distance,
  x,
  y,
  z,
  fov,
  aspect,
  ...(hitch ? { hitch } : {})
})
// Fit the original wheel centres, roof corners and bumper endpoints. The
// principal point in the scan is off-centre. Shift the target along the
// image plane and retain a small margin for the toolbar.
const oblique = (azimuth, elevation, distance, dx, dy, H, fov, aspect) => {
  const a = (azimuth * Math.PI) / 180,
    e = (elevation * Math.PI) / 180
  return perspective(
    azimuth,
    elevation,
    distance,
    dx * Math.cos(a) - dy * Math.sin(a) * Math.sin(e),
    H / 2 + dy * Math.cos(e),
    -dx * Math.sin(a) - dy * Math.cos(a) * Math.sin(e),
    fov,
    aspect
  )
}
// Keep the cab, level rails and rear step in a single perspective.
const pickup = oblique(46, 8.2, 7.65, 0.39, -0.085, 1.8, 28.5, 1.62)
const sedan = oblique(47.75, 7.74, 6.167, 0.46, -0.22, 1.454, 35.5, 1.62)
const rig = perspective(-169, 1.49, 21.84, -2.756, 2.303, 0, 19.04, 1.58, 43.48)
const side = parallel('side'),
  right = parallel('opposite'),
  rear = parallel('rear'),
  front = parallel('front')
const plate = (id, title, camera) => ({ id, title, camera, page: id.slice(0, 3) })
export const MANUAL_VIEWS = {
  'g16-van': [
    plate('G16-van-side', 'Right side', right),
    plate('G16-van-rear', 'Rear doors', rear),
    plate('V10-van-perspective', 'Rear three-quarter', oblique(40, 9, 7, 0.33, -0.15, 1.99, 34, 1.62)),
    plate('V11-van-side', 'Right side', right),
    plate('V11-van-rear', 'Rear doors', rear)
  ],
  semi: [
    plate('G16-tractor', 'Tractor and trailer', rig),
    plate('V14-tractor-trailer', 'Tractor and trailer', rig),
    plate('V03-policy-tractor', 'Left-facing tractor and trailer', {
      ...rig,
      azimuth: -180 - rig.azimuth,
      z: -rig.z,
      hitch: -rig.hitch
    })
  ],
  'g17-pickup': [
    plate('G17-pickup', 'Rear three-quarter', pickup),
    plate('V08-pickup-perspective', 'Rear three-quarter', pickup),
    plate('V09-pickup-side', 'Left side detail', { ...side, frame: { x: -0.55, y: 0.932, width: 4.68, height: 2.04 } }),
    plate('V09-pickup-rear', 'Tailgate', rear)
  ],
  'g17-sedan': [
    plate('G17-car', 'Rear three-quarter', sedan),
    plate('V06-car-perspective', 'Rear three-quarter', sedan),
    plate('V07-side-car', 'Right side detail', { ...right, frame: { x: -1.18, y: 0.715, width: 3.55, height: 1.55 } }),
    plate('V07-car-rear', 'Rear', rear)
  ],
  'g17-box': [
    plate('G17-truck-side', 'Right side', right),
    plate('G17-truck-rear', 'Rear doors', rear),
    plate('V12-truck-perspective', 'Rear three-quarter', oblique(38, 6, 11, 0.54, -0.02, 3.536, 33, 1.62)),
    plate('V13-truck-side', 'Right side', right),
    plate('V13-truck-rear', 'Rear doors', rear),
    plate('V13-cab-door', 'Cab detail', { ...side, frame: { x: -2.71, y: 1.62, width: 2.94, height: 2.3 } })
  ],
  tractor: [plate('V14-tractor-trailer', 'Cab detail', right)],
  'v15-trailer': [
    plate('V15-trailer-side', 'Left side', side),
    plate('V15-trailer-rear', 'Rear doors', rear),
    plate('V15-trailer-front', 'Front', front)
  ],
  'v15-flatbed': [plate('V15-flatbed-side', 'Left side', side), plate('V15-flatbed-rear', 'Rear', rear)],
  'v16-backhoe': [plate('V16-backhoe', 'Loader and rear boom', oblique(-13, 5.5, 15, 0, -0.03, 4.13, 26, 1.58))],
  'v17-compressor': [plate('V17-compressor', 'Left side', side)],
  'v17-grader': [plate('V17-grader', 'Engine and blade', { ...right, frame: { x: 0.96, y: 1.42, width: 6.38, height: 3.18 } })],
  'v17-crawler': [plate('V17-crawler-side', 'Right side', right), plate('V17-crawler-front', 'Front', front)]
}
export const MANUAL_STUDIES = Object.fromEntries(Object.entries(MANUAL_VIEWS).map(([model, plates]) => [model, plates[0]]))
export const plateFor = (model, id) => MANUAL_VIEWS[model]?.find((v) => v.id === id) ?? MANUAL_STUDIES[model]
export const bookFor = (page) => (page.startsWith('V') ? 'vehicle' : 'general')

// Panel origins measured from the front bumper, then height, usable width
// and height. The side projections are mirrored about the vehicle centre.
export const PERIOD_BODIES = {
  'v16-backhoe': {
    length: 7.81,
    door: [4.629, 1.714, 0.484, 0.358],
    unit: [5.553, 1.928, 0.73, 0.142],
    body: [6.462, 1.957, 0.176, 0.21],
    bodyLabel: 'boom'
  },
  'v17-compressor': {
    length: 3.96,
    door: [2.596, 1.249, 0.738, 0.36],
    doorLabel: 'housing',
    unit: [2.596, 0.916, 0.744, 0.154]
  },
  'v17-grader': { length: 7.825, door: [4.693, 1.877, 0.591, 0.448], doorLabel: 'console', unit: [7.286, 2.151, 0.539, 0.13] },
  'v17-crawler': {
    length: 4.72,
    door: [3.519, 1.576, 0.36, 0.27],
    doorLabel: 'console',
    unit: [1.917, 1.944, 0.596, 0.128],
    front: [1.541, 1.08, 0.67]
  },
  'g16-van': {
    length: 5.18,
    door: [1.49, 0.818, 0.748, 0.49],
    unit: [0.716, 1.062, 0.45, 0.142],
    body: [4.6, 1.544, 0.695, 0.493],
    rear: [1.04, 1.28, 0.31],
    hood: [0.419, 0.937, 0.327]
  },
  'g17-pickup': pickupPanels,
  'g17-sedan': {
    length: 5.48,
    door: [2.018, 0.62, 0.925, 0.393],
    unit: [0.65, 0.924, 0.69, 0.086],
    body: [2.98, 0.63, 0.753, 0.377],
    rear: [0.824, 1.576, 0.123],
    hood: [0.76, 1.44, 0.938]
  },
  'g17-box': {
    length: 7.752,
    door: [0.565, 1.208, 0.426, 0.47],
    unit: [1.903, 1.598, 0.624, 0.142],
    body: [5.07, 2.3, 5.033, 2.17],
    rear: [2.3, 2.31, 2.16]
  },
  'v15-trailer': {
    length: 7.74,
    door: [3.87, 2.7, 7.43, 2.53],
    doorLabel: 'box side',
    front: [2.725, 2.26, 2.5],
    rear: [3.05, 2.22, 1.82]
  },
  'v15-flatbed': { length: 7.74, door: [3.423, 1.086, 3.6, 0.284], rear: [1.175, 1.875, 0.162] }
}

// Earlier mesh releases use these same panel keys and units. Migrate
// only known versions of the same model, retaining custom paint and camera.
export const PREVIOUS_MESHES = Object.freeze({
  "g16-van": [
    "8092225ca9298db3bcdc1d49d6409b9b73b0542f69f3f933184f3cbe670fbe8f",
    "1421ef764ac6ffd54723ec20b7e3deea94777d05e48775d8cdb608b3f16581aa"
  ],
  "g17-pickup": [
    "c3b900b111951c143d8f709ba3ef4b89ffdb13630efc62212e43117fe84a8cbf",
    "8eac9ddc3eb7b05e116f6da168566d1caca20cd38d85df05c9a385caa9a079c2",
    "5458000b6d4f6f280383e22e9970e769bb93ce15111bed8d6d0828a98246c128",
    "be6a82ea4b8b0b5d04e9b7e9a5f70bcff1f459b988aef5470b5bace8962c3a97"
  ],
  "g17-sedan": [
    "d20bffe3c138de05e9982ff4948dab3b81922b64b8165a32fc86ba948f5ed12e"
  ],
  "g17-box": [
    "e960c0cf9fc10642a8b7bf559b1d8812f499701e5e019bcce037b35606c4124a",
    "8cf412bfbd0771bda7d5cde161815b4a139d2a606c693864e83dd98e2c805cde"
  ],
  "v15-trailer": [
    "431dc48aad8ebdd90bd1b0d1a2c3d5db0677d4d5be1f17fb9fb79a1178404861"
  ],
  "semi": [
    "390a399dd20baa96f89ef1a2ad9042334619012c6a6d1f565d96cda6521d67fe",
    "f60c2df34d5dbd38eeb13dc90ee937b5ca49bf49a58e39c61a7708b8f1189eb0"
  ],
  "tractor": [
    "809b5ef556405722de8950f3b90d780e64815ba2479bd3280fb8892126d99d4a",
    "2067a5c1cd5722476f26e21484b507f4a1e49f9257b4c22dcba394d3da1afbbb"
  ],
  "box-truck": [
    "19d2293c953b200d5a110fd761252183dc3936961cb836abb60b61eb67ab3677"
  ]
})
