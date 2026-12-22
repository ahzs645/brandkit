/** This logo and a partner's, side by side: the partner is a named stand-in. */
export const drawPartnership = (k, box, book, name, { separator = book.guidance.partners.separator } = {}) => {
  const gap = box.height * 0.42
  const own = k.logoSize({ width: (box.width - 2 * gap) * 0.5, height: box.height })
  const size = Math.min(own.height * 0.5, k.s.title)
  const other = Math.min(k.measure(name, { size, font: 'strong' }) + size, (box.width - 2 * gap) * 0.5)
  const total = own.width + 2 * gap + other
  const x = box.x + (box.width - total) / 2
  const middle = box.y + box.height / 2
  k.logo({ x, y: middle - own.height / 2, width: own.width, height: own.height })
  const centre = x + own.width + gap
  if (separator === 'rule') k.rule(centre, middle - own.height * 0.6, centre, middle + own.height * 0.6, { stroke: k.ink, width: 1.4 })
  if (separator === 'times' || separator === 'plus') k.group({ x: centre, y: middle, rotate: separator === 'times' ? 45 : 0 }, (inner) => { const r = size * 0.28; inner.rule(-r, 0, r, 0, { stroke: k.ink, width: 2 }); inner.rule(0, -r, 0, r, { stroke: k.ink, width: 2 }) })
  k.rect(centre + gap, middle - own.height / 2, other, own.height, { stroke: k.muted, dash: '5 4' })
  k.text(name, centre + gap + other / 2, middle + size * 0.34, { size, font: 'strong', colour: k.muted, anchor: 'middle', maxWidth: other - size * 0.5 })
}
export default {
  id: 'partners', chapter: 'logo', label: 'Partner logos',
  has: (book) => Boolean(book.logo), given: (book) => book.guidance.partners.given,
  title: () => 'Working with partners',
  text: (book) => [book.guidance.partners.text ?? 'Match the two logos by how large they look, not by their outlines, and keep the clear space of both.'],
  notes: (book) => book.guidance.partners.rules,
  figures: {
    lockups: { label: 'Lockups', draw: (k, box, book) => {
      const names = (book.guidance.partners.names.length ? book.guidance.partners.names : ['Partner logo']).slice(0, 3)
      const each = box.height / names.length
      names.forEach((name, index) => { const cell = { x: box.x, y: box.y + index * each, width: box.width, height: each }; if (index) k.rule(cell.x, cell.y, cell.x + cell.width, cell.y); drawPartnership(k, { x: cell.x + cell.width * 0.06, y: cell.y + each * (names.length === 1 ? 0.36 : 0.3), width: cell.width * 0.88, height: each * (names.length === 1 ? 0.28 : 0.4) }, book, name) })
    } }
  }
}
