export default {
  id: 'messages', chapter: 'voice', label: 'Key messages',
  has: (book) => book.guidance.voice.messages.length > 0 || Boolean(book.about.tagline), given: () => true,
  title: () => 'Lines we use', text: () => [],
  items: (book) => (book.guidance.voice.messages.length ? book.guidance.voice.messages : [book.about.tagline]),
  figures: {
    lines: { label: 'Large lines', capacity: 5, draw: (k, box, book, { items }) => {
      const each = box.height / items.length
      items.forEach((item, index) => { const y = box.y + index * each; if (index) k.rule(box.x, y, box.x + box.width, y); k.para(item, box.x, y + 18, box.width, { size: Math.min(k.s.title, each * 0.42), font: 'title', line: 1.1, maxHeight: each - 30 }) })
    } }
  }
}
