import { contrast } from '../../brand.js'
import { cells, logoPaintOn } from '../kit.js'
/** Grounds the logo reads on: the page colours, the primary and any palette colour with contrast. */
export const logoGrounds = (book, most = 6) => {
  const { brand } = book
  const wanted = [brand.roles?.reverse, brand.roles?.primary, brand.roles?.ink, brand.roles?.light, brand.roles?.paper, ...Object.keys(brand.colours)]
  const out = []
  for (const key of wanted) {
    const entry = book.palette.find((item) => item.key === key)
    if (!entry || out.includes(entry)) continue
    const paint = logoPaintOn(brand, entry.hex)
    if (paint?.colour && contrast(brand.colours[paint.colour] ?? paint.colour, entry.hex) < 3) continue
    out.push(entry)
  }
  return out.slice(0, most)
}
export default {
  id: 'logo-colour', chapter: 'logo', label: 'Logo colours',
  has: (book) => Boolean(book.logo), given: () => true,
  title: () => 'Logo colours',
  text: () => ['Pick the version with the most contrast against its background.'],
  figures: {
    grounds: { label: 'Panels', draw: (k, box, book) => {
      const grounds = logoGrounds(book)
      cells(box, grounds.length, { gap: 14, aspect: 1.5 }).forEach((cell, index) => { const p = k.panel(cell, grounds[index].hex); p.logo({ x: cell.x + cell.width * 0.2, y: cell.y + cell.height * 0.26, width: cell.width * 0.6, height: cell.height * 0.42 }); p.text(grounds[index].name, cell.x + 14, cell.y + cell.height - 14, { size: k.s.label, font: 'label', maxWidth: cell.width - 28 }) })
    } },
    bands: { label: 'Bands', draw: (k, box, book) => {
      const grounds = logoGrounds(book, 5)
      cells(box, grounds.length, { columns: 1, gap: 0 }).forEach((cell, index) => k.panel(cell, grounds[index].hex, { radius: 0 }).logo({ x: cell.x + cell.width * 0.25, y: cell.y + cell.height * 0.24, width: cell.width * 0.5, height: cell.height * 0.52 }))
    } }
  }
}
