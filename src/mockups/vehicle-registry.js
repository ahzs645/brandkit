// The open brand's own vehicles, beside the ones brandkit ships. One brand is open at a time, so
// the layout, catalogue and studio modules look a vehicle up here by id. This module has no
// dependencies: vehicle-configuration.js and vehicle-layout.js both read it.
//
// An entry is what brand-vehicles.js made from `brand.vehicles.models`:
// `{ id, spec, base, layout: { areas, length, rearHalf }, stretch }`.

let own = Object.freeze({})

export const brandVehicle = (id) => (Object.hasOwn(own, id) ? own[id] : null)
export const brandVehicleIds = () => Object.keys(own)

/** The brandkit vehicle whose shape this one uses: its `base`, or itself. */
export const shapeOf = (id) => brandVehicle(id)?.base ?? id

export const registerVehicles = (entries) => { own = Object.freeze({ ...entries }) }

/** Runs `check` with another brand's vehicles, then restores the open brand's. Synchronous only. */
export const withVehicles = (entries, check) => {
  const before = own
  registerVehicles(entries)
  try { return check() } finally { own = before }
}
