export default {
  id: 'logo', chapter: 'logo', label: 'The logo',
  has: (book) => Boolean(book.logo), given: (book) => Boolean(book.story.text),
  title: () => 'Our logo',
  text: (book) => [book.story.text ?? 'This is the primary logo. Use it first, and always from the supplied files.'],
  figures: {
    large: { label: 'One large logo', draw: (k, box, book) => { k.logo({ x: box.x + box.width * 0.08, y: box.y + box.height * 0.2, width: box.width * 0.84, height: box.height * 0.6 }) } },
    panel: { label: 'On a colour panel', draw: (k, box, book) => { const p = k.panel(box, 'primary'); p.logo({ x: box.x + box.width * 0.18, y: box.y + box.height * 0.28, width: box.width * 0.64, height: box.height * 0.44 }) } }
  }
}
