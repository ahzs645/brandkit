export default {
  id: 'checklist', chapter: 'governance', label: 'Checklist',
  has: () => true, given: (book) => book.guidance.checklist.given,
  title: () => 'Before it goes out', text: () => [],
  items: (book) => book.guidance.checklist.items,
  figures: { boxes: { label: 'Tick boxes', capacity: 9, draw: (k, box, book, { items }) => { const each = Math.min(box.height / items.length, 78); items.forEach((item, index) => { const y = box.y + index * each; k.rect(box.x, y + 4, 24, 24, { stroke: k.accent, width: 2, radius: Math.min(4, k.theme.radius ?? 0) }); k.para(item, box.x + 44, y + 5, box.width - 44, { size: k.s.lead * 0.86, line: 1.25, maxHeight: each - 10 }) }) } } }
}
