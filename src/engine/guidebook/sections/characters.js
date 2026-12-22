import { cells } from '../kit.js'
export default {
  id: 'characters', chapter: 'type', label: 'Characters',
  has: (book) => book.faces.length > 0, given: () => false,
  title: () => 'Character set', text: () => [],
  items: (book) => book.faces.flatMap((face) => [face.weights[0], ...(face.weights.length > 1 ? [face.weights.at(-1)] : [])].map((weight) => ({ ...weight, family: face.family }))),
  figures: {
    sets: { label: 'Alphabets', capacity: 4, draw: (k, box, book, { items }) => {
      cells(box, items.length, { columns: items.length > 1 ? 2 : 1, gap: 44, rowGap: 34 }).forEach((cell, index) => { const item = items[index]; k.text(`${item.family} ${item.name}`, cell.x, cell.y + 12, { size: k.s.small, font: 'strong', maxWidth: cell.width }); k.rule(cell.x, cell.y + 22, cell.x + cell.width, cell.y + 22); k.para(['ABCDEFGHIJKLM', 'NOPQRSTUVWXYZ', 'abcdefghijklm', 'nopqrstuvwxyz', '0123456789 &@?!%'], cell.x, cell.y + 36, cell.width, { size: Math.min(k.s.heading * 1.3, (cell.height - 40) / 7), font: item.role, tracking: 0.05, gap: 0, maxHeight: cell.height - 38 }) })
    } }
  }
}
