import { cells } from '../kit.js'
export default {
  id: 'voice', chapter: 'voice', label: 'Tone of voice',
  has: (book) => book.guidance.voice.principles.length > 0 || Boolean(book.guidance.voice.summary), given: () => true,
  title: () => 'How we sound',
  text: (book) => [book.guidance.voice.summary].filter(Boolean),
  items: (book) => book.guidance.voice.principles,
  figures: {
    principles: { label: 'Principles', capacity: 4, draw: (k, box, book, { items }) => {
      if (!items.length) { k.para(book.guidance.voice.summary, box.x, box.y, box.width, { size: k.s.title * 0.7, font: 'heading', line: 1.2, maxHeight: box.height }); return }
      cells({ ...box, height: Math.min(box.height, items.length * 230) }, items.length, { columns: 1, rowGap: 18 }).forEach((cell, index) => {
        const item = items[index]
        const p = k.panel(cell, index % 2 ? 'light' : 'primary')
        const pad = Math.min(28, cell.height * 0.14)
        const head = p.para(item.title, cell.x + pad, cell.y + pad, cell.width * 0.4 - pad, { size: k.s.heading * 1.2, font: 'title', line: 1.08, maxHeight: cell.height - 2 * pad })
        const examples = [...item.do.map((line) => `**Do** ${line}`), ...item.dont.map((line) => `**Don’t** ${line}`)]
        p.para([item.text, ...examples], cell.x + cell.width * 0.44, cell.y + pad, cell.width * 0.56 - pad, { maxHeight: cell.height - 2 * pad })
        return head
      })
    } }
  }
}
