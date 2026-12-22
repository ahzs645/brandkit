export default {
  id: 'clear-space', chapter: 'logo', label: 'Clear space',
  has: (book) => Boolean(book.logo), given: (book) => book.guidance.clearSpace.given,
  title: () => 'Clear space',
  text: (book) => [book.guidance.clearSpace.text ?? 'Keep the space around the logo empty: no text, edges or other graphics.'],
  notes: (book) => [`Clear space: ${book.guidance.clearSpace.measure}`],
  figures: {
    outline: { label: 'Outlined margin', draw: (k, box, book) => {
      const ratio = book.guidance.clearSpace.ratio
      const { logo } = book
      const scale = Math.min(box.width * 0.78 / (logo.width + 2 * ratio * logo.height), box.height * 0.74 / (logo.height * (1 + 2 * ratio)))
      const [w, h] = [logo.width * scale, logo.height * scale]
      const m = h * ratio
      const at = { x: box.x + (box.width - w) / 2, y: box.y + (box.height - h) / 2 }
      k.rect(at.x - m, at.y - m, w + 2 * m, h + 2 * m, { fill: k.mix(k.accent, k.ground, 0.86) })
      k.rect(at.x, at.y, w, h, { fill: k.ground })
      k.rect(at.x - m, at.y - m, w + 2 * m, h + 2 * m, { stroke: k.accent, dash: '6 5' })
      k.rect(at.x, at.y, w, h, { stroke: k.accent, width: 0.8 })
      k.logo({ x: at.x, y: at.y, width: w, height: h })
      if (m > k.s.label * 1.6) for (const [x, y] of [[at.x + w / 2, at.y - m / 2], [at.x + w / 2, at.y + h + m / 2], [at.x - m / 2, at.y + h / 2], [at.x + w + m / 2, at.y + h / 2]]) k.on(k.mix(k.accent, k.ground, 0.86)).text('x', x, y + k.s.label * 0.32, { size: k.s.label * 1.1, font: 'strong', anchor: 'middle' })
      k.text(`x = ${book.guidance.clearSpace.measure}`, box.x + box.width / 2, Math.min(box.y + box.height - 6, at.y + h + m + k.s.small * 2.4), { size: k.s.small, colour: k.muted, anchor: 'middle', maxWidth: box.width })
    } }
  }
}
