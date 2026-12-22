import { productDocument } from '../../products.js'
import { cells } from '../kit.js'
export default {
  id: 'products', chapter: 'logo', label: 'Products and sub-brands',
  has: (book) => Boolean(book.products?.length), given: () => true,
  title: () => 'Products and sub-brands',
  text: (book) => [book.brand.products?.positioning?.line ?? 'Every product keeps the parent logo. Only the name beside it changes.'],
  items: (book) => book.products,
  figures: {
    lockups: { label: 'Lockups', capacity: 8, draw: (k, box, book, { items }) => {
      const white = k.on('reverse').ground
      cells(box, items.length, { gap: 16, aspect: 2.4 }).forEach((cell, index) => {
        const p = k.panel(cell, white, { stroke: k.line })
        const svg = productDocument({ ...k.ctx }, { product: items[index].id, colour: p.ink })
        const [, , w, h] = /viewBox="([^"]+)"/.exec(svg)[1].split(' ').map(Number)
        const scale = Math.min(cell.width * 0.76 / w, cell.height * 0.56 / h)
        const art = svg.replace(/^[\s\S]*?<\/desc>/, '').replace(/<\/svg>\s*$/, '')
        p.group({ x: cell.x + (cell.width - w * scale) / 2, y: cell.y + (cell.height - h * scale) / 2, scale }, (inner) => inner.raw(art))
      })
    } }
  }
}
