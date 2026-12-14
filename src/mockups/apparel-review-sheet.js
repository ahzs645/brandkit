// All views come from the imported mesh. Retained layers appear in the list
// even when they cannot appear on this garment.
import { APPAREL_PRODUCTS, APPAREL_METHODS, APPAREL_VIEWS, apparelAreaLabel, apparelLayerStatus } from './apparel-layout.js'
const escape = (value) => String(value).replace(/[<>&"']/g, (char) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;' }[char]))
const number = (value) => Number(value.toFixed(2))
// With a single sleeve view the fourth panel can show the placement box at
// the same aspect ratio as the preview area. Coordinates are in millimetres.
const sleevePlan = (project, view) => {
  const id = view + '-sleeve'
  const { width, height } = APPAREL_PRODUCTS[project.product].areas[id]
  const layers = project.layers.filter((layer) => layer.area === id && layer.visible && apparelLayerStatus(project, layer).placed)
  const scale = Math.min(410 / width, 310 / height)
  const box = (w, h, attrs) => `<rect x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" vector-effect="non-scaling-stroke" ${attrs}/>`
  const marks = layers.map((layer) => {
    const w = layer.widthMm, h = w / layer.aspect
    return `<g transform="translate(${layer.xMm} ${layer.yMm}) rotate(${layer.rotation})">
      ${layer.method === 'patch' ? box(w + 10, h + 10, 'fill="#d6e5de" stroke="#427d66"') : ''}
      ${box(w, h, 'fill="#92bac8" fill-opacity=".6" stroke="#21364b" stroke-width="2"')}</g>`
  }).join('')
  return `<g transform="translate(895 855)">
    <text y="-198" text-anchor="middle" font-size="18" font-weight="700">${APPAREL_VIEWS[view]} · placement guide</text>
    <g transform="scale(${scale})">${box(width, height, 'fill="white" stroke="#65717e" stroke-dasharray="6 4"')}${marks}</g>
    <text y="190" text-anchor="middle" font-size="15">Preview area ${width} × ${height} mm · Artwork in blue</text>
    ${layers.some((layer) => layer.method === 'patch') ? '<text y="215" text-anchor="middle" font-size="14">The green border adds 5 mm on each side of a patch.</text>' : ''}
  </g>`
}

export const apparelReviewSvg = (project, { brandName = '', views } = {}) => {
  const { asset, label } = APPAREL_PRODUCTS[project.product]
  const ids = ['front', 'back', ...['left', 'right'].filter((view) => views?.[view])]
  if (!ids.every((view) => /^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(views?.[view]))) throw new Error('The review sheet needs front and back renders of the imported garment.')
  const tiles = ids.map((id, i) => {
    const x = 25 + (i % 2) * 590, y = 115 + Math.floor(i / 2) * 510
    return `<image href="${views[id]}" x="${x}" y="${y}" width="560" height="460"/><text x="${x + 280}" y="${y + 486}" text-anchor="middle" font-size="14" font-weight="700">${APPAREL_VIEWS[id].toUpperCase()}</text>`
  }).join('')
  const top = ids.length > 2 ? 1160 : 650
  const height = top + Math.max(1, project.layers.length) * 44 + 95
  const rows = project.layers.map((layer, i) => {
    const y = top + i * 44
    const valid = apparelLayerStatus(project, layer).placed
    const status = [!valid && 'Unplaced', !layer.visible && 'Hidden', layer.locked && 'Locked'].filter(Boolean).join(' · ') || 'Visible'
    const name = layer.name.length > 32 ? layer.name.slice(0, 31) + '…' : layer.name
    return `<g font-size="14"><text x="42" y="${y}" font-weight="600">${escape(name)}</text>
      <text x="398" y="${y}">${escape(apparelAreaLabel(project.product, layer.area))}</text>
      <text x="615" y="${y}">${number(layer.widthMm)} × ${number(layer.widthMm / layer.aspect)} mm</text>
      <text x="786" y="${y}">${escape(APPAREL_METHODS[layer.method])}</text>
      <text x="1158" y="${y}" text-anchor="end" fill="${valid ? '#505b66' : '#9a5621'}">${status}</text></g>`
  }).join('')
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="${height}" viewBox="0 0 1200 ${height}" role="img" aria-label="Orthographic views of the imported garment">
    <rect width="1200" height="${height}" fill="#f4f3ef"/><g font-family="Arial, sans-serif" fill="#21364b">
    <text x="42" y="46" font-size="25" font-weight="700">${escape(brandName)} · ${escape(label)}</text>
    <text x="42" y="75" font-size="14" fill="#65717e">Preview size ${escape(project.size)} · ${escape(project.colour.toUpperCase())} · Orthographic renders of the same 3D model</text>
    ${tiles}${ids.length === 3 ? sleevePlan(project, ids[2]) : ''}<path d="M42 ${top - 25}H1158" stroke="#d4dce0"/>${rows}
    <text x="42" y="${height - 51}" font-size="12" fill="#65717e">Imported garment: ${escape(asset.author)} · ${escape(asset.license)} · ${escape(asset.id)}</text>
    <text x="42" y="${height - 29}" font-size="12" fill="#65717e">Artwork dimensions use the reference mesh scale. Confirm sizing, placement and decoration with your supplier before production.</text></g></svg>`
}
