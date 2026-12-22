export default {
  id: 'files', chapter: 'logo', label: 'File guide',
  has: (book) => Boolean(book.logo), given: (book) => book.guidance.files.given,
  title: () => 'Which file to use',
  text: (book) => [book.guidance.files.text ?? 'Vector files stay sharp at any size. Use them whenever the software accepts them.'],
  items: (book) => (book.guidance.files.items.length ? book.guidance.files.items : [
    { label: 'Print and signs', use: 'Professional printing, signs and embroidery.', formats: ['PDF', 'SVG'] },
    { label: 'Websites and apps', use: 'Anything on a screen that scales.', formats: ['SVG'] },
    { label: 'Office documents', use: 'Word, PowerPoint and email.', formats: ['PNG'] }
  ]),
  figures: {
    table: { label: 'Table', capacity: 7, draw: (k, box, book, { items }) => {
      const each = Math.min(box.height / items.length, 116)
      items.forEach((item, index) => {
        const y = box.y + index * each
        k.rule(box.x, y, box.x + box.width, y)
        const logo = book.logos.find((entry) => entry.key === item.logo || entry.options.signature === item.logo)
        k.logo({ x: box.x, y: y + each * 0.24, width: box.width * 0.18, height: each * 0.52 }, { align: 'start', logo: logo ?? book.logo, paint: item.paint })
        k.para(item.label, box.x + box.width * 0.24, y + 14, box.width * 0.26, { font: 'strong', maxHeight: each - 20 })
        k.para(item.use, box.x + box.width * 0.52, y + 14, box.width * 0.28, { size: k.s.small, colour: k.muted, maxHeight: each - 20 })
        k.para(item.formats.join(', '), box.x + box.width * 0.84, y + 14, box.width * 0.16, { size: k.s.small, font: 'label', maxHeight: each - 20 })
      })
    } }
  }
}
