const sizesOf = (book) => {
  if (book.guidance.minimumSizes.items.length) return book.guidance.minimumSizes.items
  const { brand } = book
  const mm = brand.logoPolicy?.minimumWidthMm ?? brand.lockup?.minimumHorizontalWidthMm
  const px = brand.lockup?.minimumHorizontalWidthPx
  return mm || px ? [{ label: 'Logo', logo: null, mm: mm ?? null, px: px ?? null, by: 'width' }] : []
}
export default {
  id: 'minimum-size', chapter: 'logo', label: 'Minimum size',
  has: (book) => Boolean(book.logo) && sizesOf(book).length > 0, given: () => true,
  title: () => 'Minimum size',
  text: (book) => [book.guidance.minimumSizes.text ?? 'Below these sizes the details close up. Use a simpler version instead.'],
  items: sizesOf,
  figures: {
    measured: { label: 'Measured', capacity: 4, draw: (k, box, book, { items }) => {
      const w = box.width / items.length
      items.forEach((item, index) => {
        const x = box.x + index * w
        const logo = book.logos.find((entry) => entry.key === item.logo || entry.options.signature === item.logo || entry.options.layout === item.logo) ?? book.logo
        const target = { x: x + 12, y: box.y + box.height * 0.18, width: Math.min(w - 48, 170), height: box.height * 0.34 }
        const at = item.logo === 'symbol' ? k.symbol({ ...target, width: Math.min(target.width, 60), height: Math.min(target.height, 60) }, { align: 'start', valign: 'bottom' }) : k.logo(target, { logo, align: 'start', valign: 'bottom' })
        const y = at.y + at.height + 20
        k.rule(at.x, y, at.x + at.width, y, { stroke: k.accent }); k.rule(at.x, y - 5, at.x, y + 5, { stroke: k.accent }); k.rule(at.x + at.width, y - 5, at.x + at.width, y + 5, { stroke: k.accent })
        k.text(item.label ?? 'Logo', x + 12, y + 34, { size: k.s.body, font: 'strong', maxWidth: w - 30 })
        k.para([item.mm && `Print: ${item.mm} mm ${item.by === 'height' ? 'high' : 'wide'}`, item.px && `Screen: ${item.px} px ${item.by === 'height' ? 'high' : 'wide'}`].filter(Boolean), x + 12, y + 46, w - 30, { size: k.s.small, colour: k.muted, gap: 0.2 })
      })
    } }
  }
}
