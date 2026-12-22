import { cells } from '../kit.js'
export default {
  id: 'photography', chapter: 'imagery', label: 'Photography',
  has: (book) => book.imagery.given || book.guidance.photography.given, given: () => true,
  title: () => 'Photography',
  text: (book) => [book.guidance.photography.text ?? book.imagery.policy].filter(Boolean),
  notes: (book) => (book.pictures ? [] : ['Pictures here are stand-ins drawn from the palette.']),
  items: (book) => (book.guidance.photography.categories.length ? book.guidance.photography.categories : [{ title: null }, { title: null }, { title: null }]),
  figures: {
    mosaic: { label: 'Captioned pictures', capacity: 6, draw: (k, box, book, { items }) => {
      cells(box, items.length, { gap: 16, aspect: 1.2 }).forEach((cell, index) => { const item = items[index]; const caption = item.title ? Math.min(cell.height * 0.32, 92) : 0; k.photo({ ...cell, height: cell.height - caption }, { index }); if (caption) { const t = k.text(item.title, cell.x, cell.y + cell.height - caption + 22, { size: k.s.body, font: 'strong', maxWidth: cell.width }); k.para(item.text, cell.x, t.bottom + 5, cell.width, { size: k.s.small, colour: k.muted, maxHeight: cell.y + cell.height - t.bottom - 6 }) } })
    } }
  }
}
