export default {
  id: 'contact', chapter: 'governance', label: 'Contact',
  has: (book) => Boolean(book.about.contact.email || book.about.contact.url || book.social.length), given: () => true,
  title: () => 'Need a hand?', text: () => ['Ask before you improvise.'],
  figures: { details: { label: 'Details', draw: (k, box, book) => { const { email, url } = book.about.contact; let y = box.y; for (const value of [email, url?.replace(/^https?:\/\//, '')].filter(Boolean)) { k.text(value, box.x, y + k.s.title * 0.6, { size: k.s.title * 0.66, font: 'title', maxWidth: box.width }); y += k.s.title * 1.05 } if (book.social.length) k.list(book.social.slice(0, 8).map((entry) => `**${entry.label}** ${entry.handle ?? entry.url.replace(/^https?:\/\/(www\.)?/, '')}`), box.x, y + 20, box.width, { bullet: '', maxHeight: box.y + box.height - y - 20 }) } } }
}
