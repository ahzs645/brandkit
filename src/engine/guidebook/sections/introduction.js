// Why the guide exists and who it is for.
const text = (book) => book.about.purpose
export default {
  id: 'introduction', chapter: 'brand', label: 'Introduction',
  has: () => true, given: (book) => book.about.purposeGiven,
  title: () => 'About this guide',
  text: (book) => [book.about.audience].filter(Boolean),
  figures: {
    statement: { label: 'Large text', draw: (k, box, book) => { k.para(text(book), box.x, box.y, box.width, { size: k.s.heading, font: 'heading', line: 1.28, gap: 0.8, maxHeight: box.height }) } },
    list: { label: 'Numbered lines', draw: (k, box, book) => { k.list(text(book), box.x, box.y, box.width, { size: k.s.lead, bullet: (index) => `${index + 1}`, rules: true, maxHeight: box.height }) } }
  }
}
