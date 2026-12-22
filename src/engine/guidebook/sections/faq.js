export default {
  id: 'faq', chapter: 'governance', label: 'Questions',
  has: (book) => book.guidance.faq.items.length + book.about.press.length > 0, given: () => true,
  title: () => 'Questions people ask', text: () => [],
  items: (book) => [...book.guidance.faq.items, ...book.about.press],
  figures: { list: { label: 'Question list', capacity: 6, draw: (k, box, book, { items }) => { const each = box.height / items.length; items.forEach((item, index) => { const y = box.y + index * each; k.rule(box.x, y, box.x + box.width, y); const q = k.para(item.question, box.x, y + 12, box.width, { font: 'strong', maxHeight: each * 0.4 }); k.para(item.answer, box.x, q.bottom + 7, box.width, { colour: k.muted, maxHeight: y + each - q.bottom - 14 }) }) } } }
}
