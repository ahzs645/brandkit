import { cells } from '../kit.js'
import { avoid } from './shared.js'
export default {
  id: 'device', chapter: 'graphics', label: 'Graphic device',
  has: (book) => book.patterns.length > 0 || (book.guidance.device.given && Boolean(book.symbol)), given: (book) => book.guidance.device.given,
  title: () => 'Patterns and graphics',
  text: (book) => [book.guidance.device.text ?? 'Supporting graphics add character around the logo. They never replace it.'],
  notes: (book) => [...book.guidance.device.do, ...book.guidance.device.dont.map(avoid)],
  figures: {
    gallery: { label: 'Gallery', draw: (k, box, book) => { const count = Math.min(4, Math.max(1, book.patterns.length)); cells(box, count, { gap: 16, aspect: 1.5 }).forEach((cell, index) => k.pattern(cell, { index, radius: k.theme.radius ?? 0 })) } },
    single: { label: 'One large pattern', draw: (k, box) => k.pattern(box, { radius: k.theme.radius ?? 0 }) }
  }
}
