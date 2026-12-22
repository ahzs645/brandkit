import { cells } from '../kit.js'
export default {
  id: 'applications', chapter: 'applications', label: 'Templates',
  has: (book) => book.templates.length > 0, given: () => true,
  title: () => 'Templates',
  text: () => ['Start from these. Text and colours can be edited in brandkit, and each one exports ready to use.'],
  items: (book) => book.templates,
  figures: {
    gallery: { label: 'Gallery', capacity: 6, draw: (k, box, book, { items }) => {
      cells(box, items.length, { gap: 26, rowGap: 22, aspect: 1.25 }).forEach((cell, index) => { const at = k.nested(`templates/${items[index].id}`, { ...cell, height: cell.height - 28 }); k.text(items[index].label ?? items[index].id, at.x, at.y + at.height + 20, { size: k.s.small, colour: k.muted, maxWidth: Math.max(at.width, 110) }) })
    } }
  }
}
