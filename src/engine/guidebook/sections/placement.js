import { cornerOf, drawSheet } from './shared.js'
export default {
  id: 'placement', chapter: 'logo', label: 'Placement',
  has: (book) => Boolean(book.logo), given: (book) => book.guidance.placement.given,
  title: () => 'Where the logo goes',
  text: (book) => [book.guidance.placement.text ?? `Place the logo ${book.guidance.placement.positions[0].replace('-', ' ')} by preference, on the margin.`],
  figures: {
    sheets: { label: 'Page shapes', draw: (k, box, book) => {
      const grids = book.guidance.grids.items.slice(0, 3)
      const total = grids.reduce((sum, grid) => sum + grid.width / Math.max(...grids.map((item) => item.height)), 0)
      const gap = 36
      const height = Math.min(box.height - 34, (box.width - gap * (grids.length - 1)) / total)
      const tallest = Math.max(...grids.map((grid) => grid.height))
      let x = box.x + (box.width - total * height - gap * (grids.length - 1)) / 2
      for (const grid of grids) {
        const w = grid.width / tallest * height
        const h = grid.height / tallest * height
        const { live, kit } = drawSheet(k, { x, y: box.y + height - h, width: w, height: h }, grid)
        const places = grid.logo ? [grid.logo] : book.guidance.placement.positions
        places.slice(0, 2).forEach((place, index) => { const size = kit.logoSize({ width: live.width * 0.36, height: live.height * 0.14 }); const at = cornerOf(live, place, size.width, size.height); kit.logo(at, { opacity: index ? 0.35 : undefined }) })
        k.text(grid.label, x, box.y + height + 22, { size: k.s.small, colour: k.muted, maxWidth: w })
        x += w + gap
      }
    } }
  }
}
