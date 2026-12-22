// Joining and cutting filled outlines. The geometry is PathBool's (https://github.com/r-flash/PathBool.js,
// MIT); this says which operations the drawing tools offer and keeps the outlines tidy.

import { FillRule, PathBoolean, PathBooleanOperation, pathFromPathData, pathSegmentBoundingBox, pathToCommands } from 'path-bool'

/** What two or more shapes can become. `cut` takes the later ones out of the first. */
export const COMBINE = Object.freeze({
  join: { label: 'Join', name: 'Joined shapes', operation: PathBooleanOperation.Union },
  cut: { label: 'Cut out', name: 'Cut shape', operation: PathBooleanOperation.Difference },
  overlap: { label: 'Overlap only', name: 'Overlap', operation: PathBooleanOperation.Intersection },
  knock: { label: 'Remove overlap', name: 'Without the overlap', operation: PathBooleanOperation.Exclusion }
})

const n = (value) => String(Math.round(value * 100) / 100 || 0)
const written = (path) => { let d = ''; for (const [letter, ...values] of pathToCommands(path)) d += letter + values.flat().map((value) => (typeof value === 'boolean' ? (value ? '1' : '0') : n(value))).join(' '); return d }

/** Outlines `[{ d, rule }]` combined into one, to be filled even-odd: '' when nothing is left. */
export const combinePaths = (kind, outlines) => {
  const inputs = outlines.map(({ d, rule }) => ({ path: pathFromPathData(d), fillRule: rule === 'nonzero' ? FillRule.NonZero : FillRule.EvenOdd }))
  return new PathBoolean(inputs).get(COMBINE[kind].operation).map(written).join('')
}

/** The box an outline really fills, curves included; null for an empty one. */
export const outlineBox = (d) => {
  let box = null
  if (d) for (const segment of pathFromPathData(d)) {
    const { left, top, right, bottom } = pathSegmentBoundingBox(segment)
    box = box ? { x1: Math.min(box.x1, left), y1: Math.min(box.y1, top), x2: Math.max(box.x2, right), y2: Math.max(box.y2, bottom) } : { x1: left, y1: top, x2: right, y2: bottom }
  }
  return box
}
