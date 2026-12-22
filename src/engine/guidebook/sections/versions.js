import { cells } from '../kit.js'
export default {
  id: 'versions', chapter: 'logo', label: 'Logo versions',
  has: (book) => book.logos.length > 1, given: () => true,
  title: () => 'Logo versions',
  text: () => ['Choose the version that suits the space. Never build a new one.'],
  items: (book) => book.logos,
  figures: {
    grid: { label: 'Grid', capacity: 9, draw: (k, box, book, { items }) => {
      cells(box, items.length, { gap: 16, aspect: 1.5 }).forEach((cell, index) => {
        const p = k.panel({ ...cell, height: cell.height - 30 }, 'reverse', { stroke: k.line })
        p.logo({ x: cell.x + cell.width * 0.14, y: cell.y + cell.height * 0.18, width: cell.width * 0.72, height: (cell.height - 30) * 0.6 }, { logo: items[index] })
        k.text(items[index].label.replace(/^\w/, (letter) => letter.toUpperCase()), cell.x, cell.y + cell.height - 8, { size: k.s.small, colour: k.muted, maxWidth: cell.width })
      })
    } }
  }
}
