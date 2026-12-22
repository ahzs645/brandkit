// Whatever a brand needs that no other section covers: hoardings, sound, uniforms, QR codes…
import { drawRules } from './shared.js'
export default {
  id: 'more', chapter: 'governance', label: 'Other subjects',
  has: (book) => book.guidance.more.items.length > 0, given: () => true,
  title: () => 'Other guidance',
  text: (book) => [book.guidance.more.text].filter(Boolean),
  items: (book) => book.guidance.more.items,
  figures: {
    subjects: { label: 'A subject with its rules', capacity: 2, draw: (k, box, book, { items }) => {
      const gap = 32
      const each = (box.height - gap * (items.length - 1)) / items.length
      items.forEach((item, index) => {
        const y = box.y + index * (each + gap)
        k.rule(box.x, y, box.x + box.width, y)
        const head = k.para(item.title, box.x, y + 14, box.width, { size: k.s.lead * 1.1, font: 'strong', line: 1.2, maxHeight: each * 0.2 })
        const said = item.text ? k.para(item.text, box.x, head.bottom + 8, box.width, { size: k.s.body * 1.1, maxHeight: each * 0.34 }) : head
        if (item.do.length + item.dont.length) drawRules(k, { x: box.x, y: said.bottom + 18, width: box.width, height: y + each - said.bottom - 18 }, item)
      })
    } }
  }
}
