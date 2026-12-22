// Marks with rules of their own beside the main logo: an app icon, a flag, a badge, a campaign lockup.
import { aboutMarks, sizeInWords } from '../../guidance.js'
import { avoid, drawRoom, roomIn } from './shared.js'

const NONE = { top: 0, right: 0, bottom: 0, left: 0, uniform: true }
export default {
  id: 'marks', chapter: 'logo', label: 'Second marks',
  has: (book) => book.guidance.marks.items.length > 0, given: () => true,
  title: () => 'Second marks',
  text: (book) => [aboutMarks(book.guidance.marks)],
  items: (book) => book.guidance.marks.items,
  figures: {
    sheet: { label: 'The mark, then its rules', capacity: 1, draw: (k, box, book, { items: [item] }) => {
      const beside = box.width > box.height * 1.15
      const gap = beside ? Math.min(44, box.width * 0.05) : 22
      const art = beside ? { ...box, width: (box.width - gap) * 0.46 } : { ...box, height: (box.height - gap) * 0.4 }
      const words = beside ? { x: art.x + art.width + gap, y: box.y, width: box.width - art.width - gap, height: box.height } : { x: box.x, y: art.y + art.height + gap, width: box.width, height: box.height - art.height - gap }

      const grounds = item.grounds.slice(0, 4)
      const strip = grounds.length > 1 ? Math.min(art.height * 0.26, art.width / grounds.length) : 0
      const stage = { ...art, height: art.height - (strip ? strip + 10 : 0) }
      const p = k.panel(stage, grounds[0] ?? k.ground, { stroke: k.line })
      const at = roomIn({ x: stage.x + stage.width * 0.1, y: stage.y + stage.height * 0.1, width: stage.width * 0.8, height: stage.height * 0.8 }, k.markSize(item.logo), item.space ?? NONE)
      if (item.space) drawRoom(p, at, item.space)
      p.mark(item.logo, at.inner, { colour: item.colour })
      const w = strip ? (art.width - 8 * (grounds.length - 1)) / grounds.length : 0
      if (strip) grounds.forEach((ground, index) => {
        const x = art.x + index * (w + 8)
        const y = art.y + art.height - strip
        k.panel({ x, y, width: w, height: strip }, ground, { stroke: k.line }).mark(item.logo, { x: x + w * 0.16, y: y + strip * 0.18, width: w * 0.68, height: strip * 0.64 }, { colour: index ? null : item.colour })
      })

      let y = k.para(item.title, words.x, words.y, words.width, { size: k.s.lead * 1.1, font: 'strong', line: 1.2, maxHeight: words.height * 0.16 }).bottom + 8
      if (item.text) y = k.para(item.text, words.x, y, words.width, { size: k.s.body, maxHeight: words.height * 0.26 }).bottom + 12
      const facts = [item.space && `**Clear space:** ${item.space.measure}`, (item.mm || item.px) && `**Smallest:** ${sizeInWords(item)}`].filter(Boolean)
      if (facts.length) {
        k.rule(words.x, y, words.x + words.width, y)
        y = k.para(facts, words.x, y + 8, words.width, { size: k.s.body, gap: 0.25, maxHeight: words.height * 0.24 }).bottom + 12
      }
      const rules = [...item.do, ...item.dont.map(avoid)]
      if (rules.length) {
        k.rule(words.x, y, words.x + words.width, y)
        k.para(rules, words.x, y + 8, words.width, { size: k.s.body, gap: 0.45, maxHeight: words.y + words.height - y - 8 })
      }
    } }
  }
}
