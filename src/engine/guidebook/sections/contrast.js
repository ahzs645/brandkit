import { contrast } from '../../brand.js'
export const gradeOf = (ratio) => (ratio >= 7 ? 'AAA' : ratio >= 4.5 ? 'AA' : ratio >= 3 ? 'AA large' : 'Fails')
export default {
  id: 'contrast', chapter: 'colour', label: 'Contrast table',
  has: (book) => book.palette.length > 1, given: () => false,
  title: () => 'Contrast at a glance',
  text: () => ['Text colour across, ground colour down. AA suits body text, AA large suits headings from 18 pt.'],
  figures: {
    matrix: { label: 'Matrix', draw: (k, box, book) => {
      const colours = book.palette.slice(0, 8)
      const side = Math.min(box.width * 0.2, 150)
      const w = (box.width - side) / colours.length
      const h = Math.min((box.height - 34) / colours.length, 74)
      colours.forEach((entry, column) => k.para(entry.name, box.x + side + column * w + 3, box.y, w - 6, { size: k.s.label, anchor: 'middle', line: 1.1, maxHeight: 24, min: 6 }))
      colours.forEach((ground, row) => {
        const y = box.y + 28 + row * h
        k.text(ground.name, box.x, y + h / 2 + 4, { size: k.s.small, maxWidth: side - 10, min: 7 })
        colours.forEach((text, column) => { const cell = { x: box.x + side + column * w, y, width: w, height: h }; const p = k.panel(cell, ground.hex, { radius: 0 }); if (text.hex === ground.hex) return; const ratio = contrast(text.hex, ground.hex); p.text(ratio.toFixed(1), cell.x + w / 2, y + h * 0.5, { size: Math.min(k.s.body, h * 0.34), font: 'strong', colour: ratio >= 3 ? text.hex : p.ink, anchor: 'middle', decor: true }); p.text(gradeOf(ratio), cell.x + w / 2, y + h * 0.8, { size: Math.min(k.s.label * 0.9, h * 0.22), anchor: 'middle', colour: p.ink }) })
      })
    } }
  }
}
