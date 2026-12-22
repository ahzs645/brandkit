import { cells } from '../kit.js'
export default {
  id: 'motion', chapter: 'motion', label: 'Motion',
  has: (book) => book.guidance.motion.given || book.motion.length > 0, given: () => true,
  title: () => 'How we move',
  text: (book) => [book.guidance.motion.text].filter(Boolean),
  items: (book) => (book.guidance.motion.principles.length ? book.guidance.motion.principles : book.motion.map((study) => ({ title: study.name, text: study.use }))),
  figures: {
    frames: { label: 'Frames and principles', capacity: 6, draw: (k, box, book, { items }) => {
      const strip = cells({ ...box, height: box.height * 0.42 }, 5, { columns: 5, gap: 10 })
      strip.forEach((cell, index) => { const p = k.panel(cell, 'primary'); const side = Math.min(cell.width, cell.height) * (0.22 + index * 0.1); p.symbol({ x: cell.x + (cell.width - side) / 2, y: cell.y + (cell.height - side) / 2, width: side, height: side }) })
      if (items.length) cells({ ...box, y: box.y + box.height * 0.42 + 30, height: box.height * 0.58 - 30 }, items.length, { columns: Math.min(3, items.length), gap: 28 }).forEach((cell, index) => { const t = k.para(items[index].title, cell.x, cell.y, cell.width, { font: 'strong', size: k.s.lead * 0.84, line: 1.15, maxHeight: cell.height * 0.4 }); k.para(items[index].text, cell.x, t.bottom + 8, cell.width, { size: k.s.small, colour: k.muted, maxHeight: cell.y + cell.height - t.bottom - 10 }) })
    } }
  }
}
