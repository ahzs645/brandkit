import { drawRoom, roomIn } from './shared.js'
export default {
  id: 'clear-space', chapter: 'logo', label: 'Clear space',
  has: (book) => Boolean(book.logo), given: (book) => book.guidance.clearSpace.given,
  title: () => 'Clear space',
  text: (book) => [book.guidance.clearSpace.text ?? 'Keep the space around the logo empty: no text, edges or other graphics.'],
  notes: (book) => [`Clear space: ${book.guidance.clearSpace.measure}`],
  // Most layouts draw one margin all round. A brand whose sides differ takes a drawing that shows it (`sides`).
  suits: (book, figure) => book.guidance.clearSpace.uniform || figure.sides === true,
  figures: {
    outline: { label: 'Outlined margin', sides: true, draw: (k, box, book) => {
      const { clearSpace } = book.guidance
      const foot = k.s.small * 3
      const at = roomIn({ x: box.x + box.width * 0.11, y: box.y + box.height * 0.08, width: box.width * 0.78, height: box.height * 0.84 - foot }, book.logo, clearSpace)
      drawRoom(k, at, clearSpace)
      k.logo(at.inner)
      k.text(`${clearSpace.uniform ? 'x = ' : ''}${clearSpace.measure}`, box.x + box.width / 2, Math.min(box.y + box.height - 6, at.outer.y + at.outer.height + k.s.small * 2.4), { size: k.s.small, colour: k.muted, anchor: 'middle', maxWidth: box.width })
    } }
  }
}
