export default {
  id: 'shades', chapter: 'colour', label: 'Shades',
  has: (book) => book.palette.some((entry) => entry.chroma > 0.12), given: () => false,
  title: () => 'Shades',
  text: () => ['Lighter and darker steps for charts, states and backgrounds. The brand colour itself is step 500.'],
  items: (book) => book.palette.filter((entry) => entry.chroma > 0.12),
  figures: {
    ramps: { label: 'Ramps', capacity: 7, draw: (k, box, book, { items }) => {
      const each = Math.min(box.height / items.length, 120)
      items.forEach((entry, row) => { const y = box.y + row * each; k.text(entry.name, box.x, y + 14, { size: k.s.small, font: 'strong', maxWidth: box.width }); const shades = k.shades(entry.hex); const w = box.width / shades.length; shades.forEach((shade, index) => { const cell = { x: box.x + index * w, y: y + 22, width: w, height: each - 34 }; const p = k.panel(cell, shade.hex, { radius: 0 }); if (each > 56) p.text(String(shade.stop), cell.x + 8, cell.y + cell.height - 8, { size: k.s.label, font: 'label', maxWidth: w - 12 }) }) })
    } }
  }
}
