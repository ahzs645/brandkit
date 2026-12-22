export default {
  id: 'typefaces', chapter: 'type', label: 'Typefaces',
  has: (book) => book.faces.length > 0, given: () => true,
  title: (book) => (book.faces.length > 1 ? 'Our typefaces' : 'Our typeface'),
  text: (book) => [book.guidance.type.text ?? book.brand.typography?.note].filter((value) => typeof value === 'string'),
  items: (book) => book.faces,
  figures: {
    specimen: { label: 'Aa specimen', capacity: 3, draw: (k, box, book, { items }) => {
      const each = box.height / items.length
      items.forEach((face, index) => {
        const y = box.y + index * each
        if (index) k.rule(box.x, y, box.x + box.width, y)
        const role = face.weights.at(-1).role
        const size = Math.min(each * 0.62, box.width * 0.26)
        k.text('Aa', box.x, y + each * 0.5 + size * 0.36, { size, font: role })
        const x = box.x + box.width * 0.36
        k.text(face.family, x, y + each * 0.5 - k.s.heading * 0.4, { size: k.s.heading, font: role, maxWidth: box.width * 0.64 })
        k.para(['ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'abcdefghijklmnopqrstuvwxyz 0123456789'], x, y + each * 0.5, box.width * 0.64, { size: k.s.body, font: face.weights[0].role, colour: k.muted, gap: 0.1 })
      })
    } }
  }
}
