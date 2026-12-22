import { cells } from '../kit.js'
export default {
  id: 'accessibility', chapter: 'governance', label: 'Accessibility',
  has: () => true, given: (book) => book.guidance.accessibility.given,
  title: () => 'Designing for everyone',
  text: (book) => [book.guidance.accessibility.text ?? 'Readable work reaches more people. Check these on every piece.'],
  items: (book) => book.guidance.accessibility.rules,
  figures: { rules: { label: 'Rules', capacity: 12, draw: (k, box, book, { items }) => { cells(box, items.length, { columns: 2, gap: 36, rowGap: 14 }).forEach((cell, index) => { k.rect(cell.x, cell.y, 4, Math.min(cell.height, 64), { fill: k.accent }); k.para(items[index], cell.x + 20, cell.y + 2, cell.width - 20, { maxHeight: cell.height }) }) } } }
}
