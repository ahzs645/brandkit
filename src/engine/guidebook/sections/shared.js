// Drawings more than one section uses.

/** Two columns of rules, ticked and crossed. */
export const drawRules = (k, box, rules, { labels = ['Do', 'Don’t'] } = {}) => {
  const columns = [[labels[0], rules.do, 'tick'], [labels[1], rules.dont, 'cross']].filter(([, items]) => items.length)
  const gap = 36
  const w = columns.length ? (box.width - gap * (columns.length - 1)) / columns.length : box.width
  columns.forEach(([title, items, sign], index) => {
    const x = box.x + index * (w + gap)
    k[sign](x + 12, box.y + 12, 12)
    k.text(title, x + 36, box.y + 19, { size: k.s.lead * 0.86, font: 'strong' })
    k.list(items, x, box.y + 50, w, { bullet: '', size: k.s.body * 1.1, rules: true, maxHeight: box.height - 50 })
  })
}

/** A page outline with a grid, for placement and layout diagrams. Returns its box and px per unit. */
export const drawSheet = (k, box, grid, { fill = 'reverse', lines = true, stroke } = {}) => {
  const scale = Math.min(box.width / grid.width, box.height / grid.height)
  const sheet = { x: box.x + (box.width - grid.width * scale) / 2, y: box.y + (box.height - grid.height * scale) / 2, width: grid.width * scale, height: grid.height * scale }
  const p = k.panel(sheet, fill, { stroke: k.line, radius: 0 })
  const live = { x: sheet.x + grid.margin * scale, y: sheet.y + grid.margin * scale, width: sheet.width - 2 * grid.margin * scale, height: sheet.height - 2 * grid.margin * scale }
  if (lines) {
    const g = grid.gutter * scale
    const cw = (live.width - g * (grid.columns - 1)) / grid.columns
    const rh = (live.height - g * (grid.rows - 1)) / grid.rows
    for (let i = 0; i < grid.columns; i++) p.rect(live.x + i * (cw + g), live.y, cw, live.height, { fill: stroke ?? k.accent, opacity: 0.12 })
    if (grid.rows > 1) for (let i = 0; i < grid.rows; i++) p.rect(live.x, live.y + i * (rh + g), live.width, rh, { stroke: stroke ?? k.accent, width: 0.6, opacity: 0.55 })
  }
  return { sheet, live, scale, kit: p }
}

/** Where in `live` a box of w × h goes for a placement such as "top-left". */
export const cornerOf = (live, place, w, h) => {
  const [vertical, horizontal = 'center'] = place === 'center' ? ['middle', 'center'] : place.split('-')
  return { x: horizontal === 'left' ? live.x : horizontal === 'right' ? live.x + live.width - w : live.x + (live.width - w) / 2, y: vertical === 'top' ? live.y : vertical === 'bottom' ? live.y + live.height - h : live.y + (live.height - h) / 2, width: w, height: h }
}

/** A colour's values as short label and value pairs. */
export const colourSpecs = (entry) => [['Hex', entry.hex], ['RGB', entry.rgb], ['CMYK', entry.cmyk + (entry.converted ? ' *' : '')], entry.pantone && ['Pantone', entry.pantone.replace(/^Pantone\s+/i, '')], entry.ral && ['RAL', entry.ral]].filter(Boolean)

/** A don't in a list that also holds advice: marked, unless its own words already say so. */
export const avoid = (line) => /^(do not|don[’']t|never|avoid|no)\b/i.test(line) ? line : `**Don’t:** ${line}`
