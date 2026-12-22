/** The brand's own hierarchy, else one made from its type scale. */
export const levelsOf = (book) => {
  if (book.guidance.type.hierarchy.length) return book.guidance.type.hierarchy
  const { base, ratio, steps } = book.scale
  const sample = { display: book.about.tagline ?? book.name, h1: 'A clear, short headline', h2: 'A heading that says what follows', lead: 'An opening sentence that carries the reader into the text.', body: 'Body text is set for reading: a comfortable size, open leading and a measure of about sixty characters. Short paragraphs help.', caption: 'Captions explain what is shown.' }
  return steps.filter((step) => sample[step.id]).map((step) => ({ label: step.label, font: book.brand.fonts?.[step.font] ? step.font : 'body', size: Math.round(base * ratio ** step.step * 10) / 10, line: step.lineHeight, tracking: 0, caps: false, sample: sample[step.id], use: null }))
}
export default {
  id: 'hierarchy', chapter: 'type', label: 'Hierarchy',
  has: (book) => levelsOf(book).length > 0, given: (book) => book.guidance.type.hierarchy.length > 0,
  title: () => 'Type hierarchy',
  text: () => ['A clear step between levels does more than colour or decoration.'],
  items: levelsOf,
  figures: {
    annotated: { label: 'Annotated sample', capacity: 7, draw: (k, box, book, { items }) => {
      const gutter = Math.min(220, box.width * 0.24)
      const biggest = Math.max(...items.map((item) => item.size))
      const scale = Math.min(k.s.title * 1.15 / biggest, k.s.lead / Math.min(...items.map((item) => item.size)))
      const heights = (factor) => items.map((item) => { const size = Math.max(k.s.small, item.size * factor); return Math.max(k.s.small * 3, k.para(item.sample ?? item.label, 0, 0, box.width - gutter, { size, font: item.font, line: item.line && item.line < 4 ? item.line : 1.25, caps: item.caps, tracking: item.tracking, dry: true }).height) + 26 })
      let factor = scale
      while (heights(factor).reduce((a, b) => a + b, 0) > box.height && factor > scale * 0.35) factor *= 0.94
      let y = box.y
      heights(factor).forEach((height, index) => {
        const item = items[index]
        k.rule(box.x, y, box.x + box.width, y)
        k.para([`**${item.label}**`, `${k.faceName(item.font)}${item.size ? `, ${item.size} pt` : ''}`], box.x, y + 11, gutter - 16, { size: k.s.small * 0.92, colour: k.muted, gap: 0.1, line: 1.3 })
        k.para(item.sample ?? item.label, box.x + gutter, y + 11, box.width - gutter, { size: Math.max(k.s.small, item.size * factor), font: item.font, line: item.line && item.line < 4 ? item.line : 1.25, caps: item.caps, tracking: item.tracking })
        y += height
      })
    } }
  }
}
