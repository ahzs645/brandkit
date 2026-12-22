// How a vehicle's artwork is cut into pieces of printed film: the panels of a wrap, each no wider
// than the roll, and the marks that go on whole. Plain numbers in metres, so the page and the tests
// can both use it. It is an estimate: the sizes are the preview model's, not a measured vehicle's.

import { facesSide, markBox } from './vector-view.js'

/** What a print shop sets, in millimetres but for the number of vehicles: starting values, for the shop to correct. */
export const PRINT_SETTINGS = Object.freeze({
  roll: { label: 'Film width', value: 1370, min: 300, max: 3200 },
  overlap: { label: 'Overlap of panels', value: 25, min: 0, max: 150 },
  bleed: { label: 'Bleed round a wrap', value: 75, min: 0, max: 300 },
  edge: { label: 'Edge round a mark', value: 10, min: 0, max: 100 },
  gap: { label: 'Space between cuts', value: 6, min: 0, max: 100 },
  sets: { label: 'Vehicles', unit: '', value: 1, min: 1, max: 12, whole: true }
})
export const printDefaults = () => Object.fromEntries(Object.entries(PRINT_SETTINGS).map(([key, { value }]) => [key, value]))
/** Settings held to their limits. Anything that is not a number is the starting value. */
export const checkPrint = (input = {}) => Object.fromEntries(Object.entries(PRINT_SETTINGS).map(([key, { value, min, max, whole }]) => {
  const given = [undefined, null, ''].includes(input[key]) ? NaN : Number(input[key])
  return [key, Number.isFinite(given) ? Math.min(max, Math.max(min, whole ? Math.round(given) : given)) : value]
}))

/** Even strips across a width, each no wider than the film and lapped over the last: `[{ from, width }]`. */
export const strips = (total, roll, overlap) => {
  const count = total <= roll + 1e-9 ? 1 : Math.ceil((total - overlap) / (roll - overlap) - 1e-9)
  const width = (total + (count - 1) * overlap) / count
  return Array.from({ length: count }, (_, i) => ({ from: i * (width - overlap), width }))
}

/** Panels laid side by side along the roll, longest first: the length of film they take, before they are fitted into one another (film-nest.js). */
export const rollLength = (panels, roll) => {
  const rows = []
  const laid = panels.map(({ width, height }) => {
    // The long way along the roll, where the short way fits across it.
    const [across, along] = Math.min(width, height) <= roll + 1e-9 ? [Math.min(width, height), Math.max(width, height)] : [width, height]
    return { across, along }
  }).sort((a, b) => b.along - a.along)
  for (const piece of laid) {
    const row = rows.find(({ used }) => used + piece.across <= roll + 1e-9)
    if (row) row.used += piece.across
    else rows.push({ used: piece.across, along: piece.along })
  }
  return rows.reduce((sum, { along }) => sum + along, 0)
}

const SIDES = { left: 'Left side', right: 'Right side', front: 'Front', rear: 'Rear', top: 'Above' }
const ORDER = Object.keys(SIDES)

/**
 * The panels of a design. `views` are the sides of the flat drawing (vehicle-drawing.js), `layers`
 * the project's artwork and `areas` the panels it can sit on. Each panel is `{ number, name, part, parts,
 * width, height, side, box }`, its size with bleed and overlap and `box` its place on the drawn side, without them;
 * `from` and `margin` say where on the whole piece it starts, and `layer` whose artwork a mark is.
 */
