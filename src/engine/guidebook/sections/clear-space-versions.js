// The clear space of each logo that has a rule of its own, side by side.
import { cells } from '../kit.js'
import { clearSpaceOf, namesLogo } from '../../guidance.js'
import { drawRoom, roomIn } from './shared.js'

const versionsOf = (book) => book.guidance.clearSpace.items.filter((item) => item.logo === 'symbol' ? book.symbol : book.logos.some((logo) => namesLogo(item.logo, logo)))
export default {
  id: 'clear-space-versions', chapter: 'logo', label: 'Clear space by version',
  // One rule for the main logo alone is already the clear space page.
  has: (book) => { const items = versionsOf(book); return items.length > 1 || (items.length === 1 && !namesLogo(items[0].logo, book.logo)) }, given: () => true,
  title: () => 'Clear space by version',
  text: () => ['Some versions need more room than others. Measure the space from the height of the version you use.'],
  items: (book) => {
    const items = versionsOf(book)
    const main = book.logo && !items.some((item) => namesLogo(item.logo, book.logo)) ? [{ logo: book.logo.key, ...clearSpaceOf(book.guidance, book.logo) }] : []
    return [...main, ...items].map((item) => ({ ...item, label: item.logo === 'symbol' ? 'Symbol' : book.logos.find((logo) => namesLogo(item.logo, logo)).label }))
  },
  figures: {
    grid: { label: 'Each with its margin', capacity: 4, draw: (k, box, book, { items }) => {
      cells(box, items.length, { gap: 28, rowGap: 22, aspect: 1.4 }).forEach((cell, index) => {
        const item = items[index]
        const words = Math.min(cell.height * 0.36, k.s.body * 1.6 + k.s.small * (item.text ? 6 : 3))
        const at = roomIn({ ...cell, height: cell.height - words - 10 }, k.markSize(item.logo), item, { align: 'start' })
        drawRoom(k, at, item)
        k.mark(item.logo, at.inner)
        const y = cell.y + cell.height - words
        const head = k.para(item.label, cell.x, y, cell.width, { size: k.s.body, font: 'strong', line: 1.2, maxHeight: words * 0.45 })
        k.para([item.measure.replace(/^\w/, (letter) => letter.toUpperCase()), item.text], cell.x, head.bottom + 3, cell.width, { size: k.s.small, colour: k.muted, line: 1.3, gap: 0.2, maxHeight: cell.y + cell.height - head.bottom - 3 })
      })
    } }
  }
}
