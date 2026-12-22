import { cells } from '../kit.js'
import { gradeOf } from './contrast.js'
export default {
  id: 'pairs', chapter: 'colour', label: 'Colour pairs',
  has: (book) => book.pairs.length > 0, given: (book) => book.guidance.pairs.given,
  title: () => 'Colours that work together',
  text: (book) => [book.guidance.pairs.text ?? 'These text and ground pairs are readable at body size. Others need checking first.'],
  items: (book) => { const grounds = new Map(); for (const pair of book.pairs) { if (!grounds.has(pair.ground)) grounds.set(pair.ground, { ground: pair.ground, name: pair.groundName, texts: [] }); grounds.get(pair.ground).texts.push(pair) } return [...grounds.values()] },
  figures: {
    panels: { label: 'Panels', capacity: 8, draw: (k, box, book, { items }) => {
      cells(box, items.length, { gap: 14, aspect: 1.4 }).forEach((cell, index) => { const p = k.panel(cell, items[index].ground); const texts = items[index].texts.slice(0, 5); const size = Math.min(k.s.lead, (cell.height - 34) / texts.length / 1.5); texts.forEach((pair, row) => p.text(pair.textName, cell.x + 18, cell.y + 18 + size * (0.85 + row * 1.42), { size, font: 'strong', colour: pair.text, maxWidth: cell.width - 100, decor: pair.ratio < 4.5 })); texts.forEach((pair, row) => p.text(gradeOf(pair.ratio), cell.x + cell.width - 16, cell.y + 18 + size * (0.85 + row * 1.42), { size: k.s.label, font: 'label', anchor: 'end' })) })
    } },
    samples: { label: 'Headline samples', capacity: 8, draw: (k, box, book, { items }) => {
      const line = book.about.tagline ?? book.name
      cells(box, items.length, { gap: 14, columns: items.length > 4 ? 2 : 1 }).forEach((cell, index) => { const p = k.panel(cell, items[index].ground); const pair = items[index].texts[0]; p.text(line, cell.x + 26, cell.y + cell.height / 2 + 10, { size: Math.min(k.s.heading * 1.1, cell.height * 0.4), font: 'title', colour: pair.text, maxWidth: cell.width - 52 }) })
    } }
  }
}
