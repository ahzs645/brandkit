import { cells } from '../kit.js'
import { avoid } from './shared.js'
export default {
  id: 'icons', chapter: 'graphics', label: 'Icons',
  has: (book) => book.icons.length > 0, given: () => true,
  title: () => 'Icons',
  text: (book) => [book.guidance.icons.text ?? 'Icons support a label. They are drawn to one size and line weight.'],
  notes: (book) => [...book.guidance.icons.do, ...book.guidance.icons.dont.map(avoid)],
  items: (book) => book.icons,
  figures: {
    grid: { label: 'Grid', capacity: 24, draw: (k, box, book, { items }) => {
      const p = k.panel(box, 'reverse', { stroke: k.line })
      cells({ x: box.x + 24, y: box.y + 24, width: box.width - 48, height: box.height - 48 }, items.length, { gap: 16, aspect: 1 }).forEach((cell, index) => {
        const side = Math.min(cell.width * 0.6, (cell.height - 22) * 0.8, 96)
        const size = items[index].size ?? book.brand.icons.size ?? 64
        // currentColor follows the page's ink: nested files have no CSS of their own.
        p.raw(`<g color="${p.ink}">`); p.nested(`icons/${items[index].id}`, { x: cell.x + (cell.width - side) / 2, y: cell.y + (cell.height - 22 - side) / 2, width: side, height: side }, { width: size, height: size, frame: false }); p.raw('</g>')
        p.text(String(items[index].title ?? items[index].label ?? items[index].id).replaceAll('-', ' '), cell.x + cell.width / 2, cell.y + cell.height - 4, { size: k.s.label, colour: p.muted, anchor: 'middle', maxWidth: cell.width, min: 7 })
      })
    } }
  }
}
