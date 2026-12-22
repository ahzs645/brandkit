import { MISUSE_SENTENCES, MISUSE_TILE, misuseArt } from '../../misuse.js'
import { cells } from '../kit.js'
export default {
  id: 'misuse', chapter: 'logo', label: 'Misuse',
  has: (book) => book.misuse.length > 0, given: (book) => Array.isArray(book.brand.logoMisuse),
  title: () => 'What not to do',
  text: () => ['Each of these weakens the logo. Use the supplied files as they are.'],
  items: (book) => book.misuse,
  figures: {
    tiles: { label: 'Tiles', capacity: 12, draw: (k, box, book, { items }) => {
      const caption = k.s.small * 2.6
      cells(box, items.length, { gap: 18, rowGap: 14, aspect: 1.35 }).forEach((cell, index) => {
        const room = { width: cell.width, height: cell.height - caption }
        const scale = Math.min(room.width / MISUSE_TILE.width, room.height / MISUSE_TILE.height)
        const tile = misuseArt(k.ctx, items[index].id, { prefix: k.uid('misuse') })
        if (tile) k.group({ x: cell.x, y: cell.y, scale }, (inner) => inner.raw(tile.art))
        k.para(MISUSE_SENTENCES[items[index].id] ?? `${items[index].label}.`, cell.x, cell.y + MISUSE_TILE.height * scale + 8, Math.max(120, MISUSE_TILE.width * scale), { size: k.s.small, maxHeight: caption - 4 })
      })
    } }
  }
}
