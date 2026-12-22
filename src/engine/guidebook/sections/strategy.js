// Mission, vision, positioning and idea, whichever the brand has written.
export const statements = (book) => { const { strategy } = book.guidance; return [['Mission', book.about.mission], ['Vision', strategy.vision], ['Positioning', strategy.positioning], ['Brand idea', strategy.idea]].filter(([, value]) => value).map(([title, text]) => ({ title, text })) }
export default {
  id: 'strategy', chapter: 'brand', label: 'Purpose and positioning',
  has: (book) => statements(book).length > 0, given: () => true,
  title: () => 'What we stand for',
  text: () => [],
  items: statements,
  figures: {
    statements: { label: 'Stacked statements', capacity: 4, draw: (k, box, book, { items }) => {
      const each = box.height / items.length
      items.forEach((item, index) => { const y = box.y + index * each; k.text(item.title, box.x, y + k.s.body, { size: k.s.body, font: 'strong', colour: k.accentOn(4.5), maxWidth: box.width }); k.para(item.text, box.x, y + k.s.body * 1.7, box.width, { size: items.length === 1 ? k.s.title * 0.7 : k.s.heading, font: 'heading', line: 1.22, maxHeight: each - k.s.body * 2.4 }) })
    } }
  }
}