export const printPanels = ({ views, layers, areas, settings }) => {
  const mm = checkPrint(settings)
  const [roll, bleed, edge] = [mm.roll, mm.bleed, mm.edge].map((value) => value / 1000)
  const overlap = Math.min(mm.overlap, mm.roll / 2) / 1000
  const panels = []
  let artwork = 0
  const add = (panel) => panels.push({ number: panels.length + 1, ...panel })
  const piece = ({ name, kind, side, layer, width, height, margin, boxOf }) => {
    artwork += width * height
    const [w, h] = [width + margin * 2, height + margin * 2]
    // A piece that fits the roll either way round is printed whole.
    const cuts = Math.min(w, h) <= roll + 1e-9 ? [{ from: 0, width: w }] : strips(w, roll, overlap)
    cuts.forEach((cut, i) => add({
      name, kind, side, ...(layer && { layer }), part: i + 1, parts: cuts.length, width: cut.width, height: h, from: cut.from, margin,
      box: boxOf?.(Math.max(0, cut.from - margin), Math.min(width, cut.from + cut.width - margin))
    }))
  }
  // Numbered in the order the sheet shows the sides.
  for (const view of [...views].sort((a, b) => ORDER.indexOf(a.name) - ORDER.indexOf(b.name))) {
    if (!view.wrap) continue
    const { x, y, width, height } = view.wrap
    piece({
      name: view.name === 'top' ? 'Hood and roof wrap' : `${SIDES[view.name]} wrap`, kind: 'wrap', side: view.name, margin: bleed, width: width / view.density, height: height / view.density,
      boxOf: (from, to) => ({ x: x + from * view.density, y, width: (to - from) * view.density, height, angle: 0 })
    })
  }
  for (const layer of layers) {
    const area = areas[layer.area]
    if (!area || !layer.visible || layer.unplaced || layer.artwork.kind === 'none') continue
    const view = views.find((side) => facesSide(side, area))
    const box = view && markBox({ ...view, x: 0, y: 0 }, area, layer.placement, layer.aspect)
    const turn = box && box.angle * Math.PI / 180
    piece({
      name: layer.name, kind: 'mark', layer: layer.id, side: view?.name ?? null, margin: edge, width: layer.placement.width, height: layer.placement.width / layer.aspect,
      boxOf: box && ((from, to) => {
        const along = (from + to) / 2 * view.density - box.width / 2
        return { x: box.x + Math.cos(turn) * along - (to - from) * view.density / 2, y: box.y + Math.sin(turn) * along - box.height / 2, width: (to - from) * view.density, height: box.height, angle: box.angle }
      })
    })
  }
  const length = rollLength(panels.flatMap((panel) => Array(mm.sets).fill(panel)), roll)
  return { panels, settings: { ...mm, overlap: overlap * 1000 }, artwork: artwork * mm.sets, length, film: length * roll }
}

/** The plan with its pieces fitted on the film (`nested`, from film-nest.js): what they take now. */
export const fittedPlan = (plan, nested) => (nested ? { ...plan, nested, length: nested.length / 1000, film: nested.length / 1000 * plan.settings.roll / 1000 } : plan)

