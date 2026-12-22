import { n } from '../../format.js'
export default {
  id: 'construction', chapter: 'logo', label: 'Construction',
  has: (book) => Boolean(book.symbol), given: (book) => Boolean(book.story.grid),
  title: () => 'How the symbol is built',
  text: (book) => [book.story.grid ? `Drawn on a ${book.story.grid.replace(/^an? /i, '')}.` : 'The symbol’s proportions are fixed. Never redraw it.', [book.story.designer && `Designed by ${book.story.designer}`, book.story.year].filter(Boolean).join(', ')].filter(Boolean),
  figures: {
    grid: { label: 'Symbol on its grid', draw: (k, box, book) => {
      const side = Math.min(box.width, box.height) * 0.8
      const at = k.symbol({ x: box.x + (box.width - side) / 2, y: box.y + (box.height - side) / 2, width: side, height: side })
      const parts = 8
      const step = Math.max(at.width, at.height) / parts
      for (let i = 0; i <= at.width / step + 0.01; i++) k.rule(at.x + i * step, at.y - step * 0.7, at.x + i * step, at.y + at.height + step * 0.7, { stroke: k.accent, width: 0.7 })
      for (let i = 0; i <= at.height / step + 0.01; i++) k.rule(at.x - step * 0.7, at.y + i * step, at.x + at.width + step * 0.7, at.y + i * step, { stroke: k.accent, width: 0.7 })
      k.path(`M${n(at.x)} ${n(at.y)}L${n(at.x + at.width)} ${n(at.y + at.height)}M${n(at.x + at.width)} ${n(at.y)}L${n(at.x)} ${n(at.y + at.height)}`, { stroke: k.accent, width: 0.5, dash: '4 5' })
    } }
  }
}
