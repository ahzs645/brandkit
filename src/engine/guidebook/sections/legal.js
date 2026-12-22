export default {
  id: 'legal', chapter: 'governance', label: 'Trademarks and approval',
  has: (book) => book.guidance.legal.given, given: () => true,
  title: () => 'Trademarks and approval',
  text: (book) => [book.guidance.legal.approval].filter(Boolean),
  figures: { text: { label: 'Text', draw: (k, box, book) => { const { text, lines } = book.guidance.legal; const t = text ? k.para(text, box.x, box.y, box.width, { size: k.s.lead, line: 1.35, maxHeight: box.height * (lines.length ? 0.5 : 1) }) : { bottom: box.y - 24 }; if (lines.length) k.list(lines, box.x, t.bottom + 28, box.width, { rules: true, bullet: '', maxHeight: box.y + box.height - t.bottom - 28 }) } } }
}
