// All dimensions are modelling estimates. The GLB builder works in millimetres,
// and the editor uses metres from the same front bumper and ground plane.
export const C10 = Object.freeze({
  length: 5500,
  front: 846,
  rear: 4130,
  radius: 361,
  archBase: 401,
  archWidth: 475,
  archHeight: 423,
  archPower: 2.48,
  sill: 380,
  waist: 956,
  rail: 1230,
  post: 840,
  doorFront: 1508,
  doorBack: 2542,
  well: 5391,
  tread: 362,
  bumperTop: 551
})

const between = (a, b) => [(a + b) / 2000, (b - a) / 1000]
const [doorX, doorWidth] = between(C10.doorFront + 65, C10.doorBack - 65)
const [doorY, doorHeight] = between(C10.sill + 85, C10.waist - 65)
const [gateY, gateHeight] = between(C10.waist + 28, C10.rail - 27)
const [unitY, unitHeight] = between(C10.waist + 49, C10.rail - 92)
export const pickupPanels = {
  length: C10.length / 1000,
  door: [doorX, doorY, doorWidth, doorHeight],
  unit: [C10.front / 1000, unitY, 0.791, unitHeight],
  bed: [3.16, 0.685, 0.78, 0.23],
  rear: [gateY, ((C10.post - 14) * 2) / 1000, gateHeight],
  tailgate: [0.74, 1.598, 0.219],
  hood: [0.745, 1.35, 0.84]
}

// Equal clear margins are measured from each tailgate post. Centre the
// complete lockup and number vertically in the same clear band. The art
// still projects onto the real panel and each layer remains adjustable.
export const pickupRearMarks = (vehicleManual = false) => {
  const [, width] = pickupPanels.rear
  const inset = width * 0.05
  const aligned = (size, sign) => [size, sign * (width / 2 - inset - size / 2), 0]
  return [aligned(vehicleManual ? 0.194 : 0.242, -1), aligned(vehicleManual ? 0.431 : 0.382, 1)]
}
