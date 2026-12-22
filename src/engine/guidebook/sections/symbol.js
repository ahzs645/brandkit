import { cells } from '../kit.js'
export default {
  id: 'symbol', chapter: 'logo', label: 'The symbol',
  has: (book) => Boolean(book.symbol), given: () => true,
  title: () => 'The symbol',
  text: () => ['Use the symbol alone only where the full name is already nearby, such as an app or a profile picture.'],
  figures: {
    large: { label: 'One large symbol', draw: (k, box) => { k.symbol({ x: box.x + box.width * 0.14, y: box.y + box.height * 0.08, width: box.width * 0.72, height: box.height * 0.84 }) } },
    grounds: { label: 'On the palette', draw: (k, box, book) => { const colours = book.palette.slice(0, 6); cells(box, colours.length, { gap: 0, aspect: 1 }).forEach((cell, index) => k.panel(cell, colours[index].hex, { radius: 0 }).symbol({ x: cell.x + cell.width * 0.28, y: cell.y + cell.height * 0.28, width: cell.width * 0.44, height: cell.height * 0.44 })) } }
  }
}
