import { cells } from '../kit.js'
export default {
  id: 'values', chapter: 'brand', label: 'Values',
  has: (book) => book.about.values.length > 0, given: () => true,
  title: () => 'Our values', text: () => [],
  items: (book) => book.about.values,
  figures: {
    columns: { label: 'Columns', capacity: 8, draw: (k, box, book, { items }) => {
      for (const [index, cell] of cells(box, items.length, { columns: Math.min(items.length, items.length > 4 ? Math.ceil(items.length / 2) : items.length === 4 ? 2 : items.length), gap: 32, rowGap: 28 }).entries()) {
        k.rule(cell.x, cell.y, cell.x + cell.width, cell.y, { stroke: k.accent, width: 2 })
        const top = k.para(items[index].title, cell.x, cell.y + 18, cell.width, { size: k.s.heading * 0.86, font: 'heading', line: 1.15, maxHeight: cell.height * 0.35 }).bottom
        k.para(items[index].text, cell.x, top + 14, cell.width, { colour: k.muted, maxHeight: cell.y + cell.height - top - 16 })
      }
    } },
    list: { label: 'Big list', capacity: 6, draw: (k, box, book, { items }) => {
      const each = box.height / items.length
      items.forEach((item, index) => { const y = box.y + index * each; k.rule(box.x, y, box.x + box.width, y); const h = k.para(item.title, box.x, y + 14, box.width * 0.34, { size: k.s.heading, font: 'heading', line: 1.1, maxHeight: each - 20 }); k.para(item.text, box.x + box.width * 0.38, y + 16, box.width * 0.62, { size: k.s.body, colour: k.muted, maxHeight: each - 22 }); return h })
    } }
  }
}
