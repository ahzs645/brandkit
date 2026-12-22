import { cells } from '../kit.js'
import { logoReads } from '../logo-grounds.js'
export default {
  id: 'app-icon', chapter: 'logo', label: 'App icon and avatar',
  has: (book) => Boolean(book.symbol) && book.brand.web?.icons !== false, given: (book) => Boolean(book.brand.web?.appIcon),
  title: () => 'App icon and avatar',
  text: () => ['Small square and round spaces take the symbol on a brand colour, centred, with room around it.'],
  figures: {
    set: { label: 'Icon set', draw: (k, box, book) => {
      const spec = book.brand.web?.appIcon ?? {}
      // The brand's own choice first, then grounds its symbol can be read on.
      const others = ['reverse', 'ink', 'paper', 'light'].filter((ground) => logoReads(book, ground))
      const grounds = [spec.background ?? 'primary', ...others, 'paper', 'paper'].slice(0, 3)
      const shapes = cells({ ...box, height: box.height * 0.62 }, 3, { columns: 3, gap: 28 })
      shapes.forEach((cell, index) => { const side = Math.min(cell.width, cell.height); const at = { x: cell.x + (cell.width - side) / 2, y: cell.y + (cell.height - side) / 2, width: side, height: side }; const p = k.panel(at, grounds[index], { radius: index === 1 ? side / 2 : side * 0.22 }); p.symbol({ x: at.x + side * 0.24, y: at.y + side * 0.24, width: side * 0.52, height: side * 0.52 }) })
      let x = box.x
      for (const side of [72, 48, 32, 20]) { const y = box.y + box.height - 20 - side; const p = k.panel({ x, y, width: side, height: side }, grounds[0], { radius: side * 0.22 }); p.symbol({ x: x + side * 0.2, y: y + side * 0.2, width: side * 0.6, height: side * 0.6 }); k.text(`${side}`, x, box.y + box.height - 2, { size: k.s.label, font: 'label', colour: k.muted }); x += side + 28 }
    } }
  }
}
