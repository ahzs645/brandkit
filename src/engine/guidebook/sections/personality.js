import { cells } from '../kit.js'
export default {
  id: 'personality', chapter: 'brand', label: 'Personality',
  has: (book) => book.guidance.strategy.personality.length > 0, given: () => true,
  title: () => 'Our personality', text: () => [],
  items: (book) => book.guidance.strategy.personality,
  figures: {
    words: { label: 'Large words', capacity: 6, draw: (k, box, book, { items }) => {
      const each = box.height / items.length
      items.forEach((item, index) => { const y = box.y + index * each; const size = Math.min(each * 0.42, k.s.title * 1.2); const line = k.text(item.title, box.x, y + size * 0.86, { size, font: 'title', maxWidth: box.width }); if (item.text) k.para(item.text, box.x, line.bottom + 8, box.width * 0.8, { colour: k.muted, maxHeight: y + each - line.bottom - 12 }) })
    } },
    cards: { label: 'Cards', capacity: 6, draw: (k, box, book, { items }) => {
      const grounds = ['primary', 'light', 'ink']
      cells(box, items.length, { gap: 16, aspect: 1.3 }).forEach((cell, index) => { const p = k.panel(cell, grounds[index % 3]); const h = p.para(items[index].title, cell.x + 22, cell.y + 22, cell.width - 44, { size: k.s.heading, font: 'heading', line: 1.1, maxHeight: cell.height * 0.4 }); p.para(items[index].text, cell.x + 22, h.bottom + 12, cell.width - 44, { maxHeight: cell.y + cell.height - h.bottom - 34 }) })
    } }
  }
}
