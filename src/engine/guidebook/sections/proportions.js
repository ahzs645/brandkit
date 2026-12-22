export default {
  id: 'proportions', chapter: 'colour', label: 'Colour proportions',
  has: (book) => book.proportions.length > 1, given: () => true,
  title: () => 'How much of each',
  text: (book) => [book.guidance.proportions.text ?? 'A guide to the balance across a whole piece, not a rule for every page.'],
  figures: {
    bar: { label: 'Proportional bar', draw: (k, box, book) => {
      const total = book.proportions.reduce((sum, entry) => sum + entry.share, 0)
      let x = box.x
      const h = box.height * 0.8
      for (const entry of book.proportions) { const w = box.width * entry.share / total; const p = k.panel({ x, y: box.y, width: w, height: h }, entry.hex, { radius: 0 }); if (w > 54) p.text(`${Math.round(entry.share / total * 100)}%`, x + 12, box.y + h - 14, { size: k.s.small, font: 'strong' }); if (w > 70) k.para(entry.name, x, box.y + h + 12, w - 10, { size: k.s.small, colour: k.muted, maxHeight: box.height - h - 14 }); x += w }
    } }
  }
}
