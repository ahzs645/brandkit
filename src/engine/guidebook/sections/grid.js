import { drawSheet } from './shared.js'
export default {
  id: 'grid', chapter: 'layout', label: 'Grid',
  has: () => true, given: (book) => book.guidance.grids.given,
  title: () => 'Grid',
  text: (book) => [book.guidance.grids.text ?? 'Margins and columns keep different pieces looking related. Align text and images to them.'],
  items: (book) => book.guidance.grids.items,
  figures: {
    sheets: { label: 'Page shapes', capacity: 3, draw: (k, box, book, { items }) => {
      const gap = 40
      const w = (box.width - gap * (items.length - 1)) / items.length
      items.forEach((grid, index) => { const x = box.x + index * (w + gap); const { sheet } = drawSheet(k, { x, y: box.y, width: w, height: box.height - 74 }, grid); const left = Math.max(x, Math.min(sheet.x, x + w - 160)); k.text(grid.label, left, sheet.y + sheet.height + 24, { size: k.s.body, font: 'strong', maxWidth: w }); k.para(grid.note ?? `${grid.columns} columns${grid.rows > 1 ? `, ${grid.rows} rows` : ''}, ${Math.round(grid.margin * 10) / 10} mm margin`, left, sheet.y + sheet.height + 32, x + w - left, { size: k.s.small, colour: k.muted, maxHeight: 40 }) })
    } }
  }
}