const escape = (value) => String(value ?? '').replace(/[&<>"']/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[character])
const short = (value, limit) => (value.length > limit ? value.slice(0, limit - 1) + '…' : value)
const number = (value) => String(Math.round(value * 100) / 100)
const size = (metres) => Math.round(metres * 1000)
export const metres = (value, digits = 2) => value.toFixed(digits)

/**
 * The film with every piece on it, in real millimetres, its length running to the right: the artwork, the
 * lines it is cut along (`CutContour`) and the panels' numbers (`Labels`), each in a group of its own.
 * `outlines` are the pieces' cut lines and `art` their artwork as SVG, both from each piece's own corner.
 */
export const filmLayout = ({ brand, plan, outlines, art = [] }) => {
  const { nested, panels, settings: { roll } } = plan, long = Math.ceil(nested.length)
  const line = Math.max(1, roll / 500), dot = Math.max(12, roll / 45)
  const path = (points) => 'M' + points.map(([x, y]) => `${number(x)} ${number(y)}`).join('L') + 'Z'
  const each = (draw) => nested.placed.map((place) => `<g transform="translate(${number(place.x)} ${number(place.y)}) rotate(${place.turn})">${draw(place)}</g>`).join('')
  // Numbers stay upright, in the middle of their piece.
  const label = ({ piece, x, y, turn }) => {
    const points = outlines[piece], [px, py] = [0, 1].map((axis) => (Math.min(...points.map((point) => point[axis])) + Math.max(...points.map((point) => point[axis]))) / 2)
    const [cx, cy] = [[px, py], [-py, px], [-px, -py], [py, -px]][turn / 90], [ax, ay] = [y + cy, roll - x - cx]
    return `<circle cx="${number(ax)}" cy="${number(ay)}" r="${number(dot)}" fill="#c2185b"/><text x="${number(ax)}" y="${number(ay + dot * 0.38)}" text-anchor="middle" font-size="${number(dot * 1.1)}" font-weight="700" fill="#ffffff">${panels[piece].number}</text>`
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${long}mm" height="${roll}mm" viewBox="0 0 ${long} ${roll}"><title>${escape(brand)} · film layout, ${metres(nested.length / 1000)} m of ${roll} mm</title>
    <defs>${panels.map((panel, i) => `<clipPath id="cut-${i}"><path d="${path(outlines[i])}"/></clipPath>${art[i] ? `<g id="piece-${i}">${art[i]}</g>` : ''}`).join('')}</defs>
    <rect id="Film" width="${long}" height="${roll}" fill="#ffffff"/>
    <g transform="translate(0 ${roll}) rotate(-90)"><g id="Artwork">${each(({ piece }) => `<path d="${path(outlines[piece])}" fill="#eceff1"/>${art[piece] ? `<g clip-path="url(#cut-${piece})"><use href="#piece-${piece}"/></g>` : ''}`)}</g>
    <g id="CutContour" fill="none" stroke="#e6007e" stroke-width="${number(line)}">${each(({ piece }) => `<path d="${path(outlines[piece])}"/>`)}</g></g>
    <g id="Labels" font-family="Arial, sans-serif">${nested.placed.map(label).join('')}</g></svg>`
}

/** The sheet a print shop works from: each side with its panels numbered, their sizes, the film and room to sign. */
export const printPanelSheet = ({ brand, model, configuration, options, plan, date = '' }) => {
  const { panels, settings } = plan
  const W = 1800, M = 66, gap = 48, col = (W - M * 2 - gap) / 2
  const shown = ORDER.filter((name) => panels.some((panel) => panel.side === name && panel.box))
  const parts = []
  let y = 236
  for (let i = 0; i < shown.length; i += 2) {
    let tall = 0
    shown.slice(i, i + 2).forEach((name, j) => {
      const { svg, views: [view] } = options.find((option) => option.value === name)
      const alone = shown.length === 1
      const scale = Math.min((alone ? W - M * 2 : col) / view.width, (alone ? 620 : 420) / view.height)
      const [w, h] = [view.width * scale, view.height * scale]
      const x = M + j * (col + gap)
      const drawing = svg.replace(/^<svg [^>]*>/, `<svg x="0" y="0" width="${view.width}" height="${view.height}" viewBox="0 0 ${view.width} ${view.height}">`)
      const own = panels.filter((panel) => panel.side === name && panel.box)
      const line = (n) => Math.round(n / scale * 100) / 100
      const marks = own.map(({ box, kind }) => `<rect x="${number(box.x)}" y="${number(box.y)}" width="${number(box.width)}" height="${number(box.height)}"${box.angle ? ` transform="rotate(${number(box.angle)} ${number(box.x + box.width / 2)} ${number(box.y + box.height / 2)})"` : ''} fill="none" stroke="#c2185b" stroke-width="${line(2)}"${kind === 'mark' ? ` stroke-dasharray="${line(7)} ${line(5)}"` : ''}/>`).join('')
      const tags = own.map(({ box, kind, number: n }) => {
        const [cx, cy] = kind === 'wrap' ? [box.x + box.width / 2, box.y + line(24)] : [box.x + box.width / 2, Math.max(line(18), box.y - line(22))]
        return `<circle cx="${number(cx)}" cy="${number(cy)}" r="${line(16)}" fill="#c2185b"/><text x="${number(cx)}" y="${number(cy + line(6.5))}" text-anchor="middle" font-size="${line(18)}" font-weight="700" fill="#ffffff">${n}</text>`
      }).join('')
      parts.push(`<text x="${x}" y="${y}" font-size="22" font-weight="700">${SIDES[name]}</text><g transform="translate(${x} ${y + 16}) scale(${number(scale * 1000) / 1000})">${drawing}${marks}${tags}</g>`)
      tall = Math.max(tall, h)
    })
    y += tall + 76
  }
  const text = (x, at, value, more = '') => `<text x="${x}" y="${at}" font-size="19"${more}>${value}</text>`
  const half = Math.ceil(panels.length / 2)
  const head = y + 6
  parts.push(`<text x="${M}" y="${head}" font-size="25" font-weight="700">Panels</text>`)
  panels.forEach((panel, i) => {
    const x = M + (i >= half ? col + gap : 0), at = head + 42 + (i % half) * 34
    parts.push(text(x, at, panel.number, ' font-weight="700"') + text(x + 44, at, escape(short(panel.name, 34)) + (panel.parts > 1 ? ` · ${panel.part} of ${panel.parts}` : ''))
      + text(x + col, at, `${size(panel.width)} × ${size(panel.height)} mm`, ' text-anchor="end"'))
  })
  y = head + 42 + half * 34 + 30
  const facts = [
    [`Film${settings.sets > 1 ? ` for ${settings.sets} vehicles` : ' needed'}, about`, `${metres(plan.length, 1)} m of ${settings.roll} mm film · ${metres(plan.film, 1)} m²`],
    ['Artwork', `${metres(plan.artwork)} m²`],
    ['Allowed for', `${Math.round(settings.overlap)} mm overlap · ${settings.bleed} mm bleed round a wrap · ${settings.edge} mm round a mark · ${settings.gap} mm between cuts`]
  ]
  parts.push(`<text x="${M}" y="${y}" font-size="25" font-weight="700">Film</text>`)
  facts.forEach(([label, value], i) => parts.push(text(M, y + 40 + i * 32, label, ' fill="#505b66"') + text(M + 250, y + 40 + i * 32, value)))
  parts.push(`<text x="${M + col + gap}" y="${y}" font-size="25" font-weight="700">Before printing</text>`)
  ;['Vehicle measured, and these sizes corrected', 'Seams clear of handles, trims and lettering', 'Colours checked on a printed sample'].forEach((line, i) =>
    parts.push(`<rect x="${M + col + gap}" y="${y + 24 + i * 32}" width="18" height="18" fill="none" stroke="#162a49" stroke-width="1.5"/>` + text(M + col + gap + 32, y + 40 + i * 32, line)))
  y += 190
  ;['Checked by', 'Approved by', 'Date'].forEach((label, i) => {
    const w = (W - M * 2 - gap * 2) / 3, x = M + i * (w + gap)
    parts.push(`<path d="M${number(x)} ${y}h${number(w)}" stroke="#162a49" stroke-width="1.5"/>` + text(number(x), y + 28, label, ' fill="#505b66"'))
  })
  const H = Math.ceil(y + 108)
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><title>${escape(brand)} · print panels</title><rect width="${W}" height="${H}" fill="#ffffff"/><g font-family="Arial, sans-serif" fill="#162a49">
    <text x="${M}" y="72" font-size="21" letter-spacing="3">PRINT PANELS · ESTIMATE</text><text x="${M}" y="128" font-size="42" font-weight="700">${escape(brand)}</text>
    <text x="${M}" y="172" font-size="24">${escape([model, configuration, date].filter(Boolean).join(' · '))}</text>
    ${parts.join('\n')}
    <text x="${M}" y="${H - 34}" font-size="16" fill="#66717c">Sizes come from the preview model, not a measured vehicle. Measure the vehicle and confirm every panel with the print shop.</text></g></svg>`
}
