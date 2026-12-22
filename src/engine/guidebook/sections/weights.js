export default {
  id: 'weights', chapter: 'type', label: 'Weights',
  has: (book) => book.faces.some((face) => face.weights.length > 1), given: () => true,
  title: () => 'Weights',
  text: () => ['These are the weights supplied with the brand. Two on a page is usually enough.'],
  items: (book) => book.faces.flatMap((face) => face.weights.map((weight) => ({ ...weight, family: face.family }))),
  figures: {
    ladder: { label: 'Ladder', capacity: 9, draw: (k, box, book, { items }) => {
      const each = Math.min(box.height / items.length, 92)
      items.forEach((item, index) => { const y = box.y + index * each; k.rule(box.x, y, box.x + box.width, y); const size = Math.min(each * 0.5, k.s.title); k.text(`${item.family} ${item.name}`, box.x, y + each * 0.5 + size * 0.34, { size, font: item.role, maxWidth: box.width * 0.84 }); k.text(String(item.weight), box.x + box.width, y + each * 0.5 + 5, { size: k.s.small, font: 'label', colour: k.muted, anchor: 'end' }) })
    } }
  }
}
